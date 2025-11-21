import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity()
export class Settlement {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('varchar')
  orderId!: string;

  @Column('decimal', { precision: 36, scale: 18 })
  executedPrice!: number;

  @Column('decimal', { precision: 36, scale: 18 })
  fee!: number;

  @Column('varchar')
  txHash!: string;

  @CreateDateColumn()
  settledAt!: Date;
}