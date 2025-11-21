import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Order } from '../entity/Order';
import { OrderHistory } from '../entity/OrderHistory';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_DATABASE || 'order_execution',
  entities: [Order, OrderHistory],
  synchronize: process.env.NODE_ENV !== 'production', // Use synchronize for dev, migrations for prod
  logging: process.env.NODE_ENV === 'development',
});

export const initializeDatabase = async (): Promise<void> => {
  try {
    await AppDataSource.initialize();
    console.log('Database connection established successfully');
  } catch (error) {
    console.error('Error during database initialization:', error);
    throw error;
  }
};

export const getOrderRepository = () => AppDataSource.getRepository(Order);
export const getOrderHistoryRepository = () => AppDataSource.getRepository(OrderHistory);