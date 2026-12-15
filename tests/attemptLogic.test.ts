import { describe, it, expect } from 'vitest';
import {
  MAX_ANSWER_LENGTH,
  cleanAnswers,
  isLate,
  toPublicQuestion,
  type StoredQuestion,
} from '../functions/src/attemptLogic';

const mcq: StoredQuestion = {
  id: 'q1', type: 'mcq', question: 'Pick', options: ['a', 'b', 'c'], correctAnswer: 1,
  explanation: 'Because b', points: 10, difficulty: 'easy',
};
const essay: StoredQuestion = { id: 'q2', type: 'short_text', question: 'Explain', points: 15, difficulty: 'medium' };

describe('toPublicQuestion', () => {
  it('removes the answer and explanation before sending a question to the browser', () => {
    const q = toPublicQuestion(mcq);
    expect(q).not.toHaveProperty('correctAnswer');
    expect(q).not.toHaveProperty('explanation');
    expect(q.options).toEqual(['a', 'b', 'c']);
    expect(mcq.correctAnswer).toBe(1); // original untouched
  });
});

describe('cleanAnswers', () => {
  it('keeps valid option indexes and text', () => {
    expect(cleanAnswers([2, 'my answer'], [mcq, essay])).toEqual([2, 'my answer']);
  });

  it('drops out-of-range, fractional and wrongly typed answers', () => {
    expect(cleanAnswers([3, 7], [mcq, essay])).toEqual([undefined, undefined]);
    expect(cleanAnswers([1.5, '  '], [mcq, essay])).toEqual([undefined, undefined]);
    expect(cleanAnswers(['1', null], [mcq, essay])).toEqual([undefined, undefined]);
    expect(cleanAnswers('nope', [mcq, essay])).toEqual([undefined, undefined]);
  });

  it('ignores extra answers and cuts very long text', () => {
    const out = cleanAnswers([0, 'x'.repeat(MAX_ANSWER_LENGTH + 50), 1, 2], [mcq, essay]);
    expect(out).toHaveLength(2);
    expect((out[1] as string).length).toBe(MAX_ANSWER_LENGTH);
  });
});

describe('isLate', () => {
  it('is late only after the deadline', () => {
    expect(isLate(1000, 1000)).toBe(false);
    expect(isLate(1000, 1001)).toBe(true);
  });
});
