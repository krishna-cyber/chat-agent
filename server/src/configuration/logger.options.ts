import type { ConfigService } from '@nestjs/config';
import type { Params } from 'nestjs-pino';
import type { Env } from '../env.validation.js';

export const loggerOptions = (config: ConfigService<Env, true>): Params => ({
  pinoHttp: {
    name: 'chat-agent',
    // request logs include every header
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
      ],
      censor: '[REDACTED]',
    },
    transport:
      config.get('NODE_ENV', { infer: true }) === 'production'
        ? undefined
        : { target: 'pino-pretty', options: { singleLine: true } },
  },
});
