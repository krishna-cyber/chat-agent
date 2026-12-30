import { NotFoundException } from '@nestjs/common';
import type { Mastra } from '@mastra/core/mastra';
import { WhatsappService } from './whatsapp.service.js';

describe('WhatsappService', () => {
  const handleWebhookEvent = vi.fn();
  let adapters: Record<string, object>;
  const getAgentById = vi.fn((_id: string) => ({
    getChannels: () => ({ adapters, handleWebhookEvent }),
  }));
  const service = new WhatsappService({ getAgentById } as unknown as Mastra);
  const request = new Request('http://localhost/webhook');

  beforeEach(() => {
    adapters = { whatsapp: {} };
  });
  afterEach(() => vi.clearAllMocks());

  it("hands the webhook to the whatsapp agent's channel", async () => {
    const response = new Response('ok');
    handleWebhookEvent.mockResolvedValue(response);

    await expect(service.handleWebhook(request)).resolves.toBe(response);
    expect(getAgentById).toHaveBeenCalledWith('whatsapp-agent');
    expect(handleWebhookEvent).toHaveBeenCalledWith('whatsapp', request);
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
});
