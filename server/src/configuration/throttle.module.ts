import { ExecutionContext, Global, Injectable, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Request } from 'express';

// HTTP only: WebSocket messages have no request/response (see
// WsThrottlerGuard), and @mastra/nestjs rate limits its own routes.
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const { path } = context.switchToHttp().getRequest<Request>();
    if (path === '/v1/api/mastra' || path.startsWith('/v1/api/mastra/')) {
      return true;
    }
    return super.shouldSkip(context);
  }
}

@Global()
@Module({
  imports: [
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 3 },
      { name: 'medium', ttl: 10000, limit: 20 },
      { name: 'long', ttl: 60000, limit: 100 },
    ]),
  ],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class ThrottleConfigModule {}
