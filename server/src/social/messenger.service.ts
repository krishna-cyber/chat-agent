import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Mastra } from '@mastra/core/mastra';
import { MASTRA } from '@mastra/nestjs';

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
}
