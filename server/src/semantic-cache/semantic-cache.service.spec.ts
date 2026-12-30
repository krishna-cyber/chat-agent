import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EmbeddingsService } from './embeddings.service.js';
import { SemanticCacheService } from './semantic-cache.service.js';

const vector = new Float32Array([1, 0]);
const embeddings = { encodeOne: vi.fn() };

const multi = { addCommand: vi.fn().mockReturnThis(), exec: vi.fn() };
const redis = { sendCommand: vi.fn(), multi: vi.fn(() => multi) };
const getClient = vi.fn();

// FT.SEARCH replies with the count, then each key and its fields
const found = (distance: string) => [
  1,
  'semcache:abc',
  ['distance', distance, 'answer', 'We build websites.'],
];

describe('SemanticCacheService', () => {
  let service: SemanticCacheService;

  beforeEach(async () => {
    vi.clearAllMocks();
    embeddings.encodeOne.mockResolvedValue(vector);
    getClient.mockResolvedValue(redis);
    redis.sendCommand.mockResolvedValue([0]);
    multi.exec.mockResolvedValue([]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        SemanticCacheService,
        { provide: EmbeddingsService, useValue: embeddings },
        {
          provide: CACHE_MANAGER,
          useValue: { stores: [{ store: { getClient } }] },
        },
      ],
    }).compile();
    service = moduleRef.get(SemanticCacheService);
  });

  it.each([
    ['lookup', 'Cache lookup failed', () => service.lookup('question')],
    ['store', 'Cache store failed', () => service.store('question', 'a')],
  ])('logs a failed %s with the error as a field', async (_, message, run) => {
    const log = vi.spyOn(Logger.prototype, 'warn');
    const error = new Error('down');
    getClient.mockRejectedValue(error);

    await run();

    expect(log).toHaveBeenCalledWith({ err: error }, message);
    log.mockRestore();
  });

  describe('lookup', () => {
    it('returns the answer to a close enough question', async () => {
      redis.sendCommand.mockResolvedValue(found('0.1'));

      await expect(service.lookup('question')).resolves.toBe(
        'We build websites.',
      );
    });

    it.each([
      ['the closest question is too far away', found('0.18')],
      ['nothing is cached', [0]],
    ])('returns null when %s', async (_, reply) => {
      redis.sendCommand.mockResolvedValue(reply);

      await expect(service.lookup('question')).resolves.toBeNull();
    });

    it('returns null instead of throwing when Redis fails', async () => {
      getClient.mockRejectedValue(new Error('down'));

      await expect(service.lookup('question')).resolves.toBeNull();
    });
  });

  describe('store', () => {
    it('saves the answer and its embedding for a day', async () => {
      await service.store('question', 'answer');

      const [[hset], [expire]] = multi.addCommand.mock.calls;
      expect(hset).toEqual([
        'HSET',
        expect.stringMatching(/^semcache:[0-9a-f]{64}$/),
        'answer',
        'answer',
        'embedding',
        Buffer.from(vector.buffer),
      ]);
      expect(expire).toEqual(['EXPIRE', hset[1], '86400']);
      expect(multi.exec).toHaveBeenCalled();
    });

    it('saves nothing when the question cannot be embedded', async () => {
      embeddings.encodeOne.mockRejectedValue(new Error('no model'));

      await service.store('question', 'answer');

      expect(multi.exec).not.toHaveBeenCalled();
    });

    it('does not throw when Redis fails', async () => {
      multi.exec.mockRejectedValue(new Error('down'));

      await expect(
        service.store('question', 'answer'),
      ).resolves.toBeUndefined();
    });
  });
});
