import { createRng, mixSeed, type Rng } from './rng';
import {
  ARENA_H,
  ARENA_W,
  DEFAULT_CONFIG,
  crossingCountFor,
  dotCountFor,
  speedFactor,
  type GameConfig,
} from './config';

export interface Vec {
  x: number;
  y: number;
}

/** A dot's route: segments + 1 waypoints, evenly spaced in time. */
export interface DotPath {
  id: number;
  points: Vec[];
}

/** The original dot and a decoy occupy the same point at waypoint `index`. */
export interface Crossing {
  decoyId: number;
  index: number;
  /** Time of the crossing, measured from the start of the shuffle. */
  tMs: number;
  /** Angle between the two dots' directions at the crossing, degrees. */
  angleDeg: number;
}

export interface RoundPlan {
  seed: number;
  level: number;
  speed: number;
  targetId: number;
  paths: DotPath[];
  crossings: Crossing[];
  segments: number;
  shuffleMs: number;
  /** Attempt index that produced a valid plan (for debugging). */
  attempt: number;
}

export interface PlanOptions {
  dotCount?: number;
  crossings?: number;
}

const DEG = Math.PI / 180;

function inBounds(p: Vec, margin: number): boolean {
  return p.x >= margin && p.x <= ARENA_W - margin && p.y >= margin && p.y <= ARENA_H - margin;
}

export function dist(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Random walk with momentum: each step turns a little from the previous
 * heading so motion reads as a smooth stream, not jitter.
 */
function walk(
  rng: Rng,
  start: Vec,
  heading: number,
  steps: number,
  stepLen: number,
  margin: number,
  firstTurnDeg = 70,
): Vec[] {
  const pts: Vec[] = [start];
  let h = heading;
  let cur = start;
  for (let s = 0; s < steps; s++) {
    let next: Vec | null = null;
    const baseTurn = s === 0 ? firstTurnDeg : 70;
    for (let attempt = 0; attempt < 16 && !next; attempt++) {
      const turn = Math.min(180, baseTurn + attempt * 12) * DEG;
      const a = h + rng.range(-turn, turn);
      const len = stepLen * rng.range(0.85, 1.15);
      const cand = { x: cur.x + Math.cos(a) * len, y: cur.y + Math.sin(a) * len };
      if (inBounds(cand, margin)) {
        next = cand;
        h = a;
      }
    }
    if (!next) {
      // Boxed in: head for the centre.
      const a = Math.atan2(ARENA_H / 2 - cur.y, ARENA_W / 2 - cur.x);
      next = { x: cur.x + Math.cos(a) * stepLen, y: cur.y + Math.sin(a) * stepLen };
      h = a;
    }
    pts.push(next);
    cur = next;
  }
  return pts;
}

function randomPoint(rng: Rng, margin: number): Vec {
  return { x: rng.range(margin, ARENA_W - margin), y: rng.range(margin, ARENA_H - margin) };
}

/** Catmull-Rom tangent direction at waypoint i (radians). */
export function tangentAngle(points: Vec[], i: number): number {
  const a = points[Math.max(0, i - 1)];
  const b = points[Math.min(points.length - 1, i + 1)];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function angleBetweenDeg(a: number, b: number): number {
  let d = Math.abs(a - b) % (2 * Math.PI);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d / DEG;
}

function tryPlan(
  rng: Rng,
  seed: number,
  level: number,
  cfg: GameConfig,
  opts: PlanOptions,
  attempt: number,
): RoundPlan | null {
  const n = cfg.segments;
  const speed = speedFactor(level, cfg);
  const stepLen = cfg.baseStep * speed;
  const dotCount = opts.dotCount ?? dotCountFor(level);
  const crossingCount = Math.min(opts.crossings ?? crossingCountFor(level, n), dotCount - 1, n - 1);
  const margin = cfg.margin;

  const targetId = rng.int(0, dotCount - 1);
  const target = walk(rng, randomPoint(rng, margin), rng.range(0, 2 * Math.PI), n, stepLen, margin);

  const decoyIds = rng.shuffle(
    Array.from({ length: dotCount }, (_, i) => i).filter((i) => i !== targetId),
  );
  const indices = rng.shuffle(Array.from({ length: n - 1 }, (_, i) => i + 1));

  const paths: DotPath[] = [];
  paths[targetId] = { id: targetId, points: target };
  const crossings: Crossing[] = [];

  const placed: DotPath[] = [paths[targetId]];
  const separated = (points: Vec[]) =>
    placed.every(
      (p) =>
        dist(p.points[0], points[0]) >= cfg.minSeparation &&
        dist(p.points[n], points[n]) >= cfg.minSeparation,
    );

  for (let c = 0; c < crossingCount; c++) {
    const decoyId = decoyIds[c];
    const k = indices[c];
    const pivot = target[k];
    const tAngle = tangentAngle(target, k);
    let fitted: Crossing | null = null;
    // Retry just this decoy until its crossing is readable and it ends apart.
    for (let tryNo = 0; tryNo < 40 && !fitted; tryNo++) {
      const sign = rng.next() < 0.5 ? -1 : 1;
      const off = rng.range(cfg.minCrossAngle + 8, cfg.maxCrossAngle - 8) * DEG * sign;
      const dAngle = tAngle + off;
      // Walk out from the shared point both ways, starting nearly straight so
      // the crossing direction we chose survives into the spline tangent.
      const fwd = walk(rng, pivot, dAngle, n - k, stepLen, margin, 12);
      const back = walk(rng, pivot, dAngle + Math.PI, k, stepLen, margin, 12);
      const points = [...back.slice(1).reverse(), pivot, ...fwd.slice(1)];
      const angleDeg = angleBetweenDeg(tAngle, tangentAngle(points, k));
      if (angleDeg < cfg.minCrossAngle || angleDeg > cfg.maxCrossAngle) continue;
      if (!separated(points)) continue;
      // Do not sit on top of an earlier crossing.
      if (crossings.some((x) => dist(points[x.index], target[x.index]) < cfg.dotRadius * 3)) continue;
      paths[decoyId] = { id: decoyId, points };
      placed.push(paths[decoyId]);
      fitted = { decoyId, index: k, tMs: (k / n) * cfg.shuffleMs, angleDeg };
    }
    if (!fitted) return null;
    crossings.push(fitted);
  }

  // Remaining decoys: pick a free end point, walk backwards from it, and retry
  // just this dot until it fits. Far cheaper than rejecting the whole round.
  for (let c = crossingCount; c < decoyIds.length; c++) {
    const id = decoyIds[c];
    let fitted: Vec[] | null = null;
    for (let tryNo = 0; tryNo < 80 && !fitted; tryNo++) {
      const end = randomPoint(rng, margin);
      if (placed.some((p) => dist(p.points[n], end) < cfg.minSeparation)) continue;
      const points = walk(rng, end, rng.range(0, 2 * Math.PI), n, stepLen, margin).reverse();
      if (!separated(points)) continue;
      const crowds = crossings.some((x) => dist(points[x.index], target[x.index]) < cfg.dotRadius * 3);
      if (crowds) continue;
      fitted = points;
    }
    if (!fitted) return null;
    paths[id] = { id, points: fitted };
    placed.push(paths[id]);
  }

  const plan: RoundPlan = {
    seed,
    level,
    speed,
    targetId,
    paths,
    crossings: crossings.sort((a, b) => a.index - b.index),
    segments: n,
    shuffleMs: cfg.shuffleMs,
    attempt,
  };
  return validatePlan(plan, cfg).length === 0 ? plan : null;
}

/**
 * Returns a list of problems; empty means the plan is fair:
 * - dots start and end well apart (no overlapping targets at selection time),
 * - every crossing has a readable angle (not parallel, not head-on),
 * - no third dot sits on top of a crossing,
 * - every waypoint is inside the arena.
 */
export function validatePlan(plan: RoundPlan, cfg: GameConfig = DEFAULT_CONFIG): string[] {
  const problems: string[] = [];
  const { paths } = plan;
  const last = plan.segments;
  for (let i = 0; i < paths.length; i++) {
    for (const p of paths[i].points) {
      if (!inBounds(p, cfg.margin - 0.001)) problems.push(`dot ${i} waypoint out of bounds`);
    }
    for (let j = i + 1; j < paths.length; j++) {
      if (dist(paths[i].points[0], paths[j].points[0]) < cfg.minSeparation)
        problems.push(`dots ${i},${j} start too close`);
      if (dist(paths[i].points[last], paths[j].points[last]) < cfg.minSeparation)
        problems.push(`dots ${i},${j} end too close`);
    }
  }
  const target = paths[plan.targetId];
  for (const c of plan.crossings) {
    const decoy = paths[c.decoyId];
    if (dist(target.points[c.index], decoy.points[c.index]) > 0.001)
      problems.push(`crossing ${c.decoyId} does not meet`);
    const ang = angleBetweenDeg(tangentAngle(target.points, c.index), tangentAngle(decoy.points, c.index));
    if (ang < cfg.minCrossAngle || ang > cfg.maxCrossAngle)
      problems.push(`crossing ${c.decoyId} angle ${ang.toFixed(1)} unreadable`);
    for (const other of paths) {
      if (other.id === plan.targetId || other.id === c.decoyId) continue;
      if (dist(other.points[c.index], target.points[c.index]) < cfg.dotRadius * 3)
        problems.push(`dot ${other.id} crowds crossing ${c.decoyId}`);
    }
  }
  return problems;
}

/**
 * Build a round. Deterministic: (seed, level, cfg, opts) -> identical plan.
 * Retries with derived seeds until the plan passes validatePlan. If a hard
 * level somehow never fits, falls back to an easy 5-dot, 1-crossing layout at
 * the same speed rather than stalling the booth (the tests check that the
 * fallback is not needed for thousands of seeds).
 */
export const MAX_PLAN_ATTEMPTS = 400;
export const FALLBACK_OPTS: PlanOptions = { dotCount: 5, crossings: 1 };

export function planRound(
  seed: number,
  level: number,
  cfg: GameConfig = DEFAULT_CONFIG,
  opts: PlanOptions = {},
): RoundPlan {
  for (const o of [opts, FALLBACK_OPTS]) {
    for (let attempt = 0; attempt < MAX_PLAN_ATTEMPTS; attempt++) {
      const isFallback = o !== opts;
      const plan = tryPlan(createRng(mixSeed(seed, attempt)), seed, level, cfg, o, attempt + (isFallback ? MAX_PLAN_ATTEMPTS : 0));
      if (plan) return plan;
    }
  }
  throw new Error(`Could not build a fair round for seed ${seed} level ${level}`);
}

/** Uniform Catmull-Rom through the waypoints; u in [0, 1] over the shuffle. */
export function positionOnPath(points: Vec[], u: number): Vec {
  const n = points.length - 1;
  const clamped = Math.min(1, Math.max(0, u));
  const s = Math.min(n - 1, Math.floor(clamped * n));
  const f = clamped * n - s;
  const p0 = points[Math.max(0, s - 1)];
  const p1 = points[s];
  const p2 = points[s + 1];
  const p3 = points[Math.min(n, s + 2)];
  const f2 = f * f;
  const f3 = f2 * f;
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f2 + (-a + 3 * b - 3 * c + d) * f3);
  return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) };
}

export function positionsAt(plan: RoundPlan, u: number): Vec[] {
  return plan.paths.map((p) => positionOnPath(p.points, u));
}

/** Sampled polyline of a path, used for the replay trail. */
export function samplePath(points: Vec[], samples = 64): Vec[] {
  return Array.from({ length: samples + 1 }, (_, i) => positionOnPath(points, i / samples));
}
