import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { getOrderRepository } from '../db';
import { OrderService } from '../services/OrderService';
import { NotificationService } from '../services/NotificationService';
import { MockDexRouter } from '../dex/MockDexRouter';
import { OrderStatus } from '../entity/Order';
import logger from '../utils/logger';

interface OrderJobData {
  orderId: string;
}

class RateLimiter {
  private orders: number[] = [];
  private maxOrdersPerMinute = 100;

  canProcess(): boolean {
    const now = Date.now();
    this.orders = this.orders.filter(time => now - time < 60000); // Keep last minute
    return this.orders.length < this.maxOrdersPerMinute;
  }

  recordOrder(): void {
    this.orders.push(Date.now());
  }

  getDelayMs(): number {
    if (this.canProcess()) return 0;
    const oldest = Math.min(...this.orders);
    return 60000 - (Date.now() - oldest);
  }
}

export class OrderWorker {
  private worker: Worker;
  private rateLimiter = new RateLimiter();
  private dexRouter = new MockDexRouter();

  constructor() {
    const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
    const orderRepo = getOrderRepository();
    const notificationService = new NotificationService(redis);
    const orderService = new OrderService(orderRepo, null as any, notificationService);

    this.worker = new Worker(
      'orders',
      this.processOrder.bind(this),
      {
        connection: redis,
        concurrency: 10,
        limiter: {
          max: 100,
          duration: 60000, // 1 minute
        },
      }
    );

    this.worker.on('failed', (job, err) => {
      logger.error(`Job ${job?.id} failed:`, err);
    });

    logger.info('OrderWorker initialized');
  }

  private async processOrder(job: Job<OrderJobData>): Promise<void> {
    const { orderId } = job.data;
    const orderService = new OrderService(getOrderRepository(), null as any, new NotificationService(new Redis()));

    logger.info(`Processing order ${orderId}`);

    try {
      // Check rate limit
      if (!this.rateLimiter.canProcess()) {
        const delay = this.rateLimiter.getDelayMs();
        logger.warn(`Rate limit exceeded, delaying job ${job.id} by ${delay}ms`);
        await job.moveToDelayed(Date.now() + delay, job.token);
        return;
      }
      this.rateLimiter.recordOrder();

      const order = await orderService.orderRepo.findOne({ where: { id: orderId } });
      if (!order) throw new Error('Order not found');

      // 1. Set status routing
      await orderService.updateOrderStatus(orderId, OrderStatus.ROUTING);

      // 2. Fetch quotes in parallel
      const [raydiumQuote, meteoraQuote] = await Promise.all([
        this.dexRouter.getRaydiumQuote(order.tokenIn, order.tokenOut, order.amountIn),
        this.dexRouter.getMeteoraQuote(order.tokenIn, order.tokenOut, order.amountIn),
      ]);

      // 3. Compare effective price (price * (1 - fee))
      const raydiumEffectivePrice = raydiumQuote.price * (1 - raydiumQuote.fee);
      const meteoraEffectivePrice = meteoraQuote.price * (1 - meteoraQuote.fee);

      const chosenDex = raydiumEffectivePrice >= meteoraEffectivePrice ? 'raydium' : 'meteora';
      const chosenQuote = chosenDex === 'raydium' ? raydiumQuote : meteoraQuote;

      logger.info(`Order ${orderId}: Chose ${chosenDex} - Raydium effective: ${raydiumEffectivePrice}, Meteora effective: ${meteoraEffectivePrice}, Liquidity: ${chosenQuote.liquidity}`);

      // 4. Persist chosenDex and emit status building
      await orderService.updateOrderStatus(orderId, OrderStatus.BUILDING, { chosenDex });

      // 5. Simulate building transaction
      await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));

      // 6. Persist submitted and execute swap
      await orderService.updateOrderStatus(orderId, OrderStatus.SUBMITTED, { details: 'Transaction submitted' });

      const { txHash, executedPrice } = await this.dexRouter.executeSwap(chosenDex as 'raydium' | 'meteora', order);

      // 7. Update confirmed with txHash and executedPrice
      await orderService.updateOrderStatus(orderId, OrderStatus.CONFIRMED, { txHash, executedPrice, details: `Swapped at ${executedPrice}` });

      logger.info(`Order ${orderId} confirmed: txHash=${txHash}, price=${executedPrice}`);

    } catch (error) {
      logger.error(`Error processing order ${orderId}:`, error);

      // Increment attempts
      await orderService.incrementAttempts(orderId);

      const order = await orderService.orderRepo.findOne({ where: { id: orderId } });
      if (order && order.attempts >= 3) {
        await orderService.updateOrderStatus(orderId, OrderStatus.FAILED, { error: error.message });
        logger.error(`Order ${orderId} failed after 3 attempts`);
      } else {
        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, order?.attempts || 1) * 1000;
        logger.info(`Retrying order ${orderId} in ${delay}ms`);
        await job.moveToDelayed(Date.now() + delay, job.token);
      }
    }
  }

  async close(): Promise<void> {
    await this.worker.close();
  }
}