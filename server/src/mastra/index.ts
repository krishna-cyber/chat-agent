import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { portfolioAgent } from './agents/portfolio-agent.js';
import { cacheClassifierCheck } from './classifiers/query-classifier.js';
import { storage } from './storage.js';

export const mastra = new Mastra({
  agents: { portfolioAgent },
  workflows: { cacheClassifierCheck },
  storage,
  logger: new PinoLogger({ name: 'Mastra', level: 'info' }),
});
