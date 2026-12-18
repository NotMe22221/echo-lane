import { DEFAULT_CONFIG, PRACTICE_OVERRIDES, type GameConfig } from './config';
import { mixSeed } from './rng';
import { dist, planRound, positionsAt, type PlanOptions, type RoundPlan, type Vec } from './paths';
import { scoreGuess, summarize, type GuessOutcome, type SessionSummary } from './scoring';

export type Mode = 'session' | 'practice';

/**
 * cue      ring on the original dot, dots still
 * shuffle  ring removed, identical dots move and cross
 * guess    dots frozen, waiting for one pick
 * replay   0.5 s replay of the original dot's path
 * done     session (or practice round) finished
 */
export type Phase = 'cue' | 'shuffle' | 'guess' | 'replay' | 'done';

export type EngineEvent =
  | { type: 'round-start'; round: number; level: number }
  | { type: 'shuffle-start'; round: number }
  | { type: 'freeze'; round: number }
  | { type: 'guess'; outcome: GuessOutcome; pickedId: number | null; targetId: number }
  | { type: 'replay-end'; round: number }
  | { type: 'done'; summary: SessionSummary };

/** Largest frame step we accept; a backgrounded tab must not skip whole phases. */
export const MAX_FRAME_MS = 250;

/** Nearest dot within hitRadius of p, or null. Separation rules make this unambiguous. */
export function pickDotAt(positions: readonly Vec[], p: Vec, hitRadius: number): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  positions.forEach((pos, id) => {
    const d = dist(pos, p);
    if (d <= hitRadius && d < bestD) {
      best = id;
      bestD = d;
    }
  });
  return best;
}

/**
 * Pure game state machine. No DOM, no timers, no clock: time only moves when
 * update(dt) is called, so tests can drive it frame by frame.
 */
export class RoundEngine {
  readonly mode: Mode;
  readonly seed: number;
  readonly cfg: GameConfig;

  phase: Phase = 'cue';
  /** Time spent in the current phase. */
  phaseMs = 0;
  /** Session clock (session mode only). */
  elapsedMs = 0;
  round = 0;
  level = 0;
  plan!: RoundPlan;
  readonly outcomes: GuessOutcome[] = [];
  /** Dot picked in the current round (null on timeout). */
  pickedId: number | null = null;
  lastOutcome: GuessOutcome | null = null;

  private readonly planOpts: PlanOptions;

  constructor(seed: number, mode: Mode = 'session', overrides: Partial<GameConfig> = {}) {
    this.seed = seed >>> 0;
    this.mode = mode;
    this.cfg = {
      ...DEFAULT_CONFIG,
      ...(mode === 'practice' ? PRACTICE_OVERRIDES : {}),
      ...overrides,
    };
    this.planOpts = mode === 'practice' ? { dotCount: 3, crossings: 1 } : {};
  }

  /** Begin the first round. Returns its events. */
  start(): EngineEvent[] {
    return this.beginRound();
  }

  get remainingMs(): number {
    return this.mode === 'session' ? Math.max(0, this.cfg.sessionMs - this.elapsedMs) : Infinity;
  }

  get speed(): number {
    return this.plan?.speed ?? 1;
  }

  /** 0..1 through the replay phase. */
  get replayProgress(): number {
    return this.phase === 'replay' ? Math.min(1, this.phaseMs / this.cfg.replayMs) : 0;
  }

  /** Where each dot is drawn right now. */
  dotPositions(): Vec[] {
    switch (this.phase) {
      case 'cue':
        return positionsAt(this.plan, 0);
      case 'shuffle':
        return positionsAt(this.plan, this.phaseMs / this.cfg.shuffleMs);
      default:
        return positionsAt(this.plan, 1);
    }
  }

  summary(): SessionSummary {
    return summarize(this.outcomes);
  }

  update(dtMs: number): EngineEvent[] {
    const events: EngineEvent[] = [];
    if (this.phase === 'done') return events;
    const dt = Math.max(0, Math.min(Number.isFinite(dtMs) ? dtMs : 0, MAX_FRAME_MS));
    if (this.mode === 'session') this.elapsedMs += dt;
    this.phaseMs += dt;

    // A long frame can cross more than one phase boundary.
    for (let guard = 0; guard < 8; guard++) {
      const before: Phase = this.phase;
      switch (this.phase as Phase) {
        case 'cue':
          if (this.phaseMs >= this.cfg.cueMs) {
            this.phaseMs -= this.cfg.cueMs;
            this.phase = 'shuffle';
            events.push({ type: 'shuffle-start', round: this.round });
          }
          break;
        case 'shuffle':
          if (this.phaseMs >= this.cfg.shuffleMs) {
            this.phaseMs -= this.cfg.shuffleMs;
            this.phase = 'guess';
            events.push({ type: 'freeze', round: this.round });
          }
          break;
        case 'guess':
          if (this.phaseMs >= this.cfg.guessTimeoutMs) {
            events.push(...this.resolve(null, this.cfg.guessTimeoutMs));
            this.phaseMs = 0;
          }
          break;
        case 'replay':
          if (this.phaseMs >= this.cfg.replayMs) {
            events.push({ type: 'replay-end', round: this.round });
            events.push(...this.nextRoundOrFinish());
          }
          break;
        case 'done':
          break;
      }
      if (this.phase === before) break;
    }
    return events;
  }

  /**
   * A pointer press at arena point p. Only the first pick during 'guess'
   * counts; presses in any other phase, repeats, and presses on empty space
   * are ignored and return [].
   */
  pick(p: Vec): EngineEvent[] {
    if (this.phase !== 'guess') return [];
    const id = pickDotAt(this.dotPositions(), p, this.cfg.hitRadius);
    if (id === null) return [];
    return this.resolve(id, this.phaseMs);
  }

  private resolve(pickedId: number | null, reactionMs: number): EngineEvent[] {
    const correct = pickedId === this.plan.targetId;
    const outcome = scoreGuess(
      this.round,
      this.level,
      correct,
      reactionMs,
      pickedId === null ? 'timeout' : 'wrong',
    );
    this.outcomes.push(outcome);
    this.lastOutcome = outcome;
    this.pickedId = pickedId;
    if (correct) this.level += 1; // faster rounds after each correct pick
    this.phase = 'replay';
    this.phaseMs = 0;
    return [{ type: 'guess', outcome, pickedId, targetId: this.plan.targetId }];
  }

  private nextRoundOrFinish(): EngineEvent[] {
    const roomForAnother =
      this.mode === 'session' && this.remainingMs >= this.cfg.cueMs + this.cfg.shuffleMs;
    if (roomForAnother) return this.beginRound();
    this.phase = 'done';
    this.phaseMs = 0;
    return [{ type: 'done', summary: this.summary() }];
  }

  private beginRound(): EngineEvent[] {
    this.round += 1;
    this.phase = 'cue';
    this.phaseMs = 0;
    this.pickedId = null;
    this.lastOutcome = null;
    const level = this.mode === 'practice' ? 0 : this.level;
    this.plan = planRound(mixSeed(this.seed, this.round), level, this.cfg, this.planOpts);
    return [{ type: 'round-start', round: this.round, level }];
  }
}
