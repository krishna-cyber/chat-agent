import { Module } from '@nestjs/common';
import { MastraConfigModule } from '../configuration/mastra.module.js';
import { MessengerController } from './messenger.controller.js';
import { MessengerService } from './messenger.service.js';
import { WhatsappController } from './whatsapp.controller.js';
import { WhatsappService } from './whatsapp.service.js';

// Webhooks for messaging channels, each handed to its own agent's channel
@Module({
  imports: [MastraConfigModule],
  controllers: [WhatsappController, MessengerController],
  providers: [WhatsappService, MessengerService],
})
export class SocialModule {}
