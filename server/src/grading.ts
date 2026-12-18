import { FieldValue, Firestore, Timestamp } from 'firebase-admin/firestore';
import { GRACE_SECONDS, StoredQuestion, cleanAnswers, isLate, toPublicQuestion } from './attemptLogic';
import { availableSkills } from './shared/skillsData';
import { generateSkillTest, gradeTest } from './shared/testGenerator';

/** An error the API sends back to the browser as JSON. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/**
 * Start a test. The questions, with their answer key, are stored in
 * attempts/{id}, which no browser can read. The browser only gets the
 * questions and options.
 */
export async function startTest(db: Firestore, uid: string, skillId: unknown) {
  const skill = availableSkills.find((s) => s.id === skillId);
  if (!skill) throw new ApiError(400, 'invalid-argument', 'That skill does not exist.');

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
}

/**
 * Grade a submitted test. A pass on time creates a public credentials/{id}
 * record and adds a verified stamp to the user's profile.
 */
export async function submitTest(db: Firestore, uid: string, attemptId: unknown, rawAnswers: unknown) {
  if (typeof attemptId !== 'string' || attemptId === '' || attemptId.includes('/')) {
    throw new ApiError(400, 'invalid-argument', 'Missing attempt id.');
  }

  return db.runTransaction(async (tx) => {
    const attemptRef = db.collection('attempts').doc(attemptId);
    const userRef = db.collection('users').doc(uid);
    const [attempt, user] = await Promise.all([tx.get(attemptRef), tx.get(userRef)]);

    if (!attempt.exists || attempt.get('uid') !== uid) {
      throw new ApiError(404, 'not-found', 'That test attempt was not found.');
    }
    if (attempt.get('status') !== 'in_progress') {
      throw new ApiError(409, 'failed-precondition', 'This test was already submitted.');
    }

    const skill = availableSkills.find((s) => s.id === attempt.get('skillId'));
    if (!skill) throw new ApiError(409, 'failed-precondition', 'That skill no longer exists.');

    const questions = attempt.get('questions') as StoredQuestion[];
    const answers = cleanAnswers(rawAnswers, questions);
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
}
