import { Order, OrderStatus } from '../entity/Order';
import { OrderHistory } from '../entity/OrderHistory';
import { CreateOrderDto } from '../dto/CreateOrderDto';
import { getOrderHistoryRepository } from '../db';
import { NotificationService } from './NotificationService';

interface OrderRepo {
  save(order: Order): Promise<Order>;
  findOne(options: any): Promise<Order | null>;
}

interface QueueProducer {
  add(name: string, data: any): Promise<void>;
}

export class OrderService {
  private orderHistoryRepo = getOrderHistoryRepository();

  constructor(
    private orderRepo: OrderRepo,
    private queueProducer: QueueProducer,
    private notificationService?: NotificationService
  ) {}

  async createOrder(dto: CreateOrderDto): Promise<{ orderId: string }> {
    const order = new Order();
    order.userId = dto.userId;
    order.tokenIn = dto.tokenIn;
    order.tokenOut = dto.tokenOut;
    order.amountIn = dto.amountIn;
    order.status = OrderStatus.PENDING;

    const savedOrder = await this.orderRepo.save(order);
    await this.queueProducer.add('execute-order', { orderId: savedOrder.id });

    await this.saveHistory(savedOrder.id, OrderStatus.PENDING, 'Order created');
    await this.notify(savedOrder.id, OrderStatus.PENDING);

    return { orderId: savedOrder.id };
  }

  async updateOrderStatus(orderId: string, status: OrderStatus, details?: any): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) throw new Error('Order not found');

    order.status = status;
    if (details?.chosenDex) order.chosenDex = details.chosenDex;
    if (details?.executedPrice) order.executedPrice = details.executedPrice;
    if (details?.txHash) order.txHash = details.txHash;
    if (details?.error) order.error = details.error;

    await this.orderRepo.save(order);
    await this.saveHistory(orderId, status, details?.details);
    await this.notify(orderId, status, details);
  }

  async incrementAttempts(orderId: string): Promise<void> {
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
    if (!order) throw new Error('Order not found');
    order.attempts++;
    await this.orderRepo.save(order);
  }

  private async saveHistory(orderId: string, status: string, details?: string): Promise<void> {
    const history = new OrderHistory();
    history.orderId = orderId;
    history.status = status;
    history.details = details;
    await this.orderHistoryRepo.save(history);
  }

  private async notify(orderId: string, status: string, details?: any): Promise<void> {
    if (this.notificationService) {
      await this.notificationService.notifyOrderUpdate(orderId, status, details);
    }
  }
}