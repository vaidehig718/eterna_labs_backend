import { AppDataSource, getOrderRepository } from '../db/index';
import { Order, OrderStatus } from '../entity/Order';
import { validateCreateOrderDto, CreateOrderDto } from '../dto/CreateOrderDto';
import { OrderService } from '../services/OrderService';

describe('Order Entity', () => {
  beforeAll(async () => {
    // Initialize database for testing
    await AppDataSource.initialize();
  });

  afterAll(async () => {
    // Close database connection
    await AppDataSource.destroy();
  });

  it('should create and persist an Order', async () => {
    const orderRepository = getOrderRepository();

    const order = new Order();
    order.userId = 'user123';
    order.tokenIn = 'ETH';
    order.tokenOut = 'USDT';
    order.amountIn = 1.5;
    order.status = OrderStatus.PENDING;
    order.chosenDex = null;
    order.executedPrice = null;
    order.txHash = null;
    order.error = null;
    order.attempts = 0;

    const savedOrder = await orderRepository.save(order);
    expect(savedOrder.id).toBeDefined();
    expect(savedOrder.userId).toBe('user123');
    expect(savedOrder.status).toBe(OrderStatus.PENDING);

    // Read it back
    const fetchedOrder = await orderRepository.findOneBy({ id: savedOrder.id });
    expect(fetchedOrder).toBeDefined();
    expect(fetchedOrder!.userId).toBe('user123');
  });
});

describe('CreateOrderDto Validation', () => {
  it('should validate valid CreateOrderDto', () => {
    const validDto = {
      userId: 'user123',
      tokenIn: 'ETH',
      tokenOut: 'USDT',
      amountIn: 1.5
    };
    expect(() => validateCreateOrderDto(validDto)).not.toThrow();
    const result = validateCreateOrderDto(validDto);
    expect(result).toEqual(validDto);
  });

  it('should throw error for empty userId', () => {
    const invalidDto = {
      userId: '',
      tokenIn: 'ETH',
      tokenOut: 'USDT',
      amountIn: 1.5
    };
    expect(() => validateCreateOrderDto(invalidDto)).toThrow();
  });

  it('should throw error for empty tokenIn', () => {
    const invalidDto = {
      userId: 'user123',
      tokenIn: '',
      tokenOut: 'USDT',
      amountIn: 1.5
    };
    expect(() => validateCreateOrderDto(invalidDto)).toThrow();
  });

  it('should throw error for empty tokenOut', () => {
    const invalidDto = {
      userId: 'user123',
      tokenIn: 'ETH',
      tokenOut: '',
      amountIn: 1.5
    };
    expect(() => validateCreateOrderDto(invalidDto)).toThrow();
  });

  it('should throw error for amountIn <= 0', () => {
    const invalidDto = {
      userId: 'user123',
      tokenIn: 'ETH',
      tokenOut: 'USDT',
      amountIn: 0
    };
    expect(() => validateCreateOrderDto(invalidDto)).toThrow();

    const invalidDto2 = {
      userId: 'user123',
      tokenIn: 'ETH',
      tokenOut: 'USDT',
      amountIn: -1
    };
    expect(() => validateCreateOrderDto(invalidDto2)).toThrow();
  });
});

describe('OrderService', () => {
  let mockOrderRepo: any;
  let mockQueueProducer: any;
  let orderService: OrderService;

  beforeEach(() => {
    mockOrderRepo = {
      save: jest.fn()
    };
    mockQueueProducer = {
      add: jest.fn()
    };
    orderService = new OrderService(mockOrderRepo, mockQueueProducer);
  });

  it('should create order and return orderId', async () => {
    const dto: CreateOrderDto = {
      userId: 'user123',
      tokenIn: 'ETH',
      tokenOut: 'USDT',
      amountIn: 1.5
    };

    const mockOrder = new Order();
    mockOrder.id = 'uuid123';
    mockOrderRepo.save.mockResolvedValue(mockOrder);

    const result = await orderService.createOrder(dto);

    expect(mockOrderRepo.save).toHaveBeenCalled();
    const savedOrder = mockOrderRepo.save.mock.calls[0][0];
    expect(savedOrder.userId).toBe(dto.userId);
    expect(savedOrder.tokenIn).toBe(dto.tokenIn);
    expect(savedOrder.tokenOut).toBe(dto.tokenOut);
    expect(savedOrder.amountIn).toBe(dto.amountIn);
    expect(savedOrder.status).toBe(OrderStatus.PENDING);

    expect(mockQueueProducer.add).toHaveBeenCalledWith('orders', { orderId: 'uuid123' });
    expect(result).toEqual({ orderId: 'uuid123' });
  });
});

describe('Queue Integration Test', () => {
  beforeAll(async () => {
    // Start docker-compose services if not already running
    // This assumes Redis is available via docker-compose
  });

  afterAll(async () => {
    // Clean up if needed
  });

  it('should enqueue an order and verify it exists in Redis', async () => {
    const { enqueueOrder } = require('../queue/producer');
    const { getOrdersQueue } = require('../queue/queue');

    const orderId = 'test-order-123';
    const payload = {
      orderId,
      tokenIn: 'ETH',
      tokenOut: 'USDC',
      amount: '1.0',
      slippage: 0.5,
    };

    // Enqueue the order
    await enqueueOrder(orderId, payload);

    // Get the queue to inspect jobs
    const queue = getOrdersQueue();

    // Check if job exists in Redis
    const waitingJobs = await queue.getWaiting();
    const activeJobs = await queue.getActive();
    const completedJobs = await queue.getCompleted();
    const failedJobs = await queue.getFailed();

    const allJobs = [...waitingJobs, ...activeJobs, ...completedJobs, ...failedJobs];
    const job = allJobs.find(j => j.data.orderId === orderId);

    expect(job).toBeDefined();
    expect(job!.data).toEqual(payload);
  });
});