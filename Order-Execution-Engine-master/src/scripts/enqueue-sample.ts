import { enqueueOrder } from '../queue/producer';

async function main() {
  try {
    // Sample order 1
    await enqueueOrder('order-1', {
      orderId: 'order-1',
      tokenIn: 'ETH',
      tokenOut: 'USDC',
      amount: '1.0',
      slippage: 0.5,
    });

    console.log('Enqueued sample order 1');

    // Sample order 2
    await enqueueOrder('order-2', {
      orderId: 'order-2',
      tokenIn: 'USDC',
      tokenOut: 'ETH',
      amount: '1000',
      slippage: 0.3,
    });

    console.log('Enqueued sample order 2');

    process.exit(0);
  } catch (error) {
    console.error('Error enqueuing sample orders:', error);
    process.exit(1);
  }
}

main();