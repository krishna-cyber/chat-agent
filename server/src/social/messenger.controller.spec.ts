import { type INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MessengerController } from './messenger.controller.js';
import { MessengerService } from './messenger.service.js';

describe('MessengerController', () => {
  let app: INestApplication;
  const url = '/social/messenger/webhook';
  const handleWebhook = vi.fn<(request: Request) => Promise<Response>>();
  const markMessageRead = vi.fn<(senderId: string) => Promise<void>>();
  const event = (messaging: object) => ({
    object: 'page',
    entry: [{ messaging: [{ sender: { id: '123' }, ...messaging }] }],
  });
  // the Web Request the controller handed to the service
  const forwarded = () => handleWebhook.mock.calls[0][0];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MessengerController],
      providers: [
        {
          provide: MessengerService,
          useValue: { handleWebhook, markMessageRead },
        },
      ],
    }).compile();
    // as in main.ts: the signature is checked against the raw body
    app = module.createNestApplication({ logger: false, rawBody: true });
    await app.init();
  });
  beforeEach(() => {
    handleWebhook.mockImplementation(async () => new Response('1234'));
    markMessageRead.mockResolvedValue();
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

  it('marks an accepted message as read', async () => {
    await request(app.getHttpServer())
      .post(url)
      .send(event({ message: { text: 'hi' } }));

    expect(markMessageRead).toHaveBeenCalledWith('123');
  });

  it('marks nothing as read on verification', async () => {
    await request(app.getHttpServer()).get(url).expect(200);

    expect(markMessageRead).not.toHaveBeenCalled();
  });

  it('marks nothing as read when the channel rejects the event', async () => {
    handleWebhook.mockResolvedValue(new Response('Forbidden', { status: 403 }));

    await request(app.getHttpServer())
      .post(url)
      .send(event({ message: { text: 'hi' } }));

    expect(markMessageRead).not.toHaveBeenCalled();
  });

  it.each([
    ['a delivery receipt', { delivery: {} }],
    ["an echo of the page's reply", { message: { is_echo: true } }],
  ])('marks nothing as read for %s', async (_name, messaging) => {
    await request(app.getHttpServer()).post(url).send(event(messaging));

    expect(markMessageRead).not.toHaveBeenCalled();
  });

  it('still accepts the message when the read receipt fails', async () => {
    markMessageRead.mockRejectedValue(new Error('graph down'));

    await request(app.getHttpServer())
      .post(url)
      .send(event({ message: { text: 'hi' } }))
      .expect(200);
  });
});
