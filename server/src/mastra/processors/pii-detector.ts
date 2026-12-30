import { PIIDetector } from '@mastra/core/processors';

// Secrets and financial identifiers only. Names, emails, phones and links are
// how visitors ask to be contacted or describe a project, so they stay
export const PII_TYPES = [
  'credit-card',
  'iban',
  'ssn',
  'crypto-wallet',
  'api-key',
  'password',
];

export const PII_INSTRUCTIONS =
  'Redact secret values only, keeping the rest of the message unchanged. ssn includes citizenship and passport numbers, iban any bank account number, password PINs and one-time codes. Never redact names, emails, phone numbers or links.';

// one extra LLM call per visitor message. Input only: the agent holds no
// secrets or visitor data of its own to leak in a reply
export const piiDetector = new PIIDetector({
  model: 'openrouter/openai/gpt-oss-safeguard-20b',
  detectionTypes: PII_TYPES,
  instructions: PII_INSTRUCTIONS,
  strategy: 'redact',
  // for when the model reports positions but no redacted_content
  redactionMethod: 'placeholder',
  threshold: 0.6,
  lastMessageOnly: true,
  // a failed check lets the message through, so the visitor still gets an
  // answer
  errorStrategy: 'warn',
  providerOptions: {
    // without max_tokens OpenRouter reserves credit for 65536 output tokens,
    // and refuses the call when the balance is below that
    openrouter: { reasoning: { effort: 'low' }, max_tokens: 4096 },
  },
});
