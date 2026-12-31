import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Mastra } from '@mastra/core/mastra';
import { MASTRA } from '@mastra/nestjs';
import type { MessengerAdapter } from '@chat-adapter/messenger';

@Injectable()
export class MessengerService {
  constructor(@Inject(MASTRA) private readonly mastra: Mastra) {}

  // Mastra's own channel route accepts POST only and sits under its API prefix,
  // so requests are handed to the channel here. The Chat SDK adapter answers
  // Meta's verification, checks the signature and runs the agent in the
  // background
  async handleWebhook(request: Request): Promise<Response> {
    const channels = this.mastra.getAgentById('messenger-agent').getChannels();
    if (!channels?.adapters.messenger) {
      throw new NotFoundException('Channel is not configured');
    }
    return channels.handleWebhookEvent('messenger', request);
  }


  async markMessageRead(senderId: string): Promise<void> {
    const channels = this.mastra.getAgentById('messenger-agent').getChannels();
    if (!channels?.adapters.messenger) {
      throw new NotFoundException('Channel is not configured');
    }
    const { messenger } = channels.adapters as { messenger: MessengerAdapter };
    const threadId = messenger.encodeThreadId({ recipientId: senderId });
    // Messenger marks the whole conversation as seen, so no message id is needed
    await messenger.markAsRead(threadId, '');
  }
}
