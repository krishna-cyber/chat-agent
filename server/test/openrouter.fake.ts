import { vi } from 'vitest';

// only OpenRouter's HTTP endpoint is faked
export const openRouterReplies = (verdict: unknown) => {
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const { stream } = JSON.parse(String(init?.body));
    const base = { id: 'gen-1', model: 'gpt-oss-safeguard-20b', created: 0 };
    const usage = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 };
    const message = { role: 'assistant', content: JSON.stringify(verdict) };
    if (!stream) {
      return Response.json({
        ...base,
        choices: [{ index: 0, message, finish_reason: 'stop' }],
        usage,
      });
    }
    const events = [
      { ...base, choices: [{ index: 0, delta: message }] },
      {
        ...base,
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        usage,
      },
    ];
    return new Response(
      events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') +
        'data: [DONE]\n\n',
      { headers: { 'content-type': 'text/event-stream' } },
    );
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

export const userMessage = (id: string, text: string) => ({
  id,
  role: 'user' as const,
  createdAt: new Date(),
  content: { format: 2 as const, parts: [{ type: 'text' as const, text }] },
});
