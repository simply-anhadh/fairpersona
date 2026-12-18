import { describe, it, expect } from 'vitest';
import { RateLimiter } from '../server/src/rateLimit';

describe('RateLimiter', () => {
  it('allows up to the limit, then refuses until the window passes', () => {
    const limit = new RateLimiter(2, 1000);
    expect(limit.take('a', 0)).toBe(true);
    expect(limit.take('a', 10)).toBe(true);
    expect(limit.take('a', 20)).toBe(false);
    expect(limit.take('b', 20)).toBe(true);
    expect(limit.take('a', 1005)).toBe(true);
  });
});
