import { pipeline } from '@huggingface/transformers';
import { Test } from '@nestjs/testing';
import { EmbeddingsModule } from './embeddings.module.js';
import { EmbeddingsService } from './embeddings.service.js';

// the real pipeline downloads a model, so it is replaced at the boundary
vi.mock('@huggingface/transformers', () => ({ pipeline: vi.fn() }));

const DIM = 3;

// stands in for the pipeline: row i of the output is filled with i + 1
const extractor = vi.fn(async (input: string | string[]) => {
  const rows = Array.isArray(input) ? input.length : 1;
  return {
    dims: [rows, DIM],
    data: Float32Array.from({ length: rows * DIM }, (_, i) =>
      Math.floor(i / DIM + 1),
    ),
  };
});

const options = { pooling: 'mean', normalize: true };

describe('EmbeddingsService', () => {
  let service: EmbeddingsService;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(pipeline).mockResolvedValue(extractor as never);
    const moduleRef = await Test.createTestingModule({
      imports: [EmbeddingsModule],
    }).compile();
    await moduleRef.init();
    service = moduleRef.get(EmbeddingsService);
  });

  describe('model loading', () => {
    it('does not load the model at startup', () => {
      expect(pipeline).not.toHaveBeenCalled();
    });

    it('loads all-MiniLM-L6-v2 at full precision on first use', async () => {
      await service.encodeOne('hello');

      expect(pipeline).toHaveBeenCalledWith(
        'feature-extraction',
        'Xenova/all-MiniLM-L6-v2',
        { dtype: 'fp32' },
      );
    });

    it('loads the model once for concurrent and later calls', async () => {
      await Promise.all([service.encodeOne('a'), service.encodeOne('b')]);
      await service.encodeMany(['c']);

      expect(pipeline).toHaveBeenCalledTimes(1);
    });

    it('tries again after a failed load', async () => {
      vi.mocked(pipeline).mockRejectedValueOnce(new Error('no network'));

      await expect(service.encodeOne('a')).rejects.toThrow('no network');
      await expect(service.encodeOne('a')).resolves.toHaveLength(DIM);
    });
  });

  describe('dimension', () => {
    it("returns the size of the model's vectors", async () => {
      await expect(service.dimension()).resolves.toBe(DIM);
    });

    it('rejects when the model cannot be loaded', async () => {
      vi.mocked(pipeline).mockRejectedValue(new Error('no network'));

      await expect(service.dimension()).rejects.toThrow('no network');
    });
  });

  describe('encodeOne', () => {
    it('returns one mean-pooled, normalised vector', async () => {
      const vector = await service.encodeOne('hello');

      expect(vector).toEqual(new Float32Array([1, 1, 1]));
      expect(extractor).toHaveBeenLastCalledWith('hello', options);
    });

    it('rejects when inference fails', async () => {
      extractor.mockRejectedValueOnce(new Error('inference failed'));

      await expect(service.encodeOne('hello')).rejects.toThrow(
        'inference failed',
      );
    });
  });

  describe('encodeMany', () => {
    it('splits the batch output into one vector per text', async () => {
      const vectors = await service.encodeMany(['a', 'b']);

      expect(vectors).toEqual([
        new Float32Array([1, 1, 1]),
        new Float32Array([2, 2, 2]),
      ]);
      expect(extractor).toHaveBeenLastCalledWith(['a', 'b'], options);
    });

    it('returns no vectors for no texts, without loading the model', async () => {
      await expect(service.encodeMany([])).resolves.toEqual([]);
      expect(pipeline).not.toHaveBeenCalled();
    });
  });

  describe('toBytes', () => {
    it('packs floats as little-endian bytes', () => {
      const bytes = EmbeddingsService.toBytes(new Float32Array([1, -2]));

      expect(bytes).toEqual(Buffer.from([0, 0, 0x80, 0x3f, 0, 0, 0, 0xc0]));
    });

    it('packs only the viewed part of a shared buffer', () => {
      const view = new Float32Array([9, 1, 9]).subarray(1, 2);

      expect(EmbeddingsService.toBytes(view)).toEqual(
        Buffer.from([0, 0, 0x80, 0x3f]),
      );
    });
  });
});
