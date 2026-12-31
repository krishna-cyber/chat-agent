import { NotFoundException } from '@nestjs/common';
import type { Mastra } from '@mastra/core/mastra';
import { MessengerService } from './messenger.service.js';

describe('MessengerService', () => {
  const handleWebhookEvent = vi.fn();
  let adapters: Record<string, object>;
  const getAgentById = vi.fn((_id: string) => ({
    getChannels: () => ({ adapters, handleWebhookEvent }),
  }));
  const service = new MessengerService({ getAgentById } as unknown as Mastra);
  const request = new Request('http://localhost/webhook');

  beforeEach(() => {
    adapters = { messenger: {} };
  });
  afterEach(() => vi.clearAllMocks());

  it("hands the webhook to the messenger agent's channel", async () => {
    const response = new Response('ok');
    handleWebhookEvent.mockResolvedValue(response);

    await expect(service.handleWebhook(request)).resolves.toBe(response);
    expect(getAgentById).toHaveBeenCalledWith('messenger-agent');
    expect(handleWebhookEvent).toHaveBeenCalledWith('messenger', request);
  });

  it('throws NotFoundException while the channel is not configured', async () => {
    adapters = {};

    await expect(service.handleWebhook(request)).rejects.toThrow(
      NotFoundException,
    );
    expect(handleWebhookEvent).not.toHaveBeenCalled();
  });

  it('passes on a failure of the channel', async () => {
    handleWebhookEvent.mockRejectedValue(new Error('adapter down'));

    await expect(service.handleWebhook(request)).rejects.toThrow(
      'adapter down',
    );
  });

  it('marks the conversation with the sender as read', async () => {
    const markAsRead = vi.fn();
    const encodeThreadId = vi.fn(() => 'messenger:123');
    adapters = { messenger: { encodeThreadId, markAsRead } };

    await service.markMessageRead('123');

    expect(encodeThreadId).toHaveBeenCalledWith({ recipientId: '123' });
    expect(markAsRead).toHaveBeenCalledWith('messenger:123', '');
  });

  it('cannot mark as read while the channel is not configured', async () => {
    adapters = {};

    await expect(service.markMessageRead('123')).rejects.toThrow(
      NotFoundException,
    );
  });
});
