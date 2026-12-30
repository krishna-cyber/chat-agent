import type { Mastra } from '@mastra/core/mastra';
import { MASTRA } from '@mastra/nestjs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';

// boots the real AppModule: needs Redis and MongoDB running and a filled .env (dummy API
// keys are enough, no model is called)
describe('App (e2e)', () => {
  let app: INestApplication;
  let client: Socket | undefined;

  beforeAll(async () => {
    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0);
  });

  afterAll(async () => {
    client?.close();
    await app?.close();
  });

  // Mastra's catch-all route answers 'Route not found' if it comes first
  it.each(['whatsapp', 'messenger'])(
    'routes the %s webhook to its controller',
    async (channel) => {
      const res = await request(app.getHttpServer()).get(
        `/social/${channel}/webhook`,
      );
      // 'Channel is not configured' or a 403, depending on .env
      expect(res.text).not.toContain('Route not found');
    },
  );

  it('GET /health reports redis up', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200, { status: 'ok', redis: 'up' });
  });

  it('saves conversation memory to MongoDB', async () => {
    // the instance the app built from its ConfigService
    const mastra = app.get<Mastra>(MASTRA);
    const memory = await mastra.getAgent('portfolioAgent').getMemory();
    const { id } = await memory!.createThread({ resourceId: 'e2e' });

    await expect(
      memory!.getThreadById({ threadId: id }),
    ).resolves.toMatchObject({ resourceId: 'e2e' });
    await memory!.deleteThread(id);
  });

  it('answers chat:error for a blank message, then rate limits a burst', async () => {
    client = io(await app.getUrl(), { transports: ['websocket'] });
    const errors: string[] = [];
    client.on('chat:error', () => errors.push('chat:error'));
    client.on('exception', () => errors.push('exception'));

    for (let i = 0; i < 4; i++) client.emit('chat:message', { message: '' });

    await vi.waitFor(() => expect(errors).toHaveLength(4));
    expect(errors.filter((e) => e === 'exception')).toHaveLength(1);
  });
});
