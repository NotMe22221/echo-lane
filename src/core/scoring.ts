/**
 * Scoring: accuracy first, speed second.
 *
 * - A correct pick is worth POINTS_CORRECT plus a speed bonus of at most
 *   SPEED_BONUS_MAX. A 30 s session fits at most maxRoundsPerSession() rounds
 *   (8 with the default timings), and 8 x 10 < 100, so the speed bonus summed
 *   over a whole session is still worth less than one extra correct pick.
 * - A miss (wrong dot or timeout) costs MISS_PENALTY, so guessing fast never
 *   pays: with 5 dots a blind guess has expected value 0.2 * 110 - 0.8 * 60 < 0.
 * - The leaderboard breaks score ties by accuracy, then by average reaction.
 */
export const POINTS_CORRECT = 100;
export const SPEED_BONUS_MAX = 10;
export const MISS_PENALTY = 60;
/** Reaction at or below this earns the full speed bonus. */
export const FAST_MS = 600;
/** Reaction at or above this earns no speed bonus. */
export const SLOW_MS = 3_000;

export type MissReason = 'wrong' | 'timeout';

export interface GuessOutcome {
  round: number;
  correct: boolean;
  reason?: MissReason;
  reactionMs: number;
  speedBonus: number;
  points: number;
  level: number;
}

export function speedBonus(reactionMs: number): number {
  if (!Number.isFinite(reactionMs) || reactionMs <= FAST_MS) return SPEED_BONUS_MAX;
  if (reactionMs >= SLOW_MS) return 0;
  const t = (reactionMs - FAST_MS) / (SLOW_MS - FAST_MS);
  return Math.round(SPEED_BONUS_MAX * (1 - t));
}

export function scoreGuess(
  round: number,
  level: number,
  correct: boolean,
  reactionMs: number,
  reason?: MissReason,
): GuessOutcome {
  if (correct) {
    const bonus = speedBonus(reactionMs);
    return { round, level, correct, reactionMs, speedBonus: bonus, points: POINTS_CORRECT + bonus };
  }
  return { round, level, correct, reason: reason ?? 'wrong', reactionMs, speedBonus: 0, points: -MISS_PENALTY };
}

export interface SessionSummary {
  score: number;
  correct: number;
  attempts: number;
  /** 0..1 */
  accuracy: number;
  /** Mean reaction of correct picks, or null when there were none. */
  avgReactionMs: number | null;
  bestLevel: number;
}

export function summarize(outcomes: readonly GuessOutcome[]): SessionSummary {
  const correct = outcomes.filter((o) => o.correct);
  const raw = outcomes.reduce((sum, o) => sum + o.points, 0);
  return {
    score: Math.max(0, raw),
    correct: correct.length,
    attempts: outcomes.length,
    accuracy: outcomes.length ? correct.length / outcomes.length : 0,
    avgReactionMs: correct.length
      ? Math.round(correct.reduce((s, o) => s + o.reactionMs, 0) / correct.length)
      : null,
    bestLevel: outcomes.reduce((m, o) => Math.max(m, o.level), 0),
  };
}

/** Sort comparator for leaderboard rows: higher score, then accuracy, then faster. */
export function compareSummaries(a: SessionSummary, b: SessionSummary): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
  const ar = a.avgReactionMs ?? Number.MAX_SAFE_INTEGER;
  const br = b.avgReactionMs ?? Number.MAX_SAFE_INTEGER;
  return ar - br;
}
