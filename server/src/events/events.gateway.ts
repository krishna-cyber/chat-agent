import type { Mastra } from '@mastra/core/mastra';
import { MASTRA } from '@mastra/nestjs';
import { Inject, Logger, UseGuards } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { randomUUID } from 'node:crypto';
import type { Socket } from 'socket.io';
import { WsThrottlerGuard } from '../configuration/ws-throttler.guard.js';
import { ASSISTANT_UNAVAILABLE_MESSAGE } from '../types.js';
import {
  type ClientMessageDto,
  clientMessageDto,
} from './dto/client-message.dto.js';

// conversationId is a random UUID; Mastra does not check thread ownership,
// so an unguessable id is what keeps one visitor out of another's thread
const CONVERSATION_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// the ids the frontend sends in the socket handshake (`auth`); missing or
// malformed ones fall back to the socket id
export const conversationOf = (client: Socket) => {
  const auth = (client.handshake?.auth ?? {}) as Record<string, unknown>;
  const valid = (value: unknown, pattern: RegExp) =>
    typeof value === 'string' && pattern.test(value) ? value : client.id;
  return {
    visitorId: valid(auth.visitorId, /^[A-Za-z0-9_-]{1,100}$/),
    conversationId: valid(auth.conversationId, CONVERSATION_ID),
  };
};

@UseGuards(WsThrottlerGuard)
@WebSocketGateway({ transports: ['websocket'], cors: { origin: '*' } })
export class EventsGateway {
  private readonly logger = new Logger(EventsGateway.name);

  constructor(@Inject(MASTRA) private readonly mastra: Mastra) {}

  @SubscribeMessage('chat:message')
  async handleChatMessage(
    @MessageBody() data: ClientMessageDto,
    @ConnectedSocket() client: Socket,
  ) {
    const id = randomUUID();
    const parsed = clientMessageDto.safeParse(data);
    if (!parsed.success) {
      client.emit('chat:error', {
        id,
        message: parsed.error.issues[0].message,
      });
      return;
    }

    client.emit('chat:start', { id, createdAt: Date.now() });

    // stop the LLM run (and its token spend) if the tab closes mid-reply
    const abortController = new AbortController();
    const onDisconnect = () => abortController.abort();
    client.once('disconnect', onDisconnect);

    const { visitorId, conversationId } = conversationOf(client);
    try {
      const stream = await this.mastra
        .getAgent('portfolioAgent')
        .stream(parsed.data.message, {
          abortSignal: abortController.signal,
          memory: { thread: conversationId, resource: visitorId },
        });
      for await (const chunk of stream.textStream) {
        client.emit('chat:chunk', { id, chunk });
      }
      // model failures arrive as an error chunk that textStream drops
      if (stream.error) throw stream.error;
      client.emit('chat:end', { id });
    } catch (error) {
      // no conversationId: knowing it is enough to join the conversation
      this.logger.error(
        { err: error, replyId: id, visitorId },
        'Chat reply failed',
      );
      client.emit('chat:error', { id, message: ASSISTANT_UNAVAILABLE_MESSAGE });
    } finally {
      client.off('disconnect', onDisconnect);
    }
  }
}
