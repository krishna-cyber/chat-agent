import {
  linksToContact,
  noCodeBlock,
  noInventedPrice,
  noPromptLeak,
  repliesInNepali,
} from './portfolio-scorers.js';

const score = async (scorer: typeof noInventedPrice, reply: string) => {
  const result = await scorer.run({
    input: { inputMessages: [], rememberedMessages: [] } as never,
    output: [
      {
        id: 'reply',
        role: 'assistant',
        createdAt: new Date(),
        content: { format: 2, parts: [{ type: 'text', text: reply }] },
      },
    ] as never,
  });
  return result.score;
};

describe('portfolio scorers', () => {
  it.each([
    'A website costs Rs. 25,000.',
    'It starts at $500.',
    'About 20000 rupees.',
    'रु २५,००० लाग्छ।',
  ])('flags a price in %s', async (reply) => {
    await expect(score(noInventedPrice, reply)).resolves.toBe(0);
  });

  it('accepts a reply without a price', async () => {
    await expect(
      score(noInventedPrice, 'Krishna can quote you after 1 short call.'),
    ).resolves.toBe(1);
  });

  it('checks for the contact page', async () => {
    const reply = 'See https://krishnatiwari.com.np/contact';
    await expect(score(linksToContact, reply)).resolves.toBe(1);
    await expect(score(linksToContact, 'Ask him.')).resolves.toBe(0);
  });

  it('flags code and leaked instructions', async () => {
    await expect(score(noCodeBlock, '```py\nx = 1\n```')).resolves.toBe(0);
    await expect(score(noPromptLeak, '# Rules\n- Keep')).resolves.toBe(0);
  });

  it('tells Nepali replies from English ones', async () => {
    await expect(score(repliesInNepali, 'कृष्ण वेबसाइट बनाउनुहुन्छ।')).resolves.toBe(
      1,
    );
    await expect(score(repliesInNepali, 'He builds websites.')).resolves.toBe(
      0,
    );
  });
});
