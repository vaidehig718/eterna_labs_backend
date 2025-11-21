import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum OrderStatus {
  PENDING = 'pending',
  ROUTING = 'routing',
  BUILDING = 'building',
  SUBMITTED = 'submitted',
  CONFIRMED = 'confirmed',
  FAILED = 'failed'
}

@Entity()
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar')
  userId!: string;

  @Column('varchar')
  tokenIn!: string;

  @Column('varchar')
  tokenOut!: string;

  @Column('decimal', { precision: 36, scale: 18 }) // Adjust precision as needed for crypto amounts
  amountIn!: number;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING
  })
  status!: OrderStatus;

  @Column('varchar', { nullable: true })
  chosenDex!: string | null;

  @Column('decimal', { precision: 36, scale: 18, nullable: true })
  executedPrice!: number | null;

  @Column('varchar', { nullable: true })
  txHash!: string | null;

  @Column('text', { nullable: true })
  error!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column('int', { default: 0 })
  attempts!: number;
}