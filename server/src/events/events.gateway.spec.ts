import { Logger } from '@nestjs/common';
import { conversationOf, EventsGateway } from './events.gateway.js';

const CONVERSATION = '3f2b8c1a-9d4e-4f6a-8b2c-1e5d7a9c0b3f';

const socket = (
  auth: Record<string, unknown> = {
    visitorId: 'visitor-1',
    conversationId: CONVERSATION,
  },
) => ({
  id: 'socket-1',
  handshake: { auth },
  emit: vi.fn(),
  once: vi.fn(),
  off: vi.fn(),
});

async function* chunks(...parts: string[]) {
  yield* parts;
}

describe('conversationOf', () => {
  it('reads the ids from the handshake', () => {
    expect(conversationOf(socket() as any)).toEqual({
      visitorId: 'visitor-1',
      conversationId: CONVERSATION,
    });
  });

  it('falls back to the socket id for malformed ids', () => {
    const client = socket({ visitorId: 'a b', conversationId: '123' });
    expect(conversationOf(client as any)).toEqual({
      visitorId: 'socket-1',
      conversationId: 'socket-1',
    });
  });
});

describe('EventsGateway chat:message', () => {
  const stream = vi.fn();
  const mastra = { getAgent: vi.fn(() => ({ stream })) };
  const gateway = new EventsGateway(mastra as any);
  const events = (client: ReturnType<typeof socket>) =>
    client.emit.mock.calls.map(([event]) => event);

  beforeEach(() => {
    stream.mockReset();
  });

  it('streams the reply as start, chunks and end', async () => {
    stream.mockResolvedValue({ textStream: chunks('Hel', 'lo') });
    const client = socket();

    await gateway.handleChatMessage({ message: 'hi' }, client as any);

    expect(events(client)).toEqual([
      'chat:start',
      'chat:chunk',
      'chat:chunk',
      'chat:end',
    ]);
    expect(stream).toHaveBeenCalledWith('hi', {
      abortSignal: expect.any(AbortSignal),
      memory: { thread: CONVERSATION, resource: 'visitor-1' },
    });
  });

  it('rejects an invalid payload without calling the agent', async () => {
    const client = socket();

    await gateway.handleChatMessage({ message: '' }, client as any);

    expect(events(client)).toEqual(['chat:error']);
    expect(stream).not.toHaveBeenCalled();
  });

  it('sends chat:error when the stream reports a model failure', async () => {
    stream.mockResolvedValue({
      textStream: chunks(),
      error: new Error('429'),
    });
    const client = socket();

    await gateway.handleChatMessage({ message: 'hi' }, client as any);

    expect(events(client)).toEqual(['chat:start', 'chat:error']);
  });

  it('logs a failed reply as fields, with the error itself', async () => {
    const log = vi.spyOn(Logger.prototype, 'error');
    const error = new Error('429');
    stream.mockRejectedValue(error);
    const client = socket();

    await gateway.handleChatMessage({ message: 'hi' }, client as any);

    expect(log).toHaveBeenCalledWith(
      { err: error, replyId: expect.any(String), visitorId: 'visitor-1' },
      'Chat reply failed',
    );
    log.mockRestore();
  });

  it('aborts the agent run when the client disconnects', async () => {
    let signal: AbortSignal | undefined;
    const client = socket();
    stream.mockImplementation(async (_message, options) => {
      signal = options.abortSignal;
      client.once.mock.calls[0][1]();
      return { textStream: chunks() };
    });

    await gateway.handleChatMessage({ message: 'hi' }, client as any);

    expect(signal?.aborted).toBe(true);
    expect(client.off).toHaveBeenCalledWith('disconnect', expect.any(Function));
  });
});
