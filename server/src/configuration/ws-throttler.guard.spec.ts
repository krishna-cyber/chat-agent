import { type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WsException } from '@nestjs/websockets';
import { ThrottlerStorageService } from '@nestjs/throttler';
import { WsThrottlerGuard } from './ws-throttler.guard.js';

const context = (address: string) =>
  ({
    getHandler: () => function onMessage() {},
    getClass: () => class Gateway {},
    switchToWs: () => ({ getClient: () => ({ handshake: { address } }) }),
  }) as unknown as ExecutionContext;

describe('WsThrottlerGuard', () => {
  let storage: ThrottlerStorageService;
  let guard: WsThrottlerGuard;

  const send = (address: string) =>
    guard.handleRequest({
      context: context(address),
      limit: 2,
      ttl: 60_000,
      blockDuration: 60_000,
      throttler: { name: 'short', limit: 2, ttl: 60_000 },
      getTracker: async () => '',
      generateKey: (_ctx, tracker, name) => `${name}:${tracker}`,
    });

  beforeEach(() => {
    storage = new ThrottlerStorageService();
    guard = new WsThrottlerGuard([], storage, new Reflector());
  });

  afterEach(() => storage.onApplicationShutdown());

  it('allows messages up to the limit', async () => {
    await expect(send('1.1.1.1')).resolves.toBe(true);
    await expect(send('1.1.1.1')).resolves.toBe(true);
  });

  it('throws a WsException over the limit', async () => {
    await send('1.1.1.1');
    await send('1.1.1.1');
    await expect(send('1.1.1.1')).rejects.toThrow(WsException);
  });

  it('counts each client address separately', async () => {
    await send('1.1.1.1');
    await send('1.1.1.1');
    await expect(send('2.2.2.2')).resolves.toBe(true);
  });
});
