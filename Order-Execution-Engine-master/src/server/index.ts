import fastify from 'fastify';
import websocket from '@fastify/websocket';
import { initializeDatabase, getOrderRepository } from '../db';
import { OrderService } from '../services/OrderService';
import { Queue } from 'bullmq';
import Redis from 'ioredis';

const createOrderDtoSchema = {
  type: 'object',
  properties: {
    userId: { type: 'string' },
    tokenIn: { type: 'string' },
    tokenOut: { type: 'string' },
    amountIn: { type: 'string' },
  },
  required: ['userId', 'tokenIn', 'tokenOut', 'amountIn'],
};

export async function startServer(): Promise<void> {
  // Initialize database
  await initializeDatabase();

  // Redis for pub/sub
  const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
  const subscriber = redis.duplicate();

  // BullMQ queue for orders
  const orderQueue = new Queue('orders', { connection: redis });

  // OrderService
  const orderRepo = getOrderRepository();
  const orderService = new OrderService(orderRepo, orderQueue);

  const app = fastify({ logger: true });

  // Register websocket plugin
  await app.register(websocket);

  // Health endpoint
  app.get('/health', async () => {
    return { status: 'OK' };
  });

  // POST /api/orders/execute
  app.post('/api/orders/execute', {
    schema: {
      body: createOrderDtoSchema,
    },
  }, async (request, reply) => {
    const body = request.body as any;
    console.log(`Incoming IP: ${request.ip}, UserId: ${body.userId}`);

    try {
      const { orderId } = await orderService.createOrder(body);
      console.log(`Order created: ${orderId}`);

      reply.send({ orderId });
    } catch (error) {
      console.error('Error creating order:', error);
      reply.status(500).send({ error: 'Failed to create order' });
    }
  });

  // WebSocket for order updates
  app.get('/ws', { websocket: true }, (connection, req) => {
    const { orderId } = req.query as { orderId: string };
    if (!orderId) {
      connection.socket.close(4001, 'Missing orderId');
      return;
    }

    const channel = `order:${orderId}`;
    subscriber.subscribe(channel);

    subscriber.on('message', (ch, message) => {
      if (ch === channel) {
        connection.socket.send(message);
      }
    });

    connection.socket.on('close', () => {
      subscriber.unsubscribe(channel);
    });
  });

  // Start server
  const port = parseInt(process.env.PORT || '3000');
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`Server listening on port ${port}`);
}