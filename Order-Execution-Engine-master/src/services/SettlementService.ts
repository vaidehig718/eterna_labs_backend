import { Order } from '../entity/Order';
import { Settlement } from '../entity/Settlement';

interface OrderRepo {
  save(order: Order): Promise<Order>;
  findOne(options: any): Promise<Order | null>;
}

interface DexRouter {
  getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<{price: number, fee: number, liquidity: number}>;
  getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<{price: number, fee: number, liquidity: number}>;
  executeSwap(dex: "raydium" | "meteora", order: Order): Promise<{txHash: string, executedPrice: number}>;
}

interface SettlementRepo {
  save(settlement: Settlement): Promise<Settlement>;
}

export class SettlementService {
  constructor(
    private orderRepo: OrderRepo,
    private dexRouter: DexRouter,
    private settlementRepo: SettlementRepo
  ) {}

  async settle(order: Order, chosenQuote: {price: number, fee: number}, slippageTolerancePercent: number = 1.0) {
    const direction = this.getDirection(order);
    const maxAcceptable = chosenQuote.price * (1 + slippageTolerancePercent / 100);
    const minAcceptable = chosenQuote.price * (1 - slippageTolerancePercent / 100);

    // Get current market quote
    const dex = order.chosenDex as "raydium" | "meteora";
    const currentQuote = dex === 'raydium'
      ? await this.dexRouter.getRaydiumQuote(order.tokenIn, order.tokenOut, order.amountIn)
      : await this.dexRouter.getMeteoraQuote(order.tokenIn, order.tokenOut, order.amountIn);
    const currentPrice = currentQuote.price;

    if (direction === 'buy' && currentPrice > maxAcceptable) {
      throw new Error('slippage_exceeded');
    }
    if (direction === 'sell' && currentPrice < minAcceptable) {
      throw new Error('slippage_exceeded');
    }

    // Proceed with execution
    const { txHash, executedPrice } = await this.dexRouter.executeSwap(dex, order);

    // Persist to order
    order.executedPrice = executedPrice;
    order.txHash = txHash;
    await this.orderRepo.save(order);

    // Create settlement ledger record
    const settlement = new Settlement();
    settlement.orderId = order.id;
    settlement.executedPrice = executedPrice;
    settlement.fee = chosenQuote.fee;
    settlement.txHash = txHash;
    await this.settlementRepo.save(settlement);
  }

  private getDirection(order: Order): 'buy' | 'sell' {
    // Define direction based on tokenIn/out: if tokenOut is USDC, assume selling tokenIn for USDC
    if (order.tokenOut === 'USDC') return 'sell';
    return 'buy';
  }
}