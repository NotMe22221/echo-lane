import { describe, expect, it } from 'vitest';
import { LiveChannel, type LiveMessage, type MessagePort_ } from '../src/platform/liveChannel';
import { MAX_ENTRIES, MemoryStore, ScoreStore, dayKey, formatPlayer, scoresKey } from '../src/platform/scoreStore';
import type { SessionSummary } from '../src/core/scoring';

const summary = (score: number, accuracy = 1): SessionSummary => ({
  score,
  correct: 3,
  attempts: 3,
  accuracy,
  avgReactionMs: 900,
  bestLevel: 3,
});

describe('daily score store', () => {
  it('keeps each day separate and sorts best first', () => {
    const kv = new MemoryStore();
    let now = new Date(2026, 11, 17, 10);
    const store = new ScoreStore(kv, () => now);
    store.record(store.nextPlayerNumber(), summary(200));
    store.record(store.nextPlayerNumber(), summary(400));
    const r = store.record(store.nextPlayerNumber(), summary(300));
    expect(r.rank).toBe(2);
    expect(store.list().map((e) => e.score)).toEqual([400, 300, 200]);
    expect(store.highScore()?.player).toBe(2);

    now = new Date(2026, 11, 18, 9);
    expect(store.list()).toEqual([]);
    expect(store.highScore()).toBeNull();
    expect(store.nextPlayerNumber()).toBe(1); // numbers restart daily
    expect(store.list('2026-12-17')).toHaveLength(3);
  });

  it('only the latest player number can be released', () => {
    const store = new ScoreStore(new MemoryStore(), () => new Date(2026, 11, 17));
    expect(store.nextPlayerNumber()).toBe(1);
    expect(store.nextPlayerNumber()).toBe(2);
    store.releasePlayerNumber(1); // not the latest: ignored
    expect(store.nextPlayerNumber()).toBe(3);
    store.releasePlayerNumber(3);
    expect(store.nextPlayerNumber()).toBe(3);
  });

  it('survives corrupt or foreign data', () => {
    const kv = new MemoryStore();
    const store = new ScoreStore(kv, () => new Date(2026, 11, 17));
    kv.setItem(scoresKey('2026-12-17'), '{not json');
    expect(store.list()).toEqual([]);
    kv.setItem(scoresKey('2026-12-17'), JSON.stringify([{ hello: 1 }, null, 5]));
    expect(store.list()).toEqual([]);
    store.record(1, summary(100));
    expect(store.list()).toHaveLength(1);
  });

  it('caps stored entries', () => {
    const store = new ScoreStore(new MemoryStore(), () => new Date(2026, 11, 17));
    for (let i = 0; i < MAX_ENTRIES + 15; i++) store.record(i + 1, summary(i));
    expect(store.list()).toHaveLength(MAX_ENTRIES);
    expect(store.list()[0].score).toBe(MAX_ENTRIES + 14);
  });

  it('keeps working when storage throws (blocked or full)', () => {
    const kv = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
    const store = new ScoreStore(kv, () => new Date(2026, 11, 17));
    expect(() => store.record(1, summary(10))).not.toThrow();
    expect(store.nextPlayerNumber()).toBe(1);
  });

  it('formats dates and players', () => {
    expect(dayKey(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
    expect(formatPlayer(7)).toBe('P-007');
  });
});

describe('live channel between tabs', () => {
  it('delivers messages from the game tab to the board tab over a shared port', () => {
    // Minimal in-memory BroadcastChannel stand-in: delivers to every other port.
    const ports: MessagePort_[] = [];
    const factory = () => {
      const port: MessagePort_ = {
        onmessage: null,
        postMessage(msg) {
          for (const p of ports) if (p !== port) p.onmessage?.({ data: structuredClone(msg) });
        },
        close() {
          ports.splice(ports.indexOf(port), 1);
        },
      };
      ports.push(port);
      return port;
    };
    const game = new LiveChannel(null, factory);
    const board = new LiveChannel(null, factory);
    const got: LiveMessage[] = [];
    board.subscribe((m) => got.push(m));
    game.post({ type: 'scores-updated', day: '2026-12-17', at: 1 });
    game.post({ type: 'status', status: 'playing', player: 3, score: 100, correct: 1, attempts: 1, remainingMs: 20_000, at: 2 });
    expect(got.map((m) => m.type)).toEqual(['scores-updated', 'status']);
    board.close();
    game.post({ type: 'scores-updated', day: '2026-12-17', at: 3 });
    expect(got).toHaveLength(2);
  });
});
