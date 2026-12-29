import { Module } from '@nestjs/common';
import { EmbeddingsService } from './embeddings.service.js';
import { SemanticCacheService } from './semantic-cache.service.js';

// CACHE_MANAGER comes from the global CacheConfigModule
@Module({
  providers: [EmbeddingsService, SemanticCacheService],
  exports: [EmbeddingsService, SemanticCacheService],
})
export class SemanticCacheModule {}
