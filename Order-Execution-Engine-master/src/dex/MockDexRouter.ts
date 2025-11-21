import { v4 as uuidv4 } from 'uuid';
import { Order } from '../entity/Order';

export class MockDexRouter {
  private basePrice: number;

  constructor(basePrice?: number) {
    this.basePrice = basePrice || 1;
  }

  async getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<{price: number, fee: number, liquidity: number}> {
    await this.delay(200);
    const multiplier = 0.98 + Math.random() * 0.04; // 0.98 to 1.02
    const price = this.basePrice * multiplier;
    const fee = 0.002 + Math.random() * 0.001; // 0.002 to 0.003
    const liquidity = 1000000 + Math.random() * 1000000; // Random liquidity
    return { price, fee, liquidity };
  }

  async getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<{price: number, fee: number, liquidity: number}> {
    await this.delay(200);
    const divisor = 0.97 + Math.random() * 0.05; // 0.97 to 1.02
    const price = this.basePrice / divisor;
    const fee = 0.002 + Math.random() * 0.001;
    const liquidity = 1000000 + Math.random() * 1000000;
    return { price, fee, liquidity };
  }

  async executeSwap(dex: "raydium" | "meteora", order: Order): Promise<{txHash: string, executedPrice: number}> {
    await this.delay(2000 + Math.random() * 1000); // 2-3s
    const txHash = uuidv4();
    let basePriceForDex;
    if (dex === 'raydium') {
      basePriceForDex = this.basePrice * (0.98 + Math.random() * 0.04);
    } else {
      basePriceForDex = this.basePrice / (0.97 + Math.random() * 0.05);
    }
    const smallRandom = (Math.random() - 0.5) * 0.01; // ±0.005
    const executedPrice = basePriceForDex * (1 + smallRandom);
    return { txHash, executedPrice };
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
