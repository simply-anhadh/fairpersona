import { describe, it, expect } from 'vitest';
import { gradeTest, generateSkillTest, isAutoScored } from '../src/utils/testGenerator';
import { questionBank } from '../src/data/questionBank';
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

describe('written answers', () => {
  const essay: TestQuestion = {
    id: 'w', type: 'short_text', question: 'Explain', points: 15, difficulty: 'medium',
  };

  it('does not score written answers or count them toward the total', () => {
    const r = gradeTest([mcq('1', 0), essay], [0, 'my answer']);
    expect(r.score).toBe(100);
    expect(r.totalPoints).toBe(10);
    expect(r.pendingReview).toBe(1);
    expect(r.feedback[1]).toMatch(/aren't scored yet/);
  });

  it('gives the same score every time for the same answers', () => {
    const qs = [mcq('1', 0), essay, mcq('2', 1)];
    const scores = new Set(Array.from({ length: 20 }, () => gradeTest(qs, [0, 'x', 0]).score));
    expect(scores.size).toBe(1);
  });

  it('cannot pass a test with no scored questions', () => {
    const r = gradeTest([essay], ['anything']);
    expect(r.score).toBe(0);
    expect(r.passed).toBe(false);
  });
});

describe('question bank', () => {
  it('has at least 8 multiple choice questions for every skill', () => {
    for (const skill of availableSkills) {
      const bank = questionBank[skill.id] ?? [];
      expect(bank.filter((q) => q.type === 'mcq').length, skill.id).toBeGreaterThanOrEqual(8);
    }
  });

  it('has no placeholder questions or options', () => {
    for (const bank of Object.values(questionBank)) {
      for (const q of bank) {
        expect(q.question).not.toMatch(/question \d+ - (easy|medium|hard) level/i);
        for (const o of q.options ?? []) expect(o).not.toMatch(/^Option [A-D]$/);
        if (q.type === 'mcq') {
          expect(new Set(q.options).size).toBe(q.options!.length);
          expect(q.explanation, q.question).toBeTruthy();
        }
      }
    }
  });

  it('keeps the right answer when options are shuffled', () => {
    const skill = availableSkills.find((s) => s.id === 'react-dev')!;
    const original = questionBank['react-dev'].find((q) => q.question.startsWith('Given'))!;
    const rightText = original.options![original.correctAnswer as number];
    for (let i = 0; i < 25; i++) {
      const q = generateSkillTest(skill).find((x) => x.question === original.question)!;
      expect(q.options![q.correctAnswer as number]).toBe(rightText);
    }
  });

  it('puts at most one unscored question in a test', () => {
    for (const skill of availableSkills) {
      const test = generateSkillTest(skill);
      expect(test.filter((q) => !isAutoScored(q)).length).toBeLessThanOrEqual(1);
    }
  });
});
