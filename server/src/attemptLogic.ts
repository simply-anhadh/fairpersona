// Small, dependency-free helpers for test attempts. Kept separate from
// grading.ts so they can be unit tested without Firebase.

/** Extra seconds allowed after the time limit, for slow networks. */
export const GRACE_SECONDS = 120;

/** Longest written answer stored, in characters. */
export const MAX_ANSWER_LENGTH = 5000;

export interface StoredQuestion {
  id: string;
  type: string;
  question: string;
  options?: string[];
  correctAnswer?: string | number;
  explanation?: string;
  points: number;
  difficulty: string;
}

export type PublicQuestion = Omit<StoredQuestion, 'correctAnswer' | 'explanation'>;

/** Strip the answer key before a question is sent to the browser. */
export function toPublicQuestion(q: StoredQuestion): PublicQuestion {
  const copy: StoredQuestion = { ...q };
  delete copy.correctAnswer;
  delete copy.explanation;
  return copy;
}

export type CleanAnswer = number | string | undefined;

/**
 * Turn whatever the browser sent into one answer per question.
 * Multiple choice answers must be a valid option index. Written answers
 * must be text and are cut to MAX_ANSWER_LENGTH. Anything else is dropped.
 */
export function cleanAnswers(raw: unknown, questions: StoredQuestion[]): CleanAnswer[] {
  const list = Array.isArray(raw) ? raw : [];
  return questions.map((q, i) => {
    const a = list[i];
    if (q.type === 'mcq') {
      const max = q.options?.length ?? 0;
      return Number.isInteger(a) && (a as number) >= 0 && (a as number) < max ? (a as number) : undefined;
    }
    if (typeof a === 'string' && a.trim() !== '') return a.slice(0, MAX_ANSWER_LENGTH);
    return undefined;
  });
}

/** True when a submission arrives after the time limit plus grace. */
export function isLate(expiresAtMillis: number, nowMillis: number): boolean {
  return nowMillis > expiresAtMillis;
}
