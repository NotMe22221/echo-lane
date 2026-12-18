import { compareSummaries, type SessionSummary } from '../core/scoring';

/**
 * Daily scores in localStorage. Nothing leaves the device; players are
 * identified only by an anonymous number that restarts every day.
 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ScoreEntry extends SessionSummary {
  player: number;
  /** ISO timestamp. */
  at: string;
}

export const KEY_PREFIX = 'echo-lane:v1';
export const MAX_ENTRIES = 50;

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const scoresKey = (day: string) => `${KEY_PREFIX}:scores:${day}`;
export const counterKey = (day: string) => `${KEY_PREFIX}:player-counter:${day}`;

export function formatPlayer(n: number): string {
  return `P-${String(n).padStart(3, '0')}`;
}

function isEntry(v: unknown): v is ScoreEntry {
  if (!v || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.player === 'number' &&
    typeof e.score === 'number' &&
    typeof e.accuracy === 'number' &&
    typeof e.correct === 'number' &&
    typeof e.attempts === 'number'
  );
}

export class ScoreStore {
  constructor(
    private readonly kv: KeyValueStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  today(): string {
    return dayKey(this.now());
  }

  /** Read today's scores, best first. Corrupt or missing data reads as empty. */
  list(day = this.today()): ScoreEntry[] {
    let parsed: unknown;
    try {
      parsed = JSON.parse(this.kv.getItem(scoresKey(day)) ?? '[]');
    } catch {
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).sort(compareSummaries);
  }

  highScore(day = this.today()): ScoreEntry | null {
    return this.list(day)[0] ?? null;
  }

  /** Next anonymous player number for today (1, 2, 3 ...). */
  nextPlayerNumber(): number {
    const key = counterKey(this.today());
    const current = Number.parseInt(this.kv.getItem(key) ?? '0', 10);
    const next = (Number.isFinite(current) && current > 0 ? current : 0) + 1;
    this.safeSet(key, String(next));
    return next;
  }

  /**
   * Give back a number from an aborted session so the next player gets it
   * and the daily sequence has no gaps. Only the most recent number can be
   * given back; anything else is left alone.
   */
  releasePlayerNumber(player: number): void {
    const key = counterKey(this.today());
    if (Number.parseInt(this.kv.getItem(key) ?? '0', 10) === player) {
      this.safeSet(key, String(player - 1));
    }
  }

  /** Save a finished session. Returns its 1-based rank today. */
  record(player: number, summary: SessionSummary): { entry: ScoreEntry; rank: number; isDailyBest: boolean } {
    const day = this.today();
    const entry: ScoreEntry = { ...summary, player, at: this.now().toISOString() };
    const all = [...this.list(day), entry].sort(compareSummaries);
    const rank = all.indexOf(entry) + 1;
    this.safeSet(scoresKey(day), JSON.stringify(all.slice(0, MAX_ENTRIES)));
    return { entry, rank, isDailyBest: rank === 1 };
  }

  private safeSet(key: string, value: string): void {
    try {
      this.kv.setItem(key, value);
    } catch {
      // Storage full or blocked (private mode): the round still plays.
    }
  }
}

/** In-memory store for tests and for browsers that block localStorage. */
export class MemoryStore implements KeyValueStore {
  readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

export function browserStore(): KeyValueStore {
  try {
    const probe = `${KEY_PREFIX}:probe`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return localStorage;
  } catch {
    return new MemoryStore();
  }
}
