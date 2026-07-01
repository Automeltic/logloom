import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';

import { config } from './config/index.js';
import { pool, healthCheck as dbHealthCheck } from './db/pool.js';
import { redisService } from './services/redis.service.js';
import { processorService } from './services/processor.service.js';
import { wsManager } from './websocket/manager.js';
import { logger } from './utils/logger.js';

import authRoutes from './routes/auth.routes.js';
import streamRoutes from './routes/stream.routes.js';
import alertRoutes from './routes/alert.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import processorRoutes from './routes/processor.routes.js';
import notificationRoutes from './routes/notification.routes.js';

const app = express();

app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(cors({
  origin: config.cors.origin,
  credentials: true
}));
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', async (req, res) => {
  const dbHealthy = await dbHealthCheck();
  const redisHealthy = await redisService.healthCheck();

  const status = dbHealthy && redisHealthy ? 'healthy' : 'unhealthy';

  res.status(status === 'healthy' ? 200 : 503).json({
    status,
    timestamp: new Date().toISOString(),
    services: {
      database: dbHealthy ? 'up' : 'down',
      redis: redisHealthy ? 'up' : 'down',
      websocket: wsManager.getClientCount() > 0 ? 'up' : 'down'
    },
    stats: {
      wsClients: wsManager.getClientCount()
    }
  });
});

app.get('/metrics', (req, res) => {
  res.json({
    timestamp: new Date().toISOString(),
    websocket: {
      clients: wsManager.getClientCount()
    }
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/streams', streamRoutes);
app.use('/api/v1/alerts', alertRoutes);
app.use('/api/v1/dashboards', dashboardRoutes);
app.use('/api/v1/processors', processorRoutes);
app.use('/api/v1/notifications', notificationRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});

const server = createServer(app);

wsManager.initialize(server);

async function start(): Promise<void> {
  try {
    await processorService.loadProcessors();
    logger.info('Processors loaded');

    server.listen(config.server.port, () => {
      logger.info(`Server running on port ${config.server.port}`);
      logger.info(`WebSocket server running on ws://localhost:${config.server.port}/ws`);
      logger.info(`Health check: http://localhost:${config.server.port}/health`);
      logger.info(`API base: http://localhost:${config.server.port}/api/v1`);
    });
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
}

async function shutdown(): Promise<void> {
  logger.info('Shutting down gracefully...');

  wsManager.close();
  await redisService.close();
  await pool.end();

  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

start();

export { app, server };
