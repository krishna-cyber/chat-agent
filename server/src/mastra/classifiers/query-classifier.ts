import { typeSafeAi } from '@ai-sdk/typesafe-ai';
import { Classifier } from '@mastra/core/classifier';
import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';

// Decides whether a support-agent reply can be stored in the answer cache
// and served to other users. A wrong "general" serves a wrong or stale
// answer to everyone, while a wrong "contextual" only misses a cache hit,
// so anything short of a confident "general" is treated as not cacheable.
export const queryClassifier = new Classifier({
  id: 'user-query-classifier',
  // reads TYPESAFE_AI_API_KEY when decide() runs, not at import
  model: typeSafeAi.decisionModel('jev-latest'),
  questions: {
    queryType: {
      type: 'choice',
      instructions:
        'Classify the latest message from a customer of Reliable Nepal Life Insurance. "message" is that message; "conversation" holds up to 3 earlier turns, oldest first, and may be empty. Use the conversation only to see whether the message leans on it: a message that needs an earlier turn to make sense is contextual even when the conversation resolves it, because a cached answer is reused for the message alone. If the message fits more than one type, pick dynamic first, then contextual, then general.',
      criteria: {
        general:
          'The message is complete on its own and its answer is the same for every customer at any time.',
        contextual:
          "The message is incomplete without something it does not contain: it points to an earlier message (it, that, the second one, what about ..., yes, ok), or its answer depends on the customer's own details (their age, family, policy number or claim).",
        dynamic:
          'The answer can change over time, so an answer given today may be wrong later. This includes anything tied to the current date or time (today, now, tomorrow, this Saturday, is the office open), current or latest figures (bonus rates, interest rates, NAV, share price, this year’s rates), ongoing offers, campaigns, discounts or deadlines, recent news, notices or announcements, and live availability (branch open, system down, agent available).',
      },
    },
    generalProbability: {
      type: 'boolean',
      instructions:
        'If the message is general, is the probability of it being general at least 0.9?',
    },
  },
});

export type QueryClassifier = typeof queryClassifier;

// This code is added for the purpose of testing the query classifier in isolation, with mastra stuido

// One earlier exchange, so the classifier can tell a follow-up ("what about
// the second one?") from a question that stands on its own.
const turnSchema = z.object({
  user: z.string(),
  assistant: z.string(),
});

const classifierInputSchema = z.object({
  // the last few turns are enough to resolve "it" / "that"; more only adds tokens
  conversation: z.array(turnSchema).max(3).default([]),
  message: z.string().min(1),
});

const classifierOutputSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
});

const classifyQuery = createStep({
  id: 'classify-query',
  inputSchema: classifierInputSchema,
  outputSchema: classifierOutputSchema,
  execute: async ({ inputData, abortSignal }) => {
    const { answers } = await queryClassifier.decide({
      state: inputData,
      abortSignal,
    });
    return { answers };
  },
});

// Runs the classifier on its own, so its verdicts can be checked in Mastra
// Studio without going through the chat gateway.
export const cacheClassifierCheck = createWorkflow({
  id: 'cache-classifier-check',
  inputSchema: classifierInputSchema,
  outputSchema: classifierOutputSchema,
})
  .then(classifyQuery)
  .commit();
