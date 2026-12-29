import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { portfolioAgent } from './agents/portfolio-agent.js';
import { storage } from './storage.js';

export const mastra = new Mastra({
  agents: { portfolioAgent },
  storage,
  logger: new PinoLogger({ name: 'Mastra', level: 'info' }),
});
