import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redisClient, isRedisReady } from '../config/redis.js';

const DEFAULT_API_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000;
const DEFAULT_API_MAX = Number(process.env.RATE_LIMIT_MAX) || 100;

const DEFAULT_AUTH_WINDOW_MS = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 900000;
const DEFAULT_AUTH_MAX = Number(process.env.AUTH_RATE_LIMIT_MAX) || 10;

/**
 * Creates a rate-limit middleware backed by Redis when connected,
 * falling back safely to in-memory store if Redis is unavailable.
 */
export const createRateLimiter = ({
  windowMs = DEFAULT_API_WINDOW_MS,
  max = DEFAULT_API_MAX,
  prefix = 'rl:api:',
  message = 'Too many requests, please try again later.',
} = {}) => {
  const options = {
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    handler: (req, res) => {
      return res.status(429).json({
        success: false,
        message,
      });
    },
  };

  if (isRedisReady()) {
    options.store = new RedisStore({
      sendCommand: (...args) => redisClient.sendCommand(args),
      prefix,
    });
  }

  return rateLimit(options);
};

let activeApiLimiter = createRateLimiter({
  windowMs: DEFAULT_API_WINDOW_MS,
  max: DEFAULT_API_MAX,
  prefix: 'rl:api:',
  message: 'Too many requests, please try again in a moment.',
});

let activeAuthLimiter = createRateLimiter({
  windowMs: DEFAULT_AUTH_WINDOW_MS,
  max: DEFAULT_AUTH_MAX,
  prefix: 'rl:auth:',
  message: 'Too many authentication attempts, please try again later.',
});

/**
 * Rebuilds the active rate limiters (e.g. right after Redis connects)
 * so both general and auth limiters attach to RedisStore.
 */
export const refreshRateLimiters = () => {
  activeApiLimiter = createRateLimiter({
    windowMs: DEFAULT_API_WINDOW_MS,
    max: DEFAULT_API_MAX,
    prefix: 'rl:api:',
    message: 'Too many requests, please try again in a moment.',
  });

  activeAuthLimiter = createRateLimiter({
    windowMs: DEFAULT_AUTH_WINDOW_MS,
    max: DEFAULT_AUTH_MAX,
    prefix: 'rl:auth:',
    message: 'Too many authentication attempts, please try again later.',
  });
};

export const apiRateLimiter = (req, res, next) => activeApiLimiter(req, res, next);
export const authRateLimiter = (req, res, next) => activeAuthLimiter(req, res, next);
