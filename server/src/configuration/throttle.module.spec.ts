import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppThrottlerGuard } from './throttle.module.js';

const context = (type: string, path = '/') =>
  ({
    getType: () => type,
    getHandler: () => () => {},
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ path }) }),
  }) as unknown as ExecutionContext;

class TestGuard extends AppThrottlerGuard {
  skips(ctx: ExecutionContext) {
    return this.shouldSkip(ctx);
  }
}

const guard = () => new TestGuard([], {} as any, new Reflector());

describe('AppThrottlerGuard', () => {
  it('throttles an ordinary HTTP route', async () => {
    await expect(guard().skips(context('http', '/v1/api/health'))).resolves.toBe(
      false,
    );
  });

  it.each(['/v1/api/mastra', '/v1/api/mastra/agents'])(
    'skips %s, which Mastra limits itself',
    async (path) => {
      await expect(guard().skips(context('http', path))).resolves.toBe(true);
    },
  );

  it('skips WebSocket messages (WsThrottlerGuard handles those)', async () => {
    await expect(guard().skips(context('ws'))).resolves.toBe(true);
  });
});
