import { ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import {
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerRequest,
} from '@nestjs/throttler';
import type { Socket } from 'socket.io';
import { ASSISTANT_UNAVAILABLE_MESSAGE } from '../types.js';

// Rate limits socket.io messages per client IP with the throttlers of
// ThrottleConfigModule. Use with @UseGuards on a gateway, never as APP_GUARD.
// https://docs.nestjs.com/security/rate-limiting#websockets
@Injectable()
export class WsThrottlerGuard extends ThrottlerGuard {
  async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    const { context, limit, ttl, throttler, blockDuration, generateKey } =
      requestProps;

    const client = context.switchToWs().getClient<Socket>();
    const tracker = client.handshake.address;
    const key = generateKey(context, tracker, throttler.name!);
    const { totalHits, timeToExpire, isBlocked, timeToBlockExpire } =
      await this.storageService.increment(
        key,
        ttl,
        limit,
        blockDuration,
        throttler.name!,
      );

    if (isBlocked) {
      await this.throwThrottlingException(context, {
        limit,
        ttl,
        key,
        tracker,
        totalHits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire,
      });
    }

    return true;
  }

  // a ThrottlerException (HttpException) would reach the client as
  // "Internal server error"; a WsException keeps the message
  protected async throwThrottlingException(
    _context: ExecutionContext,
    _detail: ThrottlerLimitDetail,
  ): Promise<void> {
    throw new WsException(ASSISTANT_UNAVAILABLE_MESSAGE);
  }
}
