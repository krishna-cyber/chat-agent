import { agentModels, portfolioAgent } from './portfolio-agent.js';

describe('portfolioAgent', () => {
  it('tries Cloudflare first and OpenAI as the fallback', () => {
    expect(agentModels.map(({ model }) => model)).toEqual([
      'cloudflare-workers-ai/@cf/openai/gpt-oss-120b',
      'openai/gpt-6-luna',
    ]);
  });

  it('keeps conversation memory', async () => {
    await expect(portfolioAgent.getMemory()).resolves.toBeDefined();
  });
});
