import { describe, it, expect } from 'vitest';
import { gradeTest, generateSkillTest } from '../src/utils/testGenerator';
import { availableSkills } from '../src/utils/skillsData';
import type { TestQuestion } from '../src/types';

const mcq = (id: string, correctAnswer: number, points = 10): TestQuestion => ({
  id,
  type: 'mcq',
  question: `Question ${id}`,
  options: ['a', 'b', 'c', 'd'],
  correctAnswer,
  points,
  difficulty: 'easy',
});

describe('gradeTest (multiple choice)', () => {
  it('gives full marks when every answer is right', () => {
    const qs = [mcq('1', 0), mcq('2', 3)];
    const r = gradeTest(qs, [0, 3]);
    expect(r.score).toBe(100);
    expect(r.totalPoints).toBe(20);
    expect(r.passed).toBe(true);
  });

  it('weights the score by points', () => {
    const qs = [mcq('1', 0, 10), mcq('2', 1, 30)];
    expect(gradeTest(qs, [0, 0]).score).toBe(25);
    expect(gradeTest(qs, [1, 1]).score).toBe(75);
  });

  it('counts a missing answer as wrong', () => {
    const qs = [mcq('1', 0), mcq('2', 1)];
    const r = gradeTest(qs, [0, undefined]);
    expect(r.score).toBe(50);
    expect(r.passed).toBe(false);
    expect(r.feedback).toHaveLength(2);
  });

  it("uses the skill's own pass mark when given", () => {
    const qs = [mcq('1', 0), mcq('2', 0), mcq('3', 0), mcq('4', 0)];
    // 75 points scored
    expect(gradeTest(qs, [0, 0, 0, 1], 75).passed).toBe(true);
    expect(gradeTest(qs, [0, 0, 0, 1], 80).passed).toBe(false);
  });

  it('fails below the default 70 point pass mark', () => {
    const qs = [mcq('1', 0), mcq('2', 0), mcq('3', 0), mcq('4', 0)];
    expect(gradeTest(qs, [0, 0, 1, 1]).passed).toBe(false);
    expect(gradeTest(qs, [0, 0, 0, 1]).passed).toBe(true);
  });
});

describe('generateSkillTest', () => {
  it('returns between 1 and 10 questions with fresh unique ids', () => {
    for (const skill of availableSkills) {
      const a = generateSkillTest(skill);
      const b = generateSkillTest(skill);
      expect(a.length).toBeGreaterThan(0);
      expect(a.length).toBeLessThanOrEqual(10);
      const ids = new Set([...a, ...b].map((q) => q.id));
      expect(ids.size).toBe(a.length + b.length);
    }
  });

  it('gives every multiple choice question a valid answer index', () => {
    for (const skill of availableSkills) {
      for (const q of generateSkillTest(skill)) {
        if (q.type !== 'mcq') continue;
        expect(q.options?.length).toBeGreaterThan(1);
        expect(q.correctAnswer).toBeGreaterThanOrEqual(0);
        expect(q.correctAnswer as number).toBeLessThan(q.options!.length);
      }
    }
  });
});
