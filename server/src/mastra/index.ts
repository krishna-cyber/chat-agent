import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { portfolioAgent } from './agents/portfolio-agent.js';
import { piiDetector } from './processors/pii-detector.js';
import { promptInjectionDetector } from './processors/prompt-injection-detector.js';
import { cacheClassifierCheck } from './classifiers/query-classifier.js';
import { storage } from './storage.js';

export const mastra = new Mastra({
  agents: { portfolioAgent },
  // shared instances; an agent runs them only if its inputProcessors lists them.
  // Keyed by id, or Mastra's auto-registration from the agent adds a second copy
  processors: {
    [piiDetector.id]: piiDetector,
    [promptInjectionDetector.id]: promptInjectionDetector,
  },
  workflows: { cacheClassifierCheck },
  storage,
  logger: new PinoLogger({ name: 'Mastra', level: 'info' }),
});
