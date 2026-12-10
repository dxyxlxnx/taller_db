import { redisClient, isRedisReady } from '../config/redis.js';

const DEFAULT_TTL_SECONDS = Number(process.env.REDIS_TTL_SECONDS) || 60;

/**
 * Reads a JSON value from Redis. Returns null on miss or if Redis is unavailable (fallback).
 */
export const getCache = async (key) => {
  if (!isRedisReady()) {
    return null;
  }

  try {
    const raw = await redisClient.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn(`Cache read error for key "${key}":`, error.message);
    return null;
  }
};

/**
 * Stores a JSON-serializable value in Redis with an absolute TTL in seconds.
 */
export const setCache = async (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  if (!isRedisReady()) {
    return false;
  }

  try {
    await redisClient.set(key, JSON.stringify(value), {
      EX: ttlSeconds,
    });
    return true;
  } catch (error) {
    console.warn(`Cache write error for key "${key}":`, error.message);
    return false;
  }
};

/**
 * Deletes a single cache key from Redis (event-based invalidation).
 */
export const deleteCache = async (key) => {
  if (!isRedisReady()) {
    return false;
  }

  try {
    await redisClient.del(key);
    return true;
  } catch (error) {
    console.warn(`Cache delete error for key "${key}":`, error.message);
    return false;
  }
};

/**
 * Deletes all keys matching a glob pattern (e.g. "cache:users:*") using SCAN.
 */
export const deleteCacheByPattern = async (pattern) => {
  if (!isRedisReady()) {
    return 0;
  }

  try {
    let deleted = 0;
    for await (const keysBatch of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      const keys = Array.isArray(keysBatch) ? keysBatch : [keysBatch];
      if (keys.length > 0) {
        deleted += await redisClient.del(keys);
      }
    }
    return deleted;
  } catch (error) {
    console.warn(`Cache pattern delete error for "${pattern}":`, error.message);
    return 0;
  }
};

/**
 * Cache-Aside helper: returns cached value on hit, or executes fetcher(),
 * caches the result with an absolute TTL, and returns it on miss.
 */
export const getOrSetCache = async (key, fetcher, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  const cached = await getCache(key);
  if (cached !== null) {
    return cached;
  }

  const freshData = await fetcher();
  await setCache(key, freshData, ttlSeconds);
  return freshData;
};
