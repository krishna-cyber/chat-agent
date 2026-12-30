import {
  openRouterReplies,
  userMessage,
} from '../../../test/openrouter.fake.js';
import { piiDetector } from './pii-detector.js';

const CARD = '4111 1111 1111 1111';

const redact = async (text: string) => {
  const messages = await piiDetector.processInput({
    messages: [userMessage('m1', text)],
    abort: (reason?: string) => {
      throw new Error(reason);
    },
  });
  return messages.map(({ content }) =>
    content.parts.map((p) => (p.type === 'text' ? p.text : '')).join(''),
  );
};

describe('piiDetector', () => {
  beforeEach(() => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('replaces the message with the redacted text', async () => {
    openRouterReplies({
      categories: [{ type: 'credit-card', score: 0.95 }],
      detections: null,
      redacted_content: 'my card is [CREDIT-CARD]',
    });

    expect(await redact(`my card is ${CARD}`)).toEqual([
      'my card is [CREDIT-CARD]',
    ]);
  });

  it('asks only for secrets, so contact details reach the agent', async () => {
    const fetch = openRouterReplies({
      categories: [],
      detections: [],
      redacted_content: null,
    });

    const text = 'I am Sita, sita@example.com, 9800000000';
    expect(await redact(text)).toEqual([text]);

    const body = String(fetch.mock.calls[0][1]?.body);
    const { response_format } = JSON.parse(body);
    expect(
      response_format.json_schema.schema.properties.categories,
    ).toBeDefined();
    expect(body).toContain('"credit-card"');
    expect(body).not.toContain('"email"');
    expect(body).not.toContain('"phone"');
    expect(JSON.parse(body).reasoning).toEqual({ effort: 'low' });
  });
});
