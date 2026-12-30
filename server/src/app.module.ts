import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { CacheConfigModule } from './configuration/cache.module.js';
import { loggerOptions } from './configuration/logger.options.js';
import { MastraConfigModule } from './configuration/mastra.module.js';
import { StaticServeConfigModule } from './configuration/static-serve.module.js';
import { ThrottleConfigModule } from './configuration/throttle.module.js';
import { SemanticCacheModule } from './semantic-cache/semantic-cache.module.js';
import { validationSchema } from './env.validation.js';
import { SocialModule } from './social/social.module.js';
import { EventsModule } from './events/events.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: loggerOptions,
    }),
    CacheConfigModule,
    StaticServeConfigModule,
    ThrottleConfigModule,
    SemanticCacheModule,
    // before any module that imports MastraConfigModule, or Mastra's catch-all
    // route is registered first and takes the webhooks
    SocialModule,
    // these must stay last: Mastra registers a catch-all @All('*') controller,
    // so it would shadow the routes of any module listed after it
    EventsModule,
    MastraConfigModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
