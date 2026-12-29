import { cacheClassifierCheck } from './query-classifier.js';

const { doDecide } = vi.hoisted(() => ({ doDecide: vi.fn() }));

// the real model calls TypeSafe over HTTP, so it is replaced at the boundary
vi.mock('@ai-sdk/typesafe-ai', () => ({
  typeSafeAi: {
    decisionModel: (modelId: string) => ({
      specificationVersion: 'v4',
      provider: 'typesafe-ai',
      modelId,
      supportedQuestionTypes: ['choice', 'boolean'],
      doDecide,
    }),
  },
}));

const answers = {
  queryType: { type: 'choice', choice: 'contextual' },
  generalProbability: { type: 'boolean', probability: 0.1 },
};

const run = async (inputData: {
  message: string;
  conversation?: { user: string; assistant: string }[];
}) => {
  const workflowRun = await cacheClassifierCheck.createRun();
  return workflowRun.start({ inputData: inputData as never });
};

const turn = {
  user: 'What plans do you have?',
  assistant: 'Term and endowment.',
};

describe('cacheClassifierCheck', () => {
  beforeEach(() => {
    doDecide.mockReset().mockResolvedValue({ answers });
  });

  it('returns the answer to each question', async () => {
    const result = await run({ message: 'the second one?' });

    expect(result).toMatchObject({ status: 'success', result: { answers } });
  });

  it('sends the message and its earlier turns to the model', async () => {
    await run({ message: 'the second one?', conversation: [turn] });

    const [{ state, questions }] = doDecide.mock.calls[0];
    expect(JSON.stringify(state)).toContain('the second one?');
    expect(JSON.stringify(state)).toContain(turn.user);
    expect(Object.keys(questions)).toEqual(['queryType', 'generalProbability']);
  });

  it.each([
    ['an empty message', { message: '' }],
    ['more than 3 turns', { message: 'hi', conversation: Array(4).fill(turn) }],
  ])('rejects %s without calling the model', async (_, inputData) => {
    await expect(run(inputData)).rejects.toThrow();
    expect(doDecide).not.toHaveBeenCalled();
  });

  it('fails the run when the model call fails', async () => {
    doDecide.mockRejectedValue(new Error('TypeSafe is down'));

    const result = await run({ message: 'What is a premium?' });

    expect(result.status).toBe('failed');
  });
});
