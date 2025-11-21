# Order Execution Engine

A high-performance, real-time order execution system built with Node.js and TypeScript, designed for financial trading platforms. The system provides asynchronous order processing with DEX routing capabilities, real-time status updates, and robust error handling.

##  Features

### Core Functionality
- **Asynchronous Order Processing**: Orders are queued and processed asynchronously using Redis-backed BullMQ queues
- **DEX Routing**: Intelligent routing between multiple DEXs (Raydium, Meteora) based on price efficiency and liquidity
- **Real-time Updates**: WebSocket connections for live order status updates
- **Comprehensive Logging**: Full order history tracking and audit trails
- **Notification System**: Real-time notifications for order status changes

### Performance & Reliability
- **Rate Limiting**: Built-in rate limiting (100 orders/minute) to prevent system overload
- **Retry Mechanism**: Exponential backoff retry logic with configurable maximum attempts
- **Concurrency Control**: Configurable worker concurrency for optimal throughput
- **Health Monitoring**: Built-in health check endpoints

### Technical Features
- **Type-safe**: Full TypeScript implementation with strict typing
- **Scalable Architecture**: Modular design supporting horizontal scaling
- **Database Persistence**: PostgreSQL with TypeORM for reliable data storage
- **Message Queue**: Redis pub/sub for real-time communication

##  Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Fastify API   │    │   BullMQ Queue  │    │   Order Worker  │
│   - REST API    │◄──►│   Redis         │◄──►│   - DEX Routing  │
│   - WebSockets  │    │                 │    │   - Execution    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ PostgreSQL DB   │    │   Redis Pub/Sub │    │ Mock DEX Router │
│ - Orders        │◄──►│ - Notifications │    │ - Raydium       │
│ - History       │    │                 │    │ - Meteora       │
│ - Settlements   │    └─────────────────┘    └─────────────────┘
└─────────────────┘

```

### Components

- **API Server**: Fastify-based REST API and WebSocket server
- **Order Worker**: BullMQ worker processing orders asynchronously
- **DEX Router**: Interfaces with decentralized exchanges for quotes and execution
- **Services**: Business logic layer (OrderService, NotificationService, SettlementService)
- **Database**: PostgreSQL with TypeORM entities
- **Queue System**: Redis-backed job queues with pub/sub capabilities

##  Order Flow

1. **Order Creation**: Client submits order via REST API
2. **Queue Processing**: Order is queued for asynchronous processing
3. **DEX Routing**: Worker fetches quotes from multiple DEXs
4. **Execution**: Best DEX is selected and swap is executed
5. **Confirmation**: Transaction hash and execution details are recorded
6. **Notification**: Real-time updates sent via WebSocket and pub/sub

### Order States
- `PENDING`: Order created, waiting in queue
- `ROUTING`: Fetching quotes from DEXs
- `BUILDING`: Constructing transaction
- `SUBMITTED`: Transaction submitted to blockchain
- `CONFIRMED`: Transaction confirmed with hash and price
- `FAILED`: Order failed after maximum retries

##  Setup & Installation

### Prerequisites
- Node.js 18+
- Docker and Docker Compose
- PostgreSQL (optional, can use Docker)

### Quick Start with Docker

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd order-execution-engine
   ```

2. **Start infrastructure services**
   ```bash
   docker-compose up -d
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

5. **Build and run**
   ```bash
   npm run build
   npm start
   ```

### Manual Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start PostgreSQL and Redis**
   ```bash
   # Using Docker
   docker run -d -p 5432:5432 -e POSTGRES_DB=order_execution -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=password postgres:latest
   docker run -d -p 6379:6379 redis:latest
   ```

3. **Configure environment variables**
   ```bash
   # .env
   NODE_ENV=development
   DB_HOST=localhost
   DB_PORT=5432
   DB_USERNAME=postgres
   DB_PASSWORD=password
   DB_DATABASE=order_execution
   REDIS_URL=redis://localhost:6379
   PORT=3000
   ```

4. **Run database migrations**
   ```bash
   npm run build
   # Migrations are handled automatically by TypeORM
   ```

5. **Start the application**
   ```bash
   npm run dev  # Development mode with hot reload
   # or
   npm run build && npm start  # Production mode
   ```

## 📡 API Documentation

### REST API

#### Create Order
```http
POST /api/orders/execute
Content-Type: application/json

{
  "userId": "user123",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": "1.0"
}
```

**Response:**
```json
{
  "orderId": "uuid-generated-order-id"
}
```

#### Health Check
```http
GET /health
```

**Response:**
```json
{
  "status": "OK"
}
```

### WebSocket API

**Connect to order updates:**
```
ws://localhost:3000/ws?orderId=<order-id>
```

**Message format:**
```json
{
  "orderId": "uuid",
  "status": "confirmed",
  "details": {
    "txHash": "transaction-hash",
    "executedPrice": "1.234",
    "chosenDex": "raydium"
  }
}
```

##  Testing

### Run Tests
```bash
npm test
```

### Test Coverage
```bash
npm run test:coverage
```

### Linting
```bash
npm run lint
```

##  Docker Deployment

### Build and Run
```bash
# Build the application
docker build -t order-execution-engine .

# Run with dependencies
docker-compose up
```

### Production Configuration
- Use environment-specific docker-compose files
- Configure proper secrets management
- Set up health checks and monitoring
- Configure reverse proxy (nginx/caddy)

##  Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | Application environment |
| `PORT` | `3000` | Server port |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USERNAME` | `postgres` | Database username |
| `DB_PASSWORD` | `password` | Database password |
| `DB_DATABASE` | `order_execution` | Database name |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection URL |

### Performance Tuning

- **Worker Concurrency**: Adjust in `OrderWorker` constructor
- **Rate Limiting**: Modify `RateLimiter` class parameters
- **Queue Limits**: Configure BullMQ limiter settings
- **Database Connection Pool**: Adjust TypeORM connection settings

##  Monitoring & Observability

### Logging
- Structured logging with Winston
- Order processing logs with correlation IDs
- Error tracking and alerting

### Metrics
- Order throughput and latency
- Queue depth and processing times
- DEX routing success rates
- Error rates and retry patterns

### Health Checks
- Application health endpoint: `/health`
- Database connectivity checks
- Redis connectivity checks
- Worker process monitoring

##  Security Considerations

- Input validation and sanitization
- Rate limiting to prevent abuse
- Secure WebSocket connections (WSS in production)
- Database connection encryption
- Environment variable security
- API authentication (to be implemented)

##  Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Run linting and tests
6. Submit a pull request

### Development Guidelines
- Follow TypeScript strict mode
- Maintain test coverage above 80%
- Use conventional commit messages
- Document public APIs

##  License

This project is licensed under the MIT License - see the LICENSE file for details.

##  Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review existing issues and solutions

---

*Built with  using Node.js, TypeScript, and modern web technologies*