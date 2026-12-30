import { validationSchema } from './env.validation.js';

const env = (overrides: Record<string, unknown> = {}) => ({
  PORT: '9010',
  REDIS_URI: 'redis://localhost:6379',
  MONGODB_URI: 'mongodb://localhost:27017',
  CLOUDFLARE_ACCOUNT_ID: 'account',
  CLOUDFLARE_API_KEY: 'cf-key',
  OPENAI_API_KEY: 'sk-test',
  OPENROUTER_API_KEY: 'or-key',
  ...overrides,
});

describe('validationSchema', () => {
  it('accepts the required variables and coerces PORT', () => {
    const result = validationSchema.parse(env());
    expect(result.PORT).toBe(9010);
    expect(result.NODE_ENV).toBe('development');
    expect(result.MONGODB_DB_NAME).toBe('chat-agent');
  });

  it('splits CORS_ORIGINS on commas', () => {
    const result = validationSchema.parse(
      env({ CORS_ORIGINS: 'http://localhost:5173, https://a.com' }),
    );
    expect(result.CORS_ORIGINS).toEqual([
      'http://localhost:5173',
      'https://a.com',
    ]);
  });

  it.each([
    'PORT',
    'REDIS_URI',
    'MONGODB_URI',
    'CLOUDFLARE_ACCOUNT_ID',
    'CLOUDFLARE_API_KEY',
    'OPENAI_API_KEY',
    'OPENROUTER_API_KEY',
  ])('rejects a missing %s', (name) => {
    const result = validationSchema.safeParse(env({ [name]: undefined }));
    expect(result.error?.issues[0].path).toEqual([name]);
  });

  it('rejects an empty API key, as left by copying .env.example', () => {
    expect(
      validationSchema.safeParse(env({ OPENAI_API_KEY: '' })).success,
    ).toBe(false);
  });

  it('rejects an origin with a trailing slash', () => {
    expect(
      validationSchema.safeParse(env({ CORS_ORIGINS: 'https://a.com/' }))
        .success,
    ).toBe(false);
  });
});
