// Runs the grading server against the Auth and Firestore emulators: npm run test:server
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import { createApp } from '../server/src/app';
import { connectFirebase } from '../server/src/firebase';

const projectId = 'demo-fairpersona';
const origin = 'http://localhost:3000';
const app = initializeApp({ apiKey: 'demo-key', projectId, authDomain: `${projectId}.firebaseapp.com` });
const auth = getAuth(app);
const db = getFirestore(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);

type PublicQuestion = { id: string; type: string; options?: string[]; correctAnswer?: unknown };
type Start = { attemptId: string; timeLimitSeconds: number; questions: PublicQuestion[] };
type Result = { score: number; passed: boolean; late: boolean; credentialId: string | null; pendingReview: number };

let server: Server;
let baseUrl = '';

class ApiFailure extends Error {
  constructor(public status: number, public code: string) {
    super(`${status} ${code}`);
  }
}

async function call<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<{ data: T }> {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new ApiFailure(res.status, json.error.code);
  return { data: json as T };
}

const startTest = (body: { skillId: string }) => call<Start>('/api/tests/start', body);
const submitTest = (body: { attemptId: string; answers: Array<number | string | null> }) => call<Result>('/api/tests/submit', body);

/** Read a document as an admin, bypassing rules, through the emulator's REST API. */
async function adminRead(path: string) {
  const url = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents/${path}`;
  const res = await fetch(url, { headers: { Authorization: 'Bearer owner' } });
  return res.json() as Promise<{ fields: Record<string, unknown> }>;
}

/** Pull the stored answer key for an attempt out of the emulator. */
async function answerKey(attemptId: string): Promise<Array<number | null>> {
  const docJson = await adminRead(`attempts/${attemptId}`);
  const questions = (docJson.fields.questions as { arrayValue: { values: Array<{ mapValue: { fields: Record<string, { integerValue?: string; stringValue?: string }> } }> } }).arrayValue.values;
  return questions.map((q) => (q.mapValue.fields.type.stringValue === 'mcq' ? Number(q.mapValue.fields.correctAnswer.integerValue) : null));
}

async function signUp(name: string) {
  const email = `${name}-${Date.now()}@example.com`;
  const cred = await createUserWithEmailAndPassword(auth, email, 'password123');
  await setDoc(doc(db, 'users', cred.user.uid), {
    id: cred.user.uid, email, username: name, avatar: '', address: '', carvId: 'CARV', xp: 0, level: 1,
    roles: ['User'], badges: [], joinedAt: new Date().toISOString(), totalInteractions: 0,
    reputationScore: 100, skillCertifications: [], testHistory: [],
  });
  return cred.user.uid;
}

beforeAll(async () => {
  const admin = connectFirebase({ projectId });
  server = createApp({ ...admin, allowedOrigins: [origin], startsPerHour: 6 }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server?.close();
});

describe('grading server', () => {
  let uid: string;
  beforeAll(async () => {
    uid = await signUp('aarav');
  });

  it('refuses to start a test when signed out', async () => {
    await signOut(auth);
    await expect(startTest({ skillId: 'react-dev' })).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
    uid = await signUp('aarav');
  });

  it('sends questions without the answer key', async () => {
    const { data } = await startTest({ skillId: 'react-dev' });
    expect(data.questions.length).toBeGreaterThanOrEqual(8);
    for (const q of data.questions) {
      expect(q).not.toHaveProperty('correctAnswer');
      expect(q).not.toHaveProperty('explanation');
    }
  });

  it('issues a public credential for a pass, once', async () => {
    const { data } = await startTest({ skillId: 'react-dev' });
    const key = await answerKey(data.attemptId);
    const answers = key.map((k) => (k === null ? 'My written answer' : k));

    const { data: result } = await submitTest({ attemptId: data.attemptId, answers });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.late).toBe(false);
    expect(result.pendingReview).toBe(answers.filter((a) => typeof a === 'string').length);
    expect(result.credentialId).toBeTruthy();

    // The credential is public, and the stamp is on the profile.
    await signOut(auth);
    const cred = await getDoc(doc(db, 'credentials', result.credentialId!));
    expect(cred.data()).toMatchObject({ holderName: 'aarav', skillId: 'react-dev', score: 100 });
    const profile = await adminRead(`users/${uid}`);
    expect(JSON.stringify(profile.fields.skillCertifications)).toContain(result.credentialId!);

    // Another account can't submit the same attempt.
    uid = await signUp('aarav');
    await expect(submitTest({ attemptId: data.attemptId, answers })).rejects.toMatchObject({ status: 404, code: 'not-found' });
  });

  it('does not issue a credential for a fail', async () => {
    const { data } = await startTest({ skillId: 'react-dev' });
    const { data: result } = await submitTest({ attemptId: data.attemptId, answers: [] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
    expect(result.credentialId).toBeNull();
    await expect(submitTest({ attemptId: data.attemptId, answers: [] })).rejects.toMatchObject({ status: 409, code: 'failed-precondition' });
  });

  it("will not grade someone else's attempt", async () => {
    const { data } = await startTest({ skillId: 'cybersecurity' });
    await signUp('mallory');
    await expect(submitTest({ attemptId: data.attemptId, answers: [] })).rejects.toMatchObject({ status: 404, code: 'not-found' });
  });

  it('refuses a forged sign-in token', async () => {
    const res = await fetch(`${baseUrl}/api/tests/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer not-a-real-token' },
      body: JSON.stringify({ skillId: 'react-dev' }),
    });
    expect(res.status).toBe(401);
  });

  it('only allows the web app origin', async () => {
    const ok = await fetch(`${baseUrl}/api/tests/start`, { method: 'OPTIONS', headers: { Origin: origin } });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe(origin);
    const bad = await fetch(`${baseUrl}/api/tests/start`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
    expect(bad.status).toBe(403);
    expect(bad.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('limits how many tests one account can start', async () => {
    await signUp('busy');
    for (let i = 0; i < 6; i++) await startTest({ skillId: 'plumber' });
    await expect(startTest({ skillId: 'plumber' })).rejects.toMatchObject({ status: 429, code: 'resource-exhausted' });
  });
});
