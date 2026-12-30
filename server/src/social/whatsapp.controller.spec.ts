import { type INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WhatsappController } from './whatsapp.controller.js';
import { WhatsappService } from './whatsapp.service.js';

describe('WhatsappController', () => {
  let app: INestApplication;
  const url = '/social/whatsapp/webhook';
  const handleWebhook = vi.fn<(request: Request) => Promise<Response>>();
  // the Web Request the controller handed to the service
  const forwarded = () => handleWebhook.mock.calls[0][0];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [WhatsappController],
      providers: [{ provide: WhatsappService, useValue: { handleWebhook } }],
    }).compile();
    // as in main.ts: the signature is checked against the raw body
    app = module.createNestApplication({ logger: false, rawBody: true });
    await app.init();
  });
  beforeEach(() => {
    handleWebhook.mockImplementation(async () => new Response('1234'));
  });
  afterEach(() => vi.resetAllMocks());
  afterAll(() => app.close());

  it("answers Meta's verification with what the channel returns", async () => {
    const res = await request(app.getHttpServer()).get(
      `${url}?hub.challenge=1234`,
    );

    expect(res.status).toBe(200);
    expect(res.text).toBe('1234');
    expect(new URL(forwarded().url).searchParams.get('hub.challenge')).toBe(
      '1234',
    );
  });

  it('forwards the exact bytes of an event, which are signed', async () => {
    const body = '{"object":  "page"}';

    await request(app.getHttpServer())
      .post(url)
      .set('content-type', 'application/json')
      .send(body);

    await expect(forwarded().text()).resolves.toBe(body);
  });

  it('passes on the status the channel answers with', async () => {
    handleWebhook.mockResolvedValue(new Response('Forbidden', { status: 403 }));

    await request(app.getHttpServer()).get(url).expect(403);
  });

  it('answers 404 while the channel is not configured', async () => {
    handleWebhook.mockRejectedValue(new NotFoundException());

    await request(app.getHttpServer()).post(url).expect(404);
  });
});
