import { rateLimit } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redisClient, isRedisReady } from '../config/redis.js';

const DEFAULT_API_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000;
const DEFAULT_API_MAX = Number(process.env.RATE_LIMIT_MAX) || 100;

const DEFAULT_AUTH_WINDOW_MS = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 900000;
const DEFAULT_AUTH_MAX = Number(process.env.AUTH_RATE_LIMIT_MAX) || 10;

const DEFAULT_READ_WINDOW_MS = Number(process.env.READ_RATE_LIMIT_WINDOW_MS) || 60000;
const DEFAULT_READ_MAX = Number(process.env.READ_RATE_LIMIT_MAX) || 60;

const DEFAULT_WRITE_WINDOW_MS = Number(process.env.WRITE_RATE_LIMIT_WINDOW_MS) || 60000;
const DEFAULT_WRITE_MAX = Number(process.env.WRITE_RATE_LIMIT_MAX) || 20;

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

const buildLimiters = () => ({
  api: createRateLimiter({
    windowMs: DEFAULT_API_WINDOW_MS,
    max: DEFAULT_API_MAX,
    prefix: 'rl:api:',
    message: 'Too many requests, please try again in a moment.',
  }),
  auth: createRateLimiter({
    windowMs: DEFAULT_AUTH_WINDOW_MS,
    max: DEFAULT_AUTH_MAX,
    prefix: 'rl:auth:',
    message: 'Too many authentication attempts, please try again later.',
  }),
  read: createRateLimiter({
    windowMs: DEFAULT_READ_WINDOW_MS,
    max: DEFAULT_READ_MAX,
    prefix: 'rl:read:',
    message: 'Too many read requests, please try again in a moment.',
  }),
  write: createRateLimiter({
    windowMs: DEFAULT_WRITE_WINDOW_MS,
    max: DEFAULT_WRITE_MAX,
    prefix: 'rl:write:',
    message: 'Too many write requests, please try again in a moment.',
  }),
});

let limiters = buildLimiters();

/**
 * Rebuilds all active rate limiters (e.g. right after Redis connects)
 * so every tier attaches to RedisStore.
 */
export const refreshRateLimiters = () => {
  limiters = buildLimiters();
};

export const apiRateLimiter = (req, res, next) => limiters.api(req, res, next);
export const authRateLimiter = (req, res, next) => limiters.auth(req, res, next);
export const readRateLimiter = (req, res, next) => limiters.read(req, res, next);
export const writeRateLimiter = (req, res, next) => limiters.write(req, res, next);
