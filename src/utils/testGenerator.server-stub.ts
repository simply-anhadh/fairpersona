// Used instead of testGenerator.ts when VITE_GRADING_MODE=server (see
// vite.config.ts), so the question bank and answer key never reach the
// browser bundle. Tests are generated and graded by the server in server/ instead.
import type { Skill, TestAnswer, TestGradeResult, TestQuestion } from '../types';

const disabled = (): never => {
  throw new Error('Local grading is turned off because VITE_GRADING_MODE is "server".');
};

export const generateSkillTest = (skill: Skill): TestQuestion[] => {
  void skill;
  return disabled();
};

export const gradeTest = (
  questions: TestQuestion[],
  answers: Array<TestAnswer['answer'] | undefined>,
  passThreshold?: number,
): TestGradeResult => {
  void questions; void answers; void passThreshold;
  return disabled();
};
