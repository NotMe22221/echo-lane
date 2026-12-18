import { describe, expect, it } from 'vitest';
import { ARENA_H, ARENA_W, DEFAULT_CONFIG, PRACTICE_OVERRIDES, dotCountFor, speedFactor } from '../src/core/config';
import { createRng } from '../src/core/rng';
import { MAX_PLAN_ATTEMPTS, dist, planRound, positionOnPath, positionsAt, validatePlan } from '../src/core/paths';

describe('seeded rng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA).size).toBe(20);
  });

  it('differs for different seeds', () => {
    expect(createRng(1).next()).not.toBe(createRng(2).next());
  });
});

describe('deterministic paths', () => {
  it('same seed and level give an identical round', () => {
    for (const level of [0, 3, 8]) {
      expect(planRound(1234, level)).toEqual(planRound(1234, level));
    }
  });

  it('different seeds give different rounds', () => {
    const a = planRound(1, 0);
    const b = planRound(2, 0);
    expect(a.paths[0].points).not.toEqual(b.paths[0].points);
  });

  it('pins a known round so accidental generator changes are caught', () => {
    const plan = planRound(20261217, 0);
    // Shape is pinned; exact coordinates are pinned by the snapshot below.
    expect(plan.paths).toHaveLength(dotCountFor(0));
    expect(plan.crossings).toHaveLength(1);
    expect(plan.paths.map((p) => p.points.map((v) => [Math.round(v.x), Math.round(v.y)]))).toMatchSnapshot();
  });

  it('positionOnPath passes through each waypoint at its time', () => {
    const plan = planRound(99, 2);
    const n = plan.segments;
    for (const path of plan.paths) {
      for (let k = 0; k <= n; k++) {
        const p = positionOnPath(path.points, k / n);
        expect(dist(p, path.points[k])).toBeLessThan(1e-6);
      }
    }
  });
});

describe('fairness across many seeds', () => {
  const seeds = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);
  const levels = [0, 1, 2, 4, 6, 10];

  it('every round validates: separated start and freeze, readable crossings, in bounds', () => {
    for (const level of levels) {
      for (const seed of seeds) {
        const plan = planRound(seed, level);
        expect(validatePlan(plan)).toEqual([]);
      }
    }
  });

  it('no two dots overlap at selection time (freeze) - min separation beats 2x hit radius', () => {
    expect(DEFAULT_CONFIG.minSeparation).toBeGreaterThan(2 * DEFAULT_CONFIG.hitRadius);
    for (const seed of seeds) {
      const frozen = positionsAt(planRound(seed, 3), 1);
      for (let i = 0; i < frozen.length; i++)
        for (let j = i + 1; j < frozen.length; j++)
          expect(dist(frozen[i], frozen[j])).toBeGreaterThanOrEqual(DEFAULT_CONFIG.minSeparation);
    }
  });

  it('the original dot really crosses a decoy: they share a point at the same time', () => {
    for (const seed of seeds.slice(0, 100)) {
      const plan = planRound(seed, 0);
      expect(plan.crossings.length).toBeGreaterThanOrEqual(1);
      for (const c of plan.crossings) {
        const u = c.index / plan.segments;
        const at = positionsAt(plan, u);
        expect(dist(at[plan.targetId], at[c.decoyId])).toBeLessThan(1e-6);
        expect(c.angleDeg).toBeGreaterThanOrEqual(DEFAULT_CONFIG.minCrossAngle);
        expect(c.angleDeg).toBeLessThanOrEqual(DEFAULT_CONFIG.maxCrossAngle);
      }
    }
  });

  it('dots stay on screen during the whole shuffle', () => {
    const r = DEFAULT_CONFIG.dotRadius;
    // Track the extremes and assert once: tens of thousands of separate
    // expect() calls made this test slow enough to time out on a busy machine.
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const seed of seeds.slice(0, 60)) {
      const plan = planRound(seed, 8);
      for (let s = 0; s <= 100; s++) {
        for (const p of positionsAt(plan, s / 100)) {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        }
      }
    }
    expect(minX).toBeGreaterThanOrEqual(r);
    expect(maxX).toBeLessThanOrEqual(ARENA_W - r);
    expect(minY).toBeGreaterThanOrEqual(r);
    expect(maxY).toBeLessThanOrEqual(ARENA_H - r);
  });

  it('never needs the easy fallback layout, even at top speed', () => {
    for (const level of [0, 4, 8]) {
      for (let i = 0; i < 1000; i++) {
        expect(planRound(i * 104729 + 3, level).attempt).toBeLessThan(MAX_PLAN_ATTEMPTS);
      }
    }
  });

  it('practice rounds (3 dots, slower) are fair too', () => {
    const cfg = { ...DEFAULT_CONFIG, ...PRACTICE_OVERRIDES };
    for (const seed of seeds.slice(0, 100)) {
      const plan = planRound(seed, 0, cfg, { dotCount: 3, crossings: 1 });
      expect(plan.paths).toHaveLength(3);
      expect(validatePlan(plan, cfg)).toEqual([]);
    }
  });
});

describe('speed curve', () => {
  it('rises with level and is capped', () => {
    expect(speedFactor(0)).toBe(1);
    expect(speedFactor(1)).toBeGreaterThan(speedFactor(0));
    expect(speedFactor(100)).toBe(DEFAULT_CONFIG.maxSpeedFactor);
  });

  it('higher levels travel further in the same shuffle time', () => {
    const length = (level: number) => {
      let total = 0;
      for (let s = 0; s < 100; s++) {
        const plan = planRound(s + 1, level);
        const pts = plan.paths[plan.targetId].points;
        for (let k = 1; k < pts.length; k++) total += dist(pts[k - 1], pts[k]);
      }
      return total;
    };
    expect(length(5)).toBeGreaterThan(length(0) * 1.4);
  });
});
