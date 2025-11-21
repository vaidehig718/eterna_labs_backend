import { z } from 'zod';

export const CreateOrderDtoSchema = z.object({
  userId: z.string().min(1, 'userId is required'),
  tokenIn: z.string().min(1, 'tokenIn is required'),
  tokenOut: z.string().min(1, 'tokenOut is required'),
  amountIn: z.number().positive('amountIn must be greater than 0'),
});

export type CreateOrderDto = z.infer<typeof CreateOrderDtoSchema>;

export const validateCreateOrderDto = (data: any): CreateOrderDto => {
  return CreateOrderDtoSchema.parse(data);
};