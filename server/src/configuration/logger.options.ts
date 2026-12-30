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
    // errors from model APIs carry the request and response, visitor's text
    // included, so only these fields of an error are logged
    serializers: {
      // Meta's webhook verification puts the verify token in the URL
      req: (req) => ({
        ...req,
        url: req.url?.replace(/(hub\.verify_token=)[^&]*/, '$1[REDACTED]'),
        query: req.query?.['hub.verify_token']
          ? { ...req.query, 'hub.verify_token': '[REDACTED]' }
          : req.query,
      }),
      err: ({ type, message, stack, statusCode, code }) => ({
        type,
        message,
        stack,
        statusCode,
        code,
      }),
    },
    transport:
      config.get('NODE_ENV', { infer: true }) === 'production'
        ? undefined
        : { target: 'pino-pretty', options: { singleLine: true } },
  },
});
