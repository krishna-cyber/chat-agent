import {
  pipeline,
  type FeatureExtractionPipeline,
} from '@huggingface/transformers';
import { Injectable } from '@nestjs/common';

// the ONNX export of sentence-transformers/all-MiniLM-L6-v2: 384 dimensions,
// runs in-process on CPU and needs no API key
const MODEL = 'Xenova/all-MiniLM-L6-v2';

// one vector per text: average the token vectors, then L2-normalise, so cosine
// scores are directly comparable across entries
const EXTRACT_OPTIONS = { pooling: 'mean', normalize: true } as const;

@Injectable()
export class EmbeddingsService {
  private extractor?: Promise<FeatureExtractionPipeline>;

  // Pack a vector into the bytes Redis Search expects. Float32Array uses the
  // platform's byte order, little-endian on x86_64 and arm64.
  static toBytes(vector: Float32Array): Buffer {
    return Buffer.from(vector.buffer, vector.byteOffset, vector.byteLength);
  }

  // the size of every vector, to check against an index before inserting
  async dimension(): Promise<number> {
    return (await this.encodeOne('dimension probe')).length;
  }

  async encodeOne(text: string): Promise<Float32Array> {
    const extractor = await this.load();
    const out = await extractor(text, EXTRACT_OPTIONS);
    return new Float32Array(out.data as Float32Array);
  }

  // several strings in one pipeline call
  async encodeMany(texts: string[]): Promise<Float32Array[]> {
    if (texts.length === 0) return [];
    const extractor = await this.load();
    const out = await extractor(texts, EXTRACT_OPTIONS);
    const [rows, cols] = out.dims;
    const data = out.data as Float32Array;
    return Array.from({ length: rows }, (_, i) =>
      data.slice(i * cols, (i + 1) * cols),
    );
  }

  // Loaded on first use, so startup doesn't wait for it, and shared by every
  // caller. The first ever run downloads the model into node_modules.
  private load(): Promise<FeatureExtractionPipeline> {
    // fp32: the unquantised weights, so vectors match the PyTorch model
    this.extractor ??= pipeline('feature-extraction', MODEL, {
      dtype: 'fp32',
    }).catch((error: unknown) => {
      this.extractor = undefined;
      throw error;
    });
    return this.extractor;
  }
}
