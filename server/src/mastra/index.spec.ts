import { ConfigService } from '@nestjs/config';
import type { Env } from '../env.validation.js';
import { piiDetector } from './processors/pii-detector.js';
import { promptInjectionDetector } from './processors/prompt-injection-detector.js';

describe('mastra', () => {
  beforeAll(() => {
    // storage connects lazily, so no server is needed
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017');
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('registers each processor once', async () => {
    const { createMastra } = await import('./index.js');
    const mastra = createMastra(new ConfigService<Env, true>());
    // agent processors are also auto-registered, asynchronously
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mastra.listProcessors()).toEqual({
      'pii-detector': piiDetector,
      'prompt-injection-detector': promptInjectionDetector,
    });
  });
});
