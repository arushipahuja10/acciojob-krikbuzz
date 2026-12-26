import { Redis } from 'ioredis';
import { env } from './env.js';

let client: Redis | null = null;

export function getRedisClient(): Redis {
  if (!client) {
    client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
    });
    client.on('error', (err) => {
      console.warn('[redis] Connection warning:', err.message);
    });
  }
  return client;
}

export function createRedisSubscriber(): Redis {
  const sub = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });
  sub.on('error', (err) => {
    console.warn('[redis:sub] Connection warning:', err.message);
  });
  return sub;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit().catch(() => client?.disconnect());
    client = null;
  }
}
