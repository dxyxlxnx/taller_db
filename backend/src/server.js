import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import 'dotenv/config';

import { testConnection } from './config/db.js';
import { connectRedis, disconnectRedis } from './config/redis.js';
import {
  apiRateLimiter,
  refreshRateLimiters,
} from './middleware/rateLimit.middleware.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import healthRoutes from './routes/health.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import vehicleRoutes from './routes/vehicle.routes.js';
import { errorHandler } from './middleware/error.middleware.js';

export const app = express();
const PORT = process.env.PORT || 3000;

// Security and utility middlewares
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting middleware (general API level)
app.use('/api/v1', apiRateLimiter);

// API v1 routes
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/catalog', catalogRoutes);
app.use('/api/v1/vehicles', vehicleRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// Global error handler
app.use(errorHandler);

// Start server
export const startServer = async () => {
  if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
    console.error('Fatal error: JWT_SECRET environment variable is required to start the server.');
    process.exit(1);
  }

  await testConnection();
  const redisConnected = await connectRedis();

  if (redisConnected) {
    refreshRateLimiters();
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    await disconnectRedis();
    server.close(() => process.exit(0));
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  return server;
};

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  startServer();
}
