import Redis from 'ioredis';
import { SessionStore } from '../types.js';

export class RedisSessionStore implements SessionStore {
  private redis: Redis;

  constructor(redisUrl?: string) {
    this.redis = new Redis(redisUrl || 'redis://localhost:6379', {
      keyPrefix: 'auth:',
      enableOfflineQueue: false,
      maxRetriesPerRequest: 3
    });

    this.redis.on('error', (err) => {
      console.error('Redis connection error:', err);
    });
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    const serialized = JSON.stringify(value);
    
    if (ttl) {
      await this.redis.setex(key, ttl, serialized);
    } else {
      await this.redis.set(key, serialized);
    }
  }

  async get(key: string): Promise<any> {
    const value = await this.redis.get(key);
    
    if (!value) {
      return null;
    }
    
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.redis.exists(key);
    return result === 1;
  }

  async disconnect(): Promise<void> {
    await this.redis.quit();
  }
}

/**
 * In-memory session store for development/testing
 */
export class MemorySessionStore implements SessionStore {
  private store = new Map<string, { value: any; expiresAt?: number }>();

  async set(key: string, value: any, ttl?: number): Promise<void> {
    const entry = {
      value,
      expiresAt: ttl ? Date.now() + ttl * 1000 : undefined
    };
    
    this.store.set(key, entry);
  }

  async get(key: string): Promise<any> {
    const entry = this.store.get(key);
    
    if (!entry) {
      return null;
    }
    
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    
    return entry.value;
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async exists(key: string): Promise<boolean> {
    const entry = this.store.get(key);
    
    if (!entry) {
      return false;
    }
    
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return false;
    }
    
    return true;
  }

  // Cleanup expired entries
  cleanup(): void {
    const now = Date.now();
    
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt && now > entry.expiresAt) {
        this.store.delete(key);
      }
    }
  }
}