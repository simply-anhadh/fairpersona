import { initializeApp } from 'firebase-admin/app';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { GRACE_SECONDS, StoredQuestion, cleanAnswers, isLate, toPublicQuestion } from './attemptLogic';
import { availableSkills } from './shared/skillsData';
import { generateSkillTest, gradeTest } from './shared/testGenerator';

initializeApp();
setGlobalOptions({ region: 'asia-south1', maxInstances: 10 });

const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

/**
 * Start a test. The questions, with their answer key, are stored in
 * attempts/{id}, which no browser can read. The browser only gets the
 * questions and options.
 */
export const startTest = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to take a test.');

  const skill = availableSkills.find((s) => s.id === request.data?.skillId);
  if (!skill) throw new HttpsError('invalid-argument', 'That skill does not exist.');

  const questions = generateSkillTest(skill) as StoredQuestion[];
  const timeLimitSeconds = skill.estimatedTime * 60;
  const now = Timestamp.now();
  const ref = db.collection('attempts').doc();

  await ref.set({
    uid,
    skillId: skill.id,
    questions,
    status: 'in_progress',
    startedAt: now,
    expiresAt: Timestamp.fromMillis(now.toMillis() + (timeLimitSeconds + GRACE_SECONDS) * 1000),
  });

  return { attemptId: ref.id, timeLimitSeconds, questions: questions.map(toPublicQuestion) };
});

/**
 * Grade a submitted test on the server. A pass on time creates a public
 * credentials/{id} record and adds a verified stamp to the user's profile.
 */
export const submitTest = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to submit a test.');

  const attemptId = request.data?.attemptId;
  if (typeof attemptId !== 'string' || attemptId === '') {
    throw new HttpsError('invalid-argument', 'Missing attempt id.');
  }

  return db.runTransaction(async (tx) => {
    const attemptRef = db.collection('attempts').doc(attemptId);
    const userRef = db.collection('users').doc(uid);
    const [attempt, user] = await Promise.all([tx.get(attemptRef), tx.get(userRef)]);

    if (!attempt.exists || attempt.get('uid') !== uid) {
      throw new HttpsError('not-found', 'That test attempt was not found.');
    }
    if (attempt.get('status') !== 'in_progress') {
      throw new HttpsError('failed-precondition', 'This test was already submitted.');
    }

    const skill = availableSkills.find((s) => s.id === attempt.get('skillId'));
    if (!skill) throw new HttpsError('failed-precondition', 'That skill no longer exists.');

    const questions = attempt.get('questions') as StoredQuestion[];
    const answers = cleanAnswers(request.data?.answers, questions);
    const now = Timestamp.now();
    const late = isLate((attempt.get('expiresAt') as Timestamp).toMillis(), now.toMillis());

    const result = gradeTest(questions as Parameters<typeof gradeTest>[0], answers, skill.passThreshold);
    const passed = result.passed && !late;

    let credentialId: string | null = null;
    if (passed) {
      const credentialRef = db.collection('credentials').doc();
      credentialId = credentialRef.id;
      const holderName = (user.exists && typeof user.get('username') === 'string') ? user.get('username') : 'FairPersona member';

      tx.set(credentialRef, {
        holderName,
        skillId: skill.id,
        skillName: skill.name,
        score: result.score,
        passThreshold: skill.passThreshold,
        issuedAt: now,
      });
      tx.set(userRef, {
        skillCertifications: FieldValue.arrayUnion({
          id: credentialId,
          userId: uid,
          skillId: skill.id,
          skillName: skill.name,
          testId: attemptId,
          score: result.score,
          certifiedAt: now.toDate().toISOString(),
          verified: true,
        }),
      }, { merge: true });
    }

    tx.update(attemptRef, {
      status: passed ? 'passed' : 'failed',
      late,
      score: result.score,
      answers: answers.map((a) => (a === undefined ? null : a)),
      submittedAt: now,
      credentialId,
    });

    return { ...result, passed, late, credentialId };
  });
});
