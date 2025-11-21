import { SettlementService } from '../services/SettlementService';
import { Order } from '../entity/Order';
import { Settlement } from '../entity/Settlement';

describe('SettlementService', () => {
  let service: SettlementService;
  let mockOrderRepo: any;
  let mockDexRouter: any;
  let mockSettlementRepo: any;

  beforeEach(() => {
    mockOrderRepo = {
      save: jest.fn(),
      findOne: jest.fn(),
    };
    mockDexRouter = {
      getRaydiumQuote: jest.fn(),
      getMeteoraQuote: jest.fn(),
      executeSwap: jest.fn(),
    };
    mockSettlementRepo = {
      save: jest.fn(),
    };
    service = new SettlementService(mockOrderRepo, mockDexRouter, mockSettlementRepo);
  });

  describe('settle', () => {
    it('should settle successfully when price is within tolerance', async () => {
      const order = new Order();
      order.id = 'order1';
      order.tokenIn = 'SOL';
      order.tokenOut = 'USDC';
      order.amountIn = 10;
      order.chosenDex = 'raydium';

      const chosenQuote = { price: 100, fee: 0.002 };

      mockDexRouter.getRaydiumQuote.mockResolvedValue({ price: 101, fee: 0.002, liquidity: 1000000 });
      mockDexRouter.executeSwap.mockResolvedValue({ txHash: 'tx123', executedPrice: 101 });

      await service.settle(order, chosenQuote, 2.0);

      expect(mockOrderRepo.save).toHaveBeenCalledWith(order);
      expect(order.executedPrice).toBe(101);
      expect(order.txHash).toBe('tx123');

      expect(mockSettlementRepo.save).toHaveBeenCalledWith(expect.objectContaining({
        orderId: 'order1',
        executedPrice: 101,
        fee: 0.002,
        txHash: 'tx123',
      }));
    });

    it('should fail when slippage exceeds tolerance for sell order', async () => {
      const order = new Order();
      order.tokenIn = 'SOL';
      order.tokenOut = 'USDC';
      order.chosenDex = 'raydium';

      const chosenQuote = { price: 100, fee: 0.002 };

      mockDexRouter.getRaydiumQuote.mockResolvedValue({ price: 98, fee: 0.002, liquidity: 1000000 }); // Below min acceptable

      await expect(service.settle(order, chosenQuote, 1.0)).rejects.toThrow('slippage_exceeded');
    });
  });
});