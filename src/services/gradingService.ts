import { auth } from '../config/firebase';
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

/** Address of the grading server in server/, such as https://fairpersona-grading.onrender.com */
const API_URL = (import.meta.env.VITE_GRADING_API_URL ?? 'http://localhost:8787').replace(/\/$/, '');

export class GradingError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new GradingError(401, 'unauthenticated', 'Sign in to take a test.');
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new GradingError(res.status, json?.error?.code ?? 'internal', json?.error?.message ?? 'The grading server did not answer.');
  }
  return json as T;
}

/**
 * Free hosts put idle servers to sleep, and the first request can take
 * up to a minute. Call this early so the server is awake by the time a
 * test starts. Errors are ignored.
 */
export function wakeGradingServer(): void {
  fetch(`${API_URL}/health`).catch(() => undefined);
}

/** Ask the server for a new test. The answer key stays on the server. */
export function startServerTest(skillId: string): Promise<ServerTestStart> {
  return post<ServerTestStart>('/api/tests/start', { skillId });
}

/** Answers the server accepts: an option index or text. Files are sent by name only. */
export function toServerAnswer(answer: TestAnswer['answer'] | undefined): number | string | null {
  if (typeof answer === 'number' || typeof answer === 'string') return answer;
  if (answer && typeof answer === 'object' && 'name' in answer) return `File: ${answer.name}`;
  return null;
}

/** Send the answers to be graded on the server. */
export function submitServerTest(
  attemptId: string,
  answers: Array<TestAnswer['answer'] | undefined>,
): Promise<ServerTestResult> {
  return post<ServerTestResult>('/api/tests/submit', { attemptId, answers: answers.map(toServerAnswer) });
}
