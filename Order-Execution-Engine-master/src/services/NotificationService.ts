import Redis from 'ioredis';

export class NotificationService {
  private publisher: Redis;

  constructor(publisher: Redis) {
    this.publisher = publisher;
  }

  async notifyOrderUpdate(orderId: string, status: string, details?: any): Promise<void> {
    const channel = `order:${orderId}`;
    const message = JSON.stringify({ status, details, timestamp: new Date().toISOString() });
    await this.publisher.publish(channel, message);
  }
}