import Redis from 'ioredis';
import { config } from '../config/index.js';

export class RedisService {
  private publisher: Redis;
  private subscriber: Redis;
  private subscriptions: Map<string, Set<(message: string) => void>> = new Map();

  constructor() {
    this.publisher = new Redis(config.redis.url, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      }
    });

    this.subscriber = new Redis(config.redis.url, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 2000);
      }
    });

    this.subscriber.on('message', (channel, message) => {
      const handlers = this.subscriptions.get(channel);
      if (handlers) {
        handlers.forEach((handler) => handler(message));
      }
    });

    this.publisher.on('error', (err) => {
      console.error('Redis publisher error:', err);
    });

    this.subscriber.on('error', (err) => {
      console.error('Redis subscriber error:', err);
    });
  }

  async publish(channel: string, message: string): Promise<void> {
    await this.publisher.publish(channel, message);
  }

  async subscribe(channel: string, handler: (message: string) => void): Promise<void> {
    if (!this.subscriptions.has(channel)) {
      this.subscriptions.set(channel, new Set());
      await this.subscriber.subscribe(channel);
    }
    this.subscriptions.get(channel)!.add(handler);
  }

  async unsubscribe(channel: string, handler?: (message: string) => void): Promise<void> {
    if (!this.subscriptions.has(channel)) return;

    if (handler) {
      this.subscriptions.get(channel)!.delete(handler);
      if (this.subscriptions.get(channel)!.size === 0) {
        this.subscriptions.delete(channel);
        await this.subscriber.unsubscribe(channel);
      }
    } else {
      this.subscriptions.delete(channel);
      await this.subscriber.unsubscribe(channel);
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.publisher.setex(key, ttlSeconds, value);
    } else {
      await this.publisher.set(key, value);
    }
  }

  async get(key: string): Promise<string | null> {
    return this.publisher.get(key);
  }

  async del(key: string): Promise<void> {
    await this.publisher.del(key);
  }

  async incr(key: string): Promise<number> {
    return this.publisher.incr(key);
  }

  async expire(key: string, seconds: number): Promise<void> {
    await this.publisher.expire(key, seconds);
  }

  async zadd(key: string, score: number, member: string): Promise<void> {
    await this.publisher.zadd(key, score, member);
  }

  async zrangebyscore(key: string, min: number, max: number): Promise<string[]> {
    return this.publisher.zrangebyscore(key, min, max);
  }

  async zremrangebyscore(key: string, min: number, max: number): Promise<void> {
    await this.publisher.zremrangebyscore(key, min, max);
  }

  async healthCheck(): Promise<boolean> {
    try {
      const result = await this.publisher.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.publisher.quit();
    await this.subscriber.quit();
  }
}

export const redisService = new RedisService();
