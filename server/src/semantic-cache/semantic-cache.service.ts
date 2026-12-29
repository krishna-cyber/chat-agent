import type KeyvRedis from '@keyv/redis';
import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { EmbeddingsService } from './embeddings.service.js';

// the size of the embedding model's vectors
const DIMENSIONS = '384';
const INDEX = 'semcache:idx';
const PREFIX = 'semcache:';
// cosine distance; rewordings start at about 0.08 and different questions at
// about 0.18
const MAX_DISTANCE = 0.12;
const TTL_SECONDS = 24 * 60 * 60;

// Answers to earlier questions, matched by meaning. Uses the cache module's
// Redis connection, which needs Redis Search (Redis 8) for this.
@Injectable()
export class SemanticCacheService {
  private readonly logger = new Logger(SemanticCacheService.name);

  constructor(
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly embeddings: EmbeddingsService,
  ) {}

  // the cached answer to a question with the same meaning, or null
  async lookup(question: string): Promise<string | null> {
    try {
      const redis = await this.redis();
      await this.createIndex(redis);
      const reply = (await redis.sendCommand([
        'FT.SEARCH',
        INDEX,
        '*=>[KNN 1 @embedding $vec AS distance]',
        'PARAMS',
        '2',
        'vec',
        await this.vectorBytes(question),
        'RETURN',
        '2',
        'distance',
        'answer',
        'DIALECT',
        '2',
      ])) as unknown as [number, string?, string[]?];

      const list = reply[2] ?? [];
      const fields: Record<string, string> = {};
      for (let i = 0; i < list.length; i += 2) fields[list[i]] = list[i + 1];
      return fields.answer && Number(fields.distance) <= MAX_DISTANCE
        ? fields.answer
        : null;
    } catch (error) {
      this.logger.warn(`Cache lookup failed: ${String(error)}`);
      return null;
    }
  }

  async store(question: string, answer: string): Promise<void> {
    try {
      const redis = await this.redis();
      await this.createIndex(redis);
      const key = PREFIX + createHash('sha256').update(question).digest('hex');
      await redis
        .multi()
        .addCommand([
          'HSET',
          key,
          'answer',
          answer,
          'embedding',
          await this.vectorBytes(question),
        ])
        .addCommand(['EXPIRE', key, String(TTL_SECONDS)])
        .exec();
    } catch (error) {
      this.logger.warn(`Cache store failed: ${String(error)}`);
    }
  }

  private redis() {
    return (
      this.cache.stores[0].store as KeyvRedis<string>
    ).getClient() as Promise<import('@keyv/redis').RedisClientType>;
  }

  private async vectorBytes(text: string) {
    return EmbeddingsService.toBytes(await this.embeddings.encodeOne(text));
  }

  private async createIndex(redis: Awaited<ReturnType<typeof this.redis>>) {
    try {
      await redis.sendCommand(
        `FT.CREATE ${INDEX} ON HASH PREFIX 1 ${PREFIX} SCHEMA embedding VECTOR HNSW 6 TYPE FLOAT32 DIM ${DIMENSIONS} DISTANCE_METRIC COSINE`.split(
          ' ',
        ),
      );
    } catch (error) {
      if (!String(error).includes('Index already exists')) throw error;
    }
  }
}
