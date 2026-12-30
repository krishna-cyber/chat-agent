import { MastraModule } from '@mastra/nestjs';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../env.validation.js';
import { createMastra } from '../mastra/index.js';

@Module({
  imports: [
    MastraModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        mastra: createMastra(config),
        // full path: excluded from the global prefix in main.ts, because Mastra
        // matches this against the raw request path
        prefix: 'v1/api/mastra',
      }),
    }),
  ],
  // exposes the MASTRA token so the gateway can call the agent directly
  exports: [MastraModule],
})
export class MastraConfigModule {}
