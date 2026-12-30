import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../env.validation.js';
import { ASSISTANT_UNAVAILABLE_MESSAGE } from '../../types.js';
import { portfolioInstructions } from './portfolio-agent.js';
import { createWhatsAppAgent } from './whatsapp-agent.js';

const CREDENTIALS = [
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_APP_SECRET',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_VERIFY_TOKEN',
];

// only the config has the credentials: nothing is set in process.env
const load = (missing?: string) => {
  const values = new Map(CREDENTIALS.map((name) => [name, 'test-value']));
  if (missing) values.delete(missing);
  return createWhatsAppAgent({
    get: (name: string) => values.get(name),
  } as unknown as ConfigService<Env, true>);
};

describe('whatsappAgent', () => {
  it('has its own id', async () => {
    expect(load().id).toBe('whatsapp-agent');
  });

  it('answers as the portfolio assistant, in chat app plain text', async () => {
    const instructions = await load().getInstructions();

    expect(instructions).toContain(portfolioInstructions);
    expect(instructions).toContain('# WhatsApp replies');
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

    expect(Object.keys(channels?.adapters ?? {})).toEqual(['whatsapp']);
  });

  it('sends the customer a plain message instead of a raw error', async () => {
    const channels = load().getChannels();
    const config = channels?.channelConfig.adapters?.whatsapp as unknown as {
      formatError: (error: Error) => unknown;
    };

    expect(config.formatError(new Error('provider said no'))).toBe(
      ASSISTANT_UNAVAILABLE_MESSAGE,
    );
  });

  it.each(CREDENTIALS)('has no channel while %s is unset', (name) => {
    const channels = load(name).getChannels();

    expect(Object.keys(channels?.adapters ?? {})).toEqual([]);
  });
});
