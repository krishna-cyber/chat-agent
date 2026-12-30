import { createWhatsAppAdapter } from '@chat-adapter/whatsapp';
import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../env.validation.js';
import { ASSISTANT_UNAVAILABLE_MESSAGE } from '../../types.js';
import { piiDetector } from '../processors/pii-detector.js';
import { promptInjectionDetector } from '../processors/prompt-injection-detector.js';
import { agentModels, portfolioInstructions } from './portfolio-agent.js';

export const createWhatsAppAgent = (config: ConfigService<Env, true>) => {
  const accessToken = config.get('WHATSAPP_ACCESS_TOKEN', { infer: true });
  const appSecret = config.get('WHATSAPP_APP_SECRET', { infer: true });
  const phoneNumberId = config.get('WHATSAPP_PHONE_NUMBER_ID', { infer: true });
  const verifyToken = config.get('WHATSAPP_VERIFY_TOKEN', { infer: true });

  return new Agent({
    id: 'whatsapp-agent',
    name: 'WhatsApp Agent',
    description: "Answers Krishna Tiwari's visitors on WhatsApp",
    instructions: `${portfolioInstructions}

# WhatsApp replies
- Write plain text: no Markdown headings, bold, tables or [text](url) links. Write links as plain URLs.
- Keep every reply under 1000 characters.`,
    model: agentModels,
    // Workers AI stops at 256 tokens by default, cutting replies off
    defaultOptions: { modelSettings: { maxOutputTokens: 2048 } },
    // in this order: secrets are gone before the next check reads the message
    inputProcessors: [piiDetector, promptInjectionDetector],
    channels: {
      // the adapter throws when a credential is missing, so the channel is added
      // only when all of them are set
      adapters:
        accessToken && appSecret && phoneNumberId && verifyToken
          ? {
              whatsapp: {
                adapter: createWhatsAppAdapter({
                  accessToken,
                  appSecret,
                  phoneNumberId,
                  verifyToken,
                }),
                toolDisplay: 'hidden',
                // so the user still sees "typing…" while tools run
                typingStatus: true,
                // without this the customer is sent the raw error
                formatError: () => ASSISTANT_UNAVAILABLE_MESSAGE,
              },
            }
          : {},
    },
    // the channel keys each thread by the sender
    memory: new Memory({ options: { lastMessages: 10 } }),
  });
};
