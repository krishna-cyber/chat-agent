import { clientMessageDto } from './client-message.dto.js';

describe('clientMessageDto', () => {
  it('trims the message', () => {
    expect(clientMessageDto.parse({ message: '  hi  ' })).toEqual({
      message: 'hi',
    });
  });

  it('accepts 1000 characters', () => {
    expect(
      clientMessageDto.safeParse({ message: 'a'.repeat(1000) }).success,
    ).toBe(true);
  });

  it.each([
    ['a blank message', { message: '   ' }],
    ['a missing message', {}],
    ['a non-string message', { message: 5 }],
    ['1001 characters', { message: 'a'.repeat(1001) }],
    ['no payload', undefined],
  ])('rejects %s', (_case, payload) => {
    expect(clientMessageDto.safeParse(payload).success).toBe(false);
  });
});
