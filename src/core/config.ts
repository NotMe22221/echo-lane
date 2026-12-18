/**
 * All tuning numbers in one place. Units: arena units (the arena is always
 * ARENA_W x ARENA_H, scaled to fit the screen) and milliseconds.
 */
export const ARENA_W = 1600;
export const ARENA_H = 900;

export interface GameConfig {
  /** Length of a scored session. */
  sessionMs: number;
  /** Ring is shown on the original dot for this long. */
  cueMs: number;
  /** Ring removed, dots move and cross for this long. */
  shuffleMs: number;
  /** Max time to pick before the round counts as a miss. */
  guessTimeoutMs: number;
  /** Replay of the original dot's path after the guess. */
  replayMs: number;
  /** Results screen resets itself for the next person after this long. */
  resultsIdleMs: number;
  /** Path segments per dot per round. */
  segments: number;
  dotRadius: number;
  /** Pointer hit radius around a dot centre (generous for touch). */
  hitRadius: number;
  /** Minimum centre-to-centre gap between any two dots when frozen. */
  minSeparation: number;
  /** Keep dot centres this far from the arena edge. */
  margin: number;
  /** Distance travelled per segment at speed level 0. */
  baseStep: number;
  /** Extra speed per level (after each correct guess). */
  speedPerLevel: number;
  maxSpeedFactor: number;
  /** Crossing angle limits (degrees) so a crossing stays readable. */
  minCrossAngle: number;
  maxCrossAngle: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  sessionMs: 30_000,
  cueMs: 900,
  shuffleMs: 2_400,
  guessTimeoutMs: 5_000,
  replayMs: 500,
  resultsIdleMs: 15_000,
  segments: 4,
  dotRadius: 24,
  hitRadius: 70,
  minSeparation: 150,
  margin: 70,
  baseStep: 210,
  speedPerLevel: 0.15,
  maxSpeedFactor: 2.2,
  minCrossAngle: 50,
  maxCrossAngle: 140,
};

/** Practice is slower, smaller and untimed. */
export const PRACTICE_OVERRIDES: Partial<GameConfig> = {
  cueMs: 1_400,
  shuffleMs: 3_000,
  guessTimeoutMs: 15_000,
  replayMs: 500,
  baseStep: 170,
};

export function speedFactor(level: number, cfg: GameConfig = DEFAULT_CONFIG): number {
  return Math.min(1 + cfg.speedPerLevel * Math.max(0, level), cfg.maxSpeedFactor);
}

/** More dots and more crossings as the level rises. */
export function dotCountFor(level: number): number {
  return Math.min(5 + Math.floor(level / 2), 8);
}

export function crossingCountFor(level: number, segments: number): number {
  return Math.min(1 + Math.floor(level / 2), segments - 1, 3);
}

/**
 * Upper bound on rounds in one session: a round takes at least
 * cue + shuffle + replay (an instant pick), and a new round only starts if it
 * can reach its freeze before the clock runs out.
 */
export function maxRoundsPerSession(cfg: GameConfig = DEFAULT_CONFIG): number {
  const minRound = cfg.cueMs + cfg.shuffleMs + cfg.replayMs;
  const lastStart = cfg.sessionMs - (cfg.cueMs + cfg.shuffleMs);
  return Math.floor(lastStart / minRound) + 1;
}
