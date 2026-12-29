import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller.js';

const cache = () => ({
  set: vi.fn().mockResolvedValue('up'),
  get: vi.fn().mockResolvedValue('up'),
});

describe('HealthController', () => {
  it('reports ok after a redis round trip', async () => {
    const store = cache();
    await expect(new HealthController(store as any).check()).resolves.toEqual({
      status: 'ok',
      redis: 'up',
    });
    expect(store.set).toHaveBeenCalledWith('health', 'up', 5000);
  });

  it('throws 503 when redis fails', async () => {
    const store = cache();
    store.set.mockRejectedValue(new Error('down'));
    await expect(new HealthController(store as any).check()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('throws 503 when the value does not come back', async () => {
    const store = cache();
    store.get.mockResolvedValue(undefined);
    await expect(new HealthController(store as any).check()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
