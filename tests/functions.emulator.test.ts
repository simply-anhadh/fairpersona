// Runs against the Auth, Firestore and Functions emulators: npm run test:functions
import { describe, it, expect, beforeAll } from 'vitest';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const projectId = 'demo-fairpersona';
const app = initializeApp({ apiKey: 'demo-key', projectId, authDomain: `${projectId}.firebaseapp.com` });
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, 'asia-south1');
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);
connectFunctionsEmulator(functions, '127.0.0.1', 5001);

type PublicQuestion = { id: string; type: string; options?: string[]; correctAnswer?: unknown };
type Start = { attemptId: string; timeLimitSeconds: number; questions: PublicQuestion[] };
type Result = { score: number; passed: boolean; late: boolean; credentialId: string | null; pendingReview: number };

const startTest = httpsCallable<{ skillId: string }, Start>(functions, 'startTest');
const submitTest = httpsCallable<{ attemptId: string; answers: Array<number | string | null> }, Result>(functions, 'submitTest');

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

describe('server grading', () => {
  let uid: string;
  beforeAll(async () => {
    uid = await signUp('aarav');
  });

  it('refuses to start a test when signed out', async () => {
    await signOut(auth);
    await expect(startTest({ skillId: 'react-dev' })).rejects.toMatchObject({ code: 'functions/unauthenticated' });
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
    await expect(submitTest({ attemptId: data.attemptId, answers })).rejects.toMatchObject({ code: 'functions/not-found' });
  });

  it('does not issue a credential for a fail', async () => {
    const { data } = await startTest({ skillId: 'react-dev' });
    const { data: result } = await submitTest({ attemptId: data.attemptId, answers: [] });
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
    expect(result.credentialId).toBeNull();
    await expect(submitTest({ attemptId: data.attemptId, answers: [] })).rejects.toMatchObject({ code: 'functions/failed-precondition' });
  });

  it("will not grade someone else's attempt", async () => {
    const { data } = await startTest({ skillId: 'cybersecurity' });
    await signUp('mallory');
    await expect(submitTest({ attemptId: data.attemptId, answers: [] })).rejects.toMatchObject({ code: 'functions/not-found' });
  });
});
