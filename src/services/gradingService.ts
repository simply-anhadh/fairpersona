import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';
import type { TestAnswer, TestGradeResult, TestQuestion } from '../types';

export interface ServerTestStart {
  attemptId: string;
  timeLimitSeconds: number;
  questions: TestQuestion[];
}

export interface ServerTestResult extends TestGradeResult {
  late: boolean;
  credentialId: string | null;
}

/** Ask the server for a new test. The answer key stays on the server. */
export async function startServerTest(skillId: string): Promise<ServerTestStart> {
  const call = httpsCallable<{ skillId: string }, ServerTestStart>(functions, 'startTest');
  return (await call({ skillId })).data;
}

/** Answers the server accepts: an option index or text. Files are sent by name only. */
export function toServerAnswer(answer: TestAnswer['answer'] | undefined): number | string | null {
  if (typeof answer === 'number' || typeof answer === 'string') return answer;
  if (answer && typeof answer === 'object' && 'name' in answer) return `File: ${answer.name}`;
  return null;
}

/** Send the answers to be graded on the server. */
export async function submitServerTest(
  attemptId: string,
  answers: Array<TestAnswer['answer'] | undefined>,
): Promise<ServerTestResult> {
  const call = httpsCallable<{ attemptId: string; answers: Array<number | string | null> }, ServerTestResult>(
    functions,
    'submitTest',
  );
  return (await call({ attemptId, answers: answers.map(toServerAnswer) })).data;
}
