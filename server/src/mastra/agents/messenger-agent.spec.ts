import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../env.validation.js';
import { ASSISTANT_UNAVAILABLE_MESSAGE } from '../../types.js';
import { portfolioInstructions } from './portfolio-agent.js';
import { createMessengerAgent } from './messenger-agent.js';

const CREDENTIALS = [
  'FACEBOOK_APP_SECRET',
  'FACEBOOK_PAGE_ACCESS_TOKEN',
  'FACEBOOK_VERIFY_TOKEN',
];

// only the config has the credentials: nothing is set in process.env
const load = (missing?: string) => {
  const values = new Map(CREDENTIALS.map((name) => [name, 'test-value']));
  if (missing) values.delete(missing);
  return createMessengerAgent({
    get: (name: string) => values.get(name),
  } as unknown as ConfigService<Env, true>);
};

describe('messengerAgent', () => {
  it('has its own id', async () => {
    expect(load().id).toBe('messenger-agent');
  });

  it('answers as the portfolio assistant, in chat app plain text', async () => {
    const instructions = await load().getInstructions();

    expect(instructions).toContain(portfolioInstructions);
    expect(instructions).toContain('# Facebook Messenger replies');
    expect(instructions).toContain('Keep every reply under 1000 characters.');
  });

  it('redacts secrets, then screens for prompt injection', async () => {
    const agent = load();
    const processors = await agent.listConfiguredInputProcessors();

    expect(processors.map(({ id }) => id)).toEqual([
      'pii-detector',
      'prompt-injection-detector',
    ]);
  });

  it('allows more than the 256 output tokens Workers AI defaults to', async () => {
    const options = await load().getDefaultOptions();

    expect(options.modelSettings?.maxOutputTokens).toBe(2048);
  });

  it('receives messages through its own adapter only', async () => {
    const channels = load().getChannels();

    expect(Object.keys(channels?.adapters ?? {})).toEqual(['messenger']);
  });

  it('sends the customer a plain message instead of a raw error', async () => {
    const channels = load().getChannels();
    const config = channels?.channelConfig.adapters?.messenger as unknown as {
      formatError: (error: Error) => unknown;
    };

    expect(config.formatError(new Error('provider said no'))).toBe(
      ASSISTANT_UNAVAILABLE_MESSAGE,
    );
  });

  // the default posts every tool call into the chat
  it('does not show its tool calls to the customer', async () => {
    const channels = load().getChannels();

    expect(channels?.channelConfig.adapters?.messenger).toMatchObject({
      toolDisplay: 'hidden',
    });
  });

  it.each(CREDENTIALS)('has no channel while %s is unset', (name) => {
    const channels = load(name).getChannels();

    expect(Object.keys(channels?.adapters ?? {})).toEqual([]);
  });

  it('replies in text, with no tool to call', async () => {
    expect(await load().getInstructions()).not.toContain('messengerReplyTool');
    expect(Object.keys(await load().listTools())).toEqual([]);
  });
});
