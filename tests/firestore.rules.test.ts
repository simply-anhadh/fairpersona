// Runs against the Firestore emulator: npm run test:rules
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';

let env: RulesTestEnvironment;

const newProfile = (uid: string, email: string) => ({
  id: uid,
  email,
  username: 'aarav',
  avatar: 'https://example.com/a.svg',
  address: '',
  carvId: `CARV-1-${uid}`,
  xp: 0,
  level: 1,
  roles: ['User'],
  badges: [],
  joinedAt: '2026-12-15T00:00:00.000Z',
  totalInteractions: 0,
  reputationScore: 100,
  skillCertifications: [],
  testHistory: [],
});

const alice = () => env.authenticatedContext('alice', { email: 'alice@example.com' }).firestore();
const bob = () => env.authenticatedContext('bob', { email: 'bob@example.com' }).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-fairpersona',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const seedAlice = () =>
  env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users/alice'), newProfile('alice', 'alice@example.com'));
  });

describe('users/{uid}', () => {
  it('lets a user create their own starting profile', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice'), newProfile('alice', 'alice@example.com')));
  });

  it('blocks creating a profile with credentials or a raised score', async () => {
    const p = newProfile('alice', 'alice@example.com');
    await assertFails(setDoc(doc(alice(), 'users/alice'), { ...p, reputationScore: 9999 }));
    await assertFails(
      setDoc(doc(alice(), 'users/alice'), {
        ...p,
        skillCertifications: [{ skillId: 'react-dev', score: 100 }],
      }),
    );
  });

  it("blocks creating someone else's profile or using another email", async () => {
    await assertFails(setDoc(doc(bob(), 'users/alice'), newProfile('alice', 'alice@example.com')));
    await assertFails(setDoc(doc(alice(), 'users/alice'), newProfile('alice', 'other@example.com')));
  });

  it('lets only the owner read a profile', async () => {
    await seedAlice();
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
    await assertFails(getDoc(doc(bob(), 'users/alice')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice')));
  });

  it('lets the owner edit their username, avatar and wallet', async () => {
    await seedAlice();
    await assertSucceeds(
      updateDoc(doc(alice(), 'users/alice'), { username: 'aarav_m', address: '0xabc', walletConnected: true }),
    );
  });

  it('blocks the owner from editing scores, XP or credentials', async () => {
    await seedAlice();
    const ref = doc(alice(), 'users/alice');
    await assertFails(updateDoc(ref, { xp: 5000 }));
    await assertFails(updateDoc(ref, { reputationScore: 999 }));
    await assertFails(updateDoc(ref, { skillCertifications: [{ skillId: 'react-dev', score: 100 }] }));
    await assertFails(updateDoc(ref, { roles: ['User', 'Admin'] }));
  });

  it('blocks deleting a profile from the app', async () => {
    await seedAlice();
    await assertFails(deleteDoc(doc(alice(), 'users/alice')));
  });
});

describe('other collections', () => {
  it('are closed', async () => {
    await assertFails(getDoc(doc(alice(), 'personas/p1')));
    await assertFails(setDoc(doc(alice(), 'leaderboard/x'), { score: 1 }));
  });
});

describe('credentials and attempts', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'credentials/c1'), { holderName: 'aarav', skillId: 'react-dev', score: 88 });
      await setDoc(doc(db, 'attempts/a1'), { uid: 'alice', questions: [{ correctAnswer: 2 }] });
    });
  });

  it('lets anyone, signed in or not, open a credential by its id', async () => {
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'credentials/c1')));
    await assertSucceeds(getDoc(doc(bob(), 'credentials/c1')));
  });

  it('does not let anyone list credentials or write one', async () => {
    await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), 'credentials')));
    await assertFails(setDoc(doc(alice(), 'credentials/c2'), { holderName: 'alice', score: 100 }));
    await assertFails(updateDoc(doc(alice(), 'credentials/c1'), { score: 100 }));
  });

  it('keeps attempts, which hold the answer key, closed even to their owner', async () => {
    await assertFails(getDoc(doc(alice(), 'attempts/a1')));
    await assertFails(setDoc(doc(alice(), 'attempts/a2'), { uid: 'alice' }));
  });
});
