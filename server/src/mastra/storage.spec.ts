describe('storage', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = () => import('./storage.js');

  it('stores conversation memory in MongoDB', async () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017');
    const { storage } = await load();
    const memory = await storage.getStore('memory');
    expect(memory?.constructor.name).toContain('MongoDB');
  });

  it('stores traces and metrics in DuckDB in development', async () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017');
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('DUCKDB_PATH', ':memory:');
    const { storage, observabilityEnabled } = await load();
    const observability = await storage.getStore('observability');
    expect(observabilityEnabled).toBe(true);
    expect(observability?.constructor.name).toContain('DuckDB');
  });

  it('records no traces in production', async () => {
    vi.stubEnv('MONGODB_URI', 'mongodb://localhost:27017');
    vi.stubEnv('NODE_ENV', 'production');
    const { observabilityEnabled } = await load();
    expect(observabilityEnabled).toBe(false);
  });

  it('throws when MONGODB_URI is missing', async () => {
    vi.stubEnv('MONGODB_URI', '');
    await expect(load()).rejects.toThrow('MONGODB_URI is not set');
  });
});
