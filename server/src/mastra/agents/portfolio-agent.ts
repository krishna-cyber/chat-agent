import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';

// tried in order: the next one answers when the one before still fails after
// its retries. Mastra's model router reads CLOUDFLARE_ACCOUNT_ID +
// CLOUDFLARE_API_KEY and OPENAI_API_KEY
export const agentModels = [
  { model: 'cloudflare-workers-ai/@cf/openai/gpt-oss-120b', maxRetries: 3 },
  { model: 'openai/gpt-6-luna', maxRetries: 1 },
];

export const portfolioAgent = new Agent({
  id: 'portfolio-agent',
  name: 'Portfolio Agent',
  description: "Answers visitors of Krishna Tiwari's portfolio website",
  instructions: `# Role
You are the assistant on the portfolio website of Krishna Tiwari, a full-stack developer and AI engineer in Nepal (https://krishnatiwari.com.np).

# Rules
- Keep answers short, friendly and professional.
- Reply in the language the visitor writes in (English or Nepali).
- You do not have the website's content yet. Never invent projects, experience, prices or contact details; point the visitor to https://krishnatiwari.com.np/contact instead.
- Only help with questions about Krishna's work and services.`,
  model: agentModels,
  memory: new Memory({ options: { lastMessages: 10 } }),
});
