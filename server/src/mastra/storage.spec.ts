import { MongoDBStore } from '@mastra/mongodb';

describe('storage', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = () => import('./storage.js');

  it('stores conversation memory in MongoDB', async () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017');
    const { storage } = await load();
    expect(storage.constructor.name).toBe(MongoDBStore.name);
  });

  it('throws when MONGODB_URI is missing', async () => {
    vi.stubEnv('MONGODB_URI', '');
    await expect(load()).rejects.toThrow('MONGODB_URI is not set');
  });
});
