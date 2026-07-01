# LogLoom

LogLoom is a lightweight, real-time log aggregation and visualization platform designed for distributed microservice environments. It stitches together streaming logs from heterogeneous services into a single interactive dashboard with sub-second latency.

## Features

- **Real-time Log Ingestion** - Accept structured log events via WebSocket with sub-second latency
- **Interactive Dashboards** - Create customizable dashboards with drag-and-drop widgets
- **Alert DSL** - Define dynamic alert rules using a simple domain-specific language
- **Push Notifications** - Receive browser push notifications when alerts trigger
- **Processor Plugins** - Extend LogLoom with custom processors for event transformation
- **Multiple Visualizations** - Heatmaps, trend charts, timelines, and more

## Architecture

```
                    ┌─────────────────┐
                    │  Log Producers   │
                    │  (Services)     │
                    └────────┬────────┘
                             │ WebSocket
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                      LogLoom Backend                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │  WebSocket  │  │   Alert     │  │   REST API          │  │
│  │  Server     │  │   Engine     │  │   (Express)         │  │
│  └──────┬──────┘  └──────┬──────┘  └─────────────────────┘  │
│         │                │                                    │
│  ┌──────▼──────────────────────────────────────────────┐    │
│  │              Event Pipeline                           │    │
│  │  ┌──────────────────────────────────────────────┐    │    │
│  │  │  Processors (transform, filter, enrich)      │    │    │
│  │  └──────────────────────────────────────────────┘    │    │
│  └──────────────────────────────────────────────────────┘    │
│         │                │                                    │
│  ┌──────▼──────┐  ┌──────▼──────┐                           │
│  │   Redis     │  │ PostgreSQL  │                           │
│  │   Pub/Sub   │  │   Storage   │                           │
│  └─────────────┘  └─────────────┘                           │
└──────────────────────────────────────────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │  WebSocket       │
                    │  Clients         │
                    │  (Frontend)     │
                    └─────────────────┘
```

## Tech Stack

- **Backend**: Node.js 20, Express, TypeScript
- **WebSocket**: ws library with Socket.IO fallback
- **Database**: PostgreSQL with JSONB for flexible fields
- **Cache/Pub-Sub**: Redis
- **Frontend**: React 18, TypeScript, Zustand
- **Charts**: Recharts, D3.js
- **Testing**: Vitest, Playwright

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- Redis 7+

### Installation

1. Clone the repository:
```bash
git clone https://github.com/your-org/logloom.git
cd logloom
```

2. Install dependencies:
```bash
npm ci
```

3. Copy the environment file:
```bash
cp .env.example .env
```

4. Start the infrastructure services:
```bash
npm run docker:up
```

5. Run database migrations:
```bash
npm run db:migrate
```

6. Seed the database with sample data:
```bash
npm run db:seed
```

7. Start the development server:
```bash
npm run dev
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- WebSocket: ws://localhost:3000/ws

### Demo Credentials

After seeding the database, you can log in with:

- **Admin**: admin@logloom.io / admin123
- **Viewer**: viewer@logloom.io / viewer123

## API Reference

### Authentication

```bash
# Login
POST /api/v1/auth/login
{
  "email": "admin@logloom.io",
  "password": "admin123"
}

# Response
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "uuid",
      "email": "admin@logloom.io",
      "role": "admin"
    }
  }
}
```

### Streams

```bash
# Create stream
POST /api/v1/streams
Authorization: Bearer <token>
{
  "name": "my-service",
  "description": "My microservice logs",
  "retentionDays": 30
}

# Get events
GET /api/v1/streams/:id/events?severity=error&limit=100
```

### Alerts

```bash
# Create alert
POST /api/v1/alerts
{
  "name": "High Error Rate",
  "streamId": "uuid",
  "dslExpression": "count(severity=error) > 10 in 5m",
  "notificationTargets": [
    { "type": "webhook", "endpoint": "https://hooks.example.com/alerts" }
  ]
}
```

### Alert DSL Syntax

LogLoom supports a simple DSL for defining alert conditions:

```
# Count-based alerts
count(severity=error) > 10 in 5m
count(severity=warn) >= 5 in 10m

# Rate-based alerts
rate(severity=error) > 0.1 in 5m
rate(severity=error) >= 1.0 in 1h

# Time units: s (seconds), m (minutes), h (hours)
```

### Dashboards

```bash
# Create dashboard
POST /api/v1/dashboards
{
  "name": "My Dashboard",
  "layout": [
    { "i": "widget-1", "x": 0, "y": 0, "w": 6, "h": 4 }
  ]
}

# Add widget
POST /api/v1/dashboards/:id/widgets
{
  "type": "heatmap",
  "title": "Error Heatmap",
  "config": { "streamId": "uuid" },
  "position": { "i": "widget-1", "x": 0, "y": 0, "w": 6, "h": 4 }
}
```

## WebSocket API

Connect to `ws://localhost:3000/ws` with authentication:

```javascript
// Authenticate
{ "type": "auth", "payload": { "token": "..." } }

// Subscribe to streams
{ "type": "subscribe", "payload": { "streamIds": ["uuid1", "uuid2"] } }

// Send events
{
  "type": "event",
  "payload": {
    "streamId": "uuid",
    "events": [
      {
        "timestamp": "2025-01-01T12:00:00Z",
        "severity": "error",
        "message": "Connection timeout",
        "metadata": { "service": "auth" }
      }
    ]
  }
}
```

## Processor Plugins

Create custom processors in the `plugins/` directory:

```javascript
// plugins/example-transform.js
module.exports = function() {
  return {
    name: 'example-transform',
    version: '1.0.0',
    type: 'transform',
    configSchema: {
      uppercase: { type: 'boolean', default: false }
    },
    process: function(event, config) {
      if (config.uppercase) {
        event.message = event.message.toUpperCase();
      }
      return event;
    }
  };
};
```

## Deployment

### Docker Compose (Development)

```bash
npm run docker:up
```

### Docker (Production)

```bash
docker build -t logloom .
docker run -p 3000:3000 logloom
```

### Kubernetes

```bash
kubectl apply -f k8s/deployment.yaml
```

## Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | postgresql://postgres:postgres@localhost:5432/logloom |
| `REDIS_URL` | Redis connection string | redis://localhost:6379 |
| `JWT_SECRET` | Secret for JWT signing | - |
| `PORT` | HTTP server port | 3000 |
| `CORS_ORIGIN` | Allowed CORS origins | http://localhost:5173 |
| `VAPID_PUBLIC_KEY` | Web push public key | - |
| `VAPID_PRIVATE_KEY` | Web push private key | - |

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test -- --coverage

# Run integration tests
npm run test:integration
```

## Project Structure

```
logloom/
├── src/
│   ├── backend/           # Node.js backend
│   │   ├── config/       # Configuration
│   │   ├── db/           # Database (PostgreSQL)
│   │   ├── middleware/   # Express middleware
│   │   ├── routes/       # REST API routes
│   │   ├── services/     # Business logic
│   │   ├── websocket/    # WebSocket handling
│   │   └── index.ts      # Entry point
│   ├── frontend/          # React SPA
│   │   ├── src/
│   │   │   ├── components/  # React components
│   │   │   ├── hooks/       # Custom hooks
│   │   │   ├── pages/       # Page components
│   │   │   ├── stores/      # Zustand stores
│   │   │   ├── types/       # TypeScript types
│   │   │   ├── widgets/     # Dashboard widgets
│   │   │   └── utils/        # Utilities
│   │   └── App.tsx
│   └── shared/           # Shared types
├── k8s/                  # Kubernetes manifests
├── plugins/              # Processor plugins
├── .github/workflows/    # CI/CD pipelines
├── docker-compose.yml
├── Dockerfile
└── README.md
```

## License

MIT
