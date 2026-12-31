import { z } from 'zod';

export const validationSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive(),
  // comma-separated origins allowed to call the API with credentials; exactly
  // scheme://host[:port], as the browser's Origin header has no trailing slash
  CORS_ORIGINS: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .refine(
      (origins) =>
        origins.every((o) => URL.canParse(o) && new URL(o).origin === o),
      { message: 'must be origins like https://site.com (no trailing slash)' },
    )
    .optional(),
  REDIS_URI: z.string().min(1),
  // conversation memory
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().default('chat-agent'),
  // traces and metrics, development only
  DUCKDB_PATH: z.string().default('mastra.duckdb'),
  // Cloudflare Workers AI is the agent's first model; OpenAI is the fallback
  CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
  CLOUDFLARE_API_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().min(1),
  // prompt injection screening; without it every message would pass unchecked
  OPENROUTER_API_KEY: z.string().min(1),
  // optional: a channel is off until all of its variables are set
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_APP_SECRET: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  FACEBOOK_APP_SECRET: z.string().optional(),
  FACEBOOK_PAGE_ACCESS_TOKEN: z.string().optional(),
  FACEBOOK_VERIFY_TOKEN: z.string().optional(),
});

// use as ConfigService<Env, true>, so a misspelt name fails to compile
export type Env = z.infer<typeof validationSchema>;
