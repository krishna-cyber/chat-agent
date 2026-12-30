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
    const { mastra } = await import('./index.js');
    // agent processors are also auto-registered, asynchronously
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mastra.listProcessors()).toEqual({
      'pii-detector': piiDetector,
      'prompt-injection-detector': promptInjectionDetector,
    });
  });
});
