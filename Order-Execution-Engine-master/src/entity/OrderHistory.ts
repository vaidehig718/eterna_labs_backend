import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Order } from './Order';

@Entity()
export class OrderHistory {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Order)
  @JoinColumn({ name: 'orderId' })
  order!: Order;

  @Column('varchar')
  orderId!: string;

  @Column('varchar')
  status!: string;

  @Column('text', { nullable: true })
  details?: string;

  @CreateDateColumn()
  createdAt!: Date;
}