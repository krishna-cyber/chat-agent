import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { LoggerModule, Logger as PinoNestLogger } from 'nestjs-pino';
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

  it('keeps request and response bodies out of logged errors', async () => {
    const lines: string[] = [];
    const moduleRef = await Test.createTestingModule({
      imports: [
        LoggerModule.forRoot({
          pinoHttp: [
            options('production'),
            { write: (line: string) => lines.push(line) },
          ],
        }),
      ],
    }).compile();
    moduleRef.useLogger(moduleRef.get(PinoNestLogger));
    // the shape of a model API error
    const apiError = Object.assign(new Error('429 Too Many Requests'), {
      statusCode: 429,
      requestBodyValues: { messages: ['visitor text'] },
      responseBody: 'visitor text',
    });
    const error = Object.assign(new Error('retries failed'), {
      lastError: apiError,
    });

    new Logger('Test').error({ err: apiError }, 'direct');
    new Logger('Test').error({ err: error }, 'nested');

    const [direct] = lines.map((line) => JSON.parse(line));
    expect(direct.err).toEqual({
      type: 'Error',
      message: '429 Too Many Requests',
      stack: expect.stringContaining('429 Too Many Requests'),
      statusCode: 429,
    });
    expect(lines.join('')).not.toContain('visitor text');
  });

  it('pretty prints in development', () => {
    expect(options('development').transport.target).toBe('pino-pretty');
  });

  it('writes plain JSON in production', () => {
    expect(options('production').transport).toBeUndefined();
  });
});
