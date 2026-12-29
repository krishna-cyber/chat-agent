import { createKeyv } from '@keyv/redis';
import { CacheModule } from '@nestjs/cache-manager';
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../env.validation.js';

@Global()
@Module({
  imports: [
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        stores: [
          createKeyv(config.get('REDIS_URI', { infer: true }), {
            // give up connecting after 5s instead of retrying forever
            connectionTimeout: 5000,
            throwOnConnectError: true,
            // fail cache calls instead of hanging requests if Redis drops later
            throwOnErrors: true,
          }),
        ],
      }),
    }),
  ],
})
export class CacheConfigModule {}
