import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';

@Controller('health')
export class HealthController {
  constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}

  @Get()
  async check() {
    const value = await this.cache
      .set('health', 'up', 5000)
      .then(() => this.cache.get('health'))
      .catch(() => undefined);
    if (value !== 'up') {
      throw new ServiceUnavailableException('Redis is not reachable');
    }
    return { status: 'ok', redis: 'up' };
  }
}
