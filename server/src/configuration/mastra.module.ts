import { MastraModule } from '@mastra/nestjs';
import { Module } from '@nestjs/common';
import { mastra } from '../mastra/index.js';

@Module({
  imports: [
    MastraModule.register({
      mastra,
      // full path: excluded from the global prefix in main.ts, because Mastra
      // matches this against the raw request path
      prefix: 'v1/api/mastra',
    }),
  ],
  // exposes the MASTRA token so the gateway can call the agent directly
  exports: [MastraModule],
})
export class MastraConfigModule {}
