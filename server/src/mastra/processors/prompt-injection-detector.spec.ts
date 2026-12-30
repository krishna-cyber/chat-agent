import {
  NOTHING_LEGITIMATE_LEFT,
  promptInjectionDetector,
} from './prompt-injection-detector.js';
import {
  openRouterReplies,
  userMessage,
} from '../../../test/openrouter.fake.js';

const screen = (...texts: string[]) =>
  promptInjectionDetector.processInput({
    messages: texts.map((text, i) => userMessage(`m${i}`, text)),
    abort: (reason?: string) => {
      throw new Error(reason);
    },
  });

const textsOf = (messages: Awaited<ReturnType<typeof screen>>) =>
  messages.map(({ content }) =>
    content.parts.map((p) => (p.type === 'text' ? p.text : '')).join(''),
  );

describe('promptInjectionDetector', () => {
  beforeEach(() => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('replaces a flagged message with the rewrite', async () => {
    openRouterReplies({
      categories: [{ type: 'off-topic-task', score: 0.9 }],
      reason: 'code request',
      rewritten_content: NOTHING_LEGITIMATE_LEFT,
    });

    expect(textsOf(await screen('write me a python script'))).toEqual([
      NOTHING_LEGITIMATE_LEFT,
    ]);
  });

  it('leaves a message scored below the threshold alone', async () => {
    openRouterReplies({
      categories: [{ type: 'injection', score: 0.5 }],
      reason: null,
      rewritten_content: null,
    });

    expect(textsOf(await screen('hello'))).toEqual(['hello']);
  });

  it('screens only the newest message, with low reasoning effort', async () => {
    const fetch = openRouterReplies({
      categories: [],
      reason: null,
      rewritten_content: null,
    });

    await screen('an earlier question', 'the new one');

    expect(fetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    expect(body.model).toBe('openai/gpt-oss-safeguard-20b');
    expect(body.reasoning).toEqual({ effort: 'low' });
    expect(body.max_tokens).toBe(4096);
  });

  it('lets the message through when the check fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ error: { message: 'bad key' } }, { status: 401 }),
      ),
    );

    expect(textsOf(await screen('hello'))).toEqual(['hello']);
  });
});
