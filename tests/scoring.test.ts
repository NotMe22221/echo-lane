import { describe, expect, it } from 'vitest';
import { maxRoundsPerSession } from '../src/core/config';
import {
  FAST_MS,
  MISS_PENALTY,
  POINTS_CORRECT,
  SLOW_MS,
  SPEED_BONUS_MAX,
  compareSummaries,
  scoreGuess,
  speedBonus,
  summarize,
} from '../src/core/scoring';

describe('speed bonus', () => {
  it('is full when fast, zero when slow, and never increases with time', () => {
    expect(speedBonus(0)).toBe(SPEED_BONUS_MAX);
    expect(speedBonus(FAST_MS)).toBe(SPEED_BONUS_MAX);
    expect(speedBonus(SLOW_MS)).toBe(0);
    expect(speedBonus(60_000)).toBe(0);
    let prev = Infinity;
    for (let ms = 0; ms <= SLOW_MS + 500; ms += 50) {
      const b = speedBonus(ms);
      expect(b).toBeLessThanOrEqual(prev);
      prev = b;
    }
  });
});

describe('accuracy first, speed second', () => {
  it('one more correct pick always beats any speed advantage over a whole session', () => {
    const maxRounds = maxRoundsPerSession();
    expect(maxRounds).toBe(8);
    expect(SPEED_BONUS_MAX * maxRounds).toBeLessThan(POINTS_CORRECT);
    for (let n = 1; n < maxRounds; n++) {
      const slowButOneMore = summarize(Array.from({ length: n + 1 }, (_, r) => scoreGuess(r, 0, true, SLOW_MS)));
      const fastFewer = summarize(Array.from({ length: n }, (_, r) => scoreGuess(r, 0, true, 0)));
      expect(slowButOneMore.score).toBeGreaterThan(fastFewer.score);
    }
  });

  it('a miss costs more than the best speed bonus earns, so blind guessing loses', () => {
    expect(MISS_PENALTY).toBeGreaterThan(SPEED_BONUS_MAX);
    // Expected value of a blind guess among 5 dots is negative.
    const ev = 0.2 * (POINTS_CORRECT + SPEED_BONUS_MAX) - 0.8 * MISS_PENALTY;
    expect(ev).toBeLessThan(0);
  });

  it('a miss counts as an attempt and lowers accuracy', () => {
    const s = summarize([scoreGuess(1, 0, true, 800), scoreGuess(2, 1, false, 900), scoreGuess(3, 1, false, 5000, 'timeout')]);
    expect(s.correct).toBe(1);
    expect(s.attempts).toBe(3);
    expect(s.accuracy).toBeCloseTo(1 / 3);
    expect(s.avgReactionMs).toBe(800);
    expect(s.bestLevel).toBe(1);
  });

  it('score never goes below zero', () => {
    const s = summarize([1, 2, 3].map((r) => scoreGuess(r, 0, false, 1000)));
    expect(s.score).toBe(0);
  });

  it('empty session is zero everything', () => {
    expect(summarize([])).toEqual({ score: 0, correct: 0, attempts: 0, accuracy: 0, avgReactionMs: null, bestLevel: 0 });
  });

  it('leaderboard ties break by accuracy, then by faster picks', () => {
    const base = { score: 300, correct: 3, attempts: 3, accuracy: 1, avgReactionMs: 900, bestLevel: 3 };
    const lessAccurate = { ...base, attempts: 4, accuracy: 0.75 };
    const slower = { ...base, avgReactionMs: 1500 };
    const none = { ...base, avgReactionMs: null };
    const sorted = [lessAccurate, slower, none, base].sort(compareSummaries);
    expect(sorted).toEqual([base, slower, none, lessAccurate]);
    expect(compareSummaries(none, { ...none })).toBe(0);
  });
});
