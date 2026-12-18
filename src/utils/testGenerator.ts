import { TestQuestion, Skill, TestAnswer, TestGradeResult } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { questionBank } from '../data/questionBank';

/** Questions that are scored automatically. Everything else waits for review. */
export const isAutoScored = (q: TestQuestion) => q.type === 'mcq';

const MAX_WRITTEN = 1;

const shuffle = <T,>(items: T[], random: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Shuffle a multiple choice question's options and move the answer index with them. */
const shuffleOptions = (q: TestQuestion, random: () => number): TestQuestion => {
  if (q.type !== 'mcq' || !q.options || typeof q.correctAnswer !== 'number') return q;
  const order = shuffle(q.options.map((_, i) => i), random);
  return {
    ...q,
    options: order.map((i) => q.options![i]),
    correctAnswer: order.indexOf(q.correctAnswer),
  };
};

/**
 * Build a test: every multiple choice question for the skill in a random order,
 * with options shuffled, plus at most one unscored written question.
 */
export const generateSkillTest = (skill: Skill, random: () => number = Math.random): TestQuestion[] => {
  const bank = questionBank[skill.id] ?? [];
  const scored = shuffle(bank.filter((q) => q.type === 'mcq'), random);
  const written = shuffle(bank.filter((q) => q.type !== 'mcq'), random).slice(0, MAX_WRITTEN);

  return [...scored, ...written].slice(0, 10).map((q) => shuffleOptions({ ...q, id: uuidv4() }, random));
};

export const gradeTest = (questions: TestQuestion[], answers: Array<TestAnswer['answer'] | undefined>,
  passThreshold = 70
): TestGradeResult => {
  let earnedPoints = 0;
  let totalPoints = 0;
  let pendingReview = 0;
  const feedback: string[] = [];

  questions.forEach((question, index) => {
    const answer = answers[index];
    const label = `Question ${index + 1}`;

    if (!isAutoScored(question)) {
      const answered = answer !== undefined && answer !== null && answer !== '';
      if (answered) pendingReview += 1;
      feedback.push(answered
        ? `${label}: Answer saved. Written answers aren't scored yet, so this doesn't count toward your score.`
        : `${label}: Not answered. Written answers aren't scored yet.`);
      return;
    }

    totalPoints += question.points;
    const options = question.options ?? [];
    const correct = question.correctAnswer as number;
    if (answer === correct) {
      earnedPoints += question.points;
      feedback.push(`${label}: Correct (+${question.points} points).`);
    } else {
      const why = question.explanation ? ` ${question.explanation}` : '';
      feedback.push(`${label}: Incorrect. The answer was "${options[correct] ?? `option ${correct + 1}`}".${why}`);
    }
  });

  const score = totalPoints === 0 ? 0 : Math.round((earnedPoints / totalPoints) * 100);
  const passed = totalPoints > 0 && score >= passThreshold;

  return {
    score,
    totalPoints,
    passed,
    feedback,
    pendingReview,
  };
};
