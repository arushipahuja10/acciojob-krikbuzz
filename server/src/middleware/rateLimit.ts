import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { getRedisClient } from '../config/redis.js';
import { AppError } from './errorHandler.js';

const memoryWindows = new Map<string, number[]>();

export function createChatRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
}) {
  const { maxRequests, windowMs } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const userId = req.user?.id ?? req.ip ?? 'anonymous';
    const key = `ratelimit:chat:${userId}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    const canUseRedis =
      Boolean(env.REDIS_URL) &&
      !(env.NODE_ENV === 'production' && env.REDIS_URL.includes('localhost'));

    if (canUseRedis) {
      try {
        const redis = getRedisClient();
        if (redis.status === 'wait') {
          await redis.connect();
        }
        if (redis.status === 'ready') {
          const multi = redis.multi();
          multi.zremrangebyscore(key, 0, windowStart);
          multi.zcard(key);
          const results = await multi.exec();
          const currentCount = Number(results?.[1]?.[1] ?? 0);

          if (currentCount >= maxRequests) {
            res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
            next(
              new AppError(
                429,
                `Rate limit exceeded: max ${maxRequests} messages per ${windowMs / 1000}s`,
                'RATE_LIMITED'
              )
            );
            return;
          }

          const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
          await redis
            .multi()
            .zadd(key, now, member)
            .pexpire(key, windowMs)
            .exec();
          next();
          return;
        }
      } catch {
        // Fallback to in-memory sliding window if Redis is unavailable
      }
    }

    const timestamps = (memoryWindows.get(key) ?? []).filter((t) => t > windowStart);
    if (timestamps.length >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      next(
        new AppError(
          429,
          `Rate limit exceeded: max ${maxRequests} messages per ${windowMs / 1000}s`,
          'RATE_LIMITED'
        )
      );
      return;
    }
    timestamps.push(now);
    memoryWindows.set(key, timestamps);
    next();
  };
}
