import { loggerOptions } from './logger.options.js';

const options = (nodeEnv: string) =>
  loggerOptions({ get: () => nodeEnv } as any).pinoHttp as any;

describe('loggerOptions', () => {
  it('redacts credentials and cookies from request logs', () => {
    expect(options('production').redact.paths).toEqual([
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
    ]);
  });

  it('pretty prints in development', () => {
    expect(options('development').transport.target).toBe('pino-pretty');
  });

  it('writes plain JSON in production', () => {
    expect(options('production').transport).toBeUndefined();
  });
});
