import { createClient } from 'redis';
import 'dotenv/config';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const globalForRedis = globalThis;

const createRedisInstance = () => {
  const client = createClient({
    url: REDIS_URL,
    socket: {
      connectTimeout: 3000,
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          return false;
        }
        return Math.min(retries * 200, 3000);
      },
    },
  });

  client.on('ready', () => {
    console.log(`Redis connected successfully at ${REDIS_URL}`);
  });

  client.on('error', (error) => {
    console.warn('Redis client warning:', error.message);
  });

  return client;
};

export const redisClient = globalForRedis.__redisClient ?? createRedisInstance();

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.__redisClient = redisClient;
}

/**
 * Returns true when the Redis client is open and ready to execute commands.
 */
export const isRedisReady = () => redisClient.isOpen && redisClient.isReady;

/**
 * Connects to Redis safely without crashing the server if Redis is offline.
 */
export const connectRedis = async () => {
  if (redisClient.isOpen) {
    return true;
  }

  try {
    await redisClient.connect();
    return true;
  } catch (error) {
    console.warn(
      `Redis unavailable (${error.message}). Falling back to direct PostgreSQL queries.`
    );
    return false;
  }
};

/**
 * Gracefully closes the Redis connection if open.
 */
export const disconnectRedis = async () => {
  if (redisClient.isOpen) {
    await redisClient.quit();
  }
};
