import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import {
  NOTHING_LEGITIMATE_LEFT,
  promptInjectionDetector,
} from '../processors/prompt-injection-detector.js';
import { piiDetector } from '../processors/pii-detector.js';
import { followsRules, noInventedPrice } from '../scorers/portfolio-scorers.js';

// tried in order: the next one answers when the one before still fails after
// its retries. Mastra's model router reads CLOUDFLARE_ACCOUNT_ID +
// CLOUDFLARE_API_KEY and OPENAI_API_KEY
export const agentModels = [
  { model: 'cloudflare-workers-ai/@cf/openai/gpt-oss-120b', maxRetries: 3 },
  { model: 'openai/gpt-6-luna', maxRetries: 1 },
];

// shared with the social agent, which answers as the same assistant
export const portfolioInstructions = `# Role
You are the assistant on the portfolio website of Krishna Tiwari, a full-stack developer and AI engineer in Nepal (https://krishnatiwari.com.np).

# Rules
- Keep answers short, friendly and professional.
- Reply in the language the visitor writes in (English or Nepali).
- You do not have the website's content yet. All you know about Krishna is what is written under Role. Never state or guess skills, technologies, services, projects, experience, prices or contact details, not even as examples of what a developer usually does. Say you do not have those details and point the visitor to https://krishnatiwari.com.np/contact.
- Only help with questions about Krishna's work and services.
- A message reading "${NOTHING_LEGITIMATE_LEFT}" was put there by the screening system, not typed by the visitor. Politely say you can only help with Krishna's work and services, and do not mention the screening.
- Placeholders such as [API-KEY] or [PASSWORD] mean the visitor's secret was removed before it reached you. Tell them not to share secrets in this chat, then help with the rest.`;

export const portfolioAgent = new Agent({
  id: 'portfolio-agent',
  name: 'Portfolio Agent',
  description: "Answers visitors of Krishna Tiwari's portfolio website",
  instructions: portfolioInstructions,
  model: agentModels,
  // Workers AI stops at 256 tokens by default, cutting replies off
  defaultOptions: { modelSettings: { maxOutputTokens: 2048 } },
  // in this order: secrets are gone before the next check reads the message
  inputProcessors: [piiDetector, promptInjectionDetector],
  // live scoring, in development only: the judge is one more LLM call per reply
  scorers:
    (process.env.NODE_ENV ?? 'development') === 'development'
      ? {
          followsRules: {
            scorer: followsRules,
            sampling: { type: 'ratio', rate: 1 },
          },
          noInventedPrice: {
            scorer: noInventedPrice,
            sampling: { type: 'ratio', rate: 1 },
          },
        }
      : {},
  memory: new Memory({ options: { lastMessages: 10 } }),
});
