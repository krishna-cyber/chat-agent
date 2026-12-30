// first: the modules below read process.env as they load
import '../load-env.js';
import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import {
  MastraStorageExporter,
  Observability,
  SensitiveDataFilter,
} from '@mastra/observability';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../env.validation.js';
import { createMessengerAgent } from './agents/messenger-agent.js';
import { portfolioAgent } from './agents/portfolio-agent.js';
import { createWhatsAppAgent } from './agents/whatsapp-agent.js';
import { cacheClassifierCheck } from './classifiers/query-classifier.js';
import { piiDetector } from './processors/pii-detector.js';
import { promptInjectionDetector } from './processors/prompt-injection-detector.js';
import {
  followsRules,
  linksToContact,
  noCodeBlock,
  noInventedPrice,
  noPromptLeak,
  repliesInNepali,
} from './scorers/portfolio-scorers.js';
import { observabilityEnabled, storage } from './storage.js';

// built by Nest, so the channel credentials come from ConfigService
export const createMastra = (config: ConfigService<Env, true>) =>
  new Mastra({
    agents: {
      portfolioAgent,
      whatsappAgent: createWhatsAppAgent(config),
      messengerAgent: createMessengerAgent(config),
    },
    // shared instances; an agent runs them only if its inputProcessors lists them.
    // Keyed by id, or Mastra's auto-registration from the agent adds a second copy
    processors: {
      [piiDetector.id]: piiDetector,
      [promptInjectionDetector.id]: promptInjectionDetector,
    },
    workflows: { cacheClassifierCheck },
    // registered so their scores can be saved, and Studio can run them
    scorers: {
      followsRules,
      linksToContact,
      noCodeBlock,
      noInventedPrice,
      noPromptLeak,
      repliesInNepali,
    },
    storage,
    observability: observabilityEnabled
      ? new Observability({
          configs: {
            default: {
              serviceName: 'chat-agent',
              exporters: [new MastraStorageExporter()],
              // redacts by field name (apiKey, token), not secrets typed into
              // a message
              spanOutputProcessors: [new SensitiveDataFilter()],
            },
          },
        })
      : undefined,
    logger: new PinoLogger({ name: 'Mastra', level: 'info' }),
  });
