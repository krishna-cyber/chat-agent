import { z } from 'zod';

export const clientMessageDto = z.object(
  {
    message: z
      .string({ error: 'Message cannot be empty' })
      .trim()
      .min(1, 'Message cannot be empty')
      // every character is paid for in LLM tokens
      .max(1000, 'Message is too long'),
  },
  { error: 'Invalid message payload' },
);
export type ClientMessageDto = z.infer<typeof clientMessageDto>;
