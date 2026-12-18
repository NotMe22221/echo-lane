import { describe, expect, it } from 'vitest';
import { MAX_FRAME_MS, RoundEngine, pickDotAt, type EngineEvent } from '../src/core/engine';
import { DEFAULT_CONFIG, maxRoundsPerSession } from '../src/core/config';
import { advance, advanceToGuess, decoyFinal, targetFinal } from './helpers';

describe('round phases', () => {
  it('goes cue -> shuffle -> guess on schedule and the ring phase shows the start position', () => {
    const e = new RoundEngine(7);
    const start = e.start();
    expect(start).toEqual([{ type: 'round-start', round: 1, level: 0 }]);
    expect(e.phase).toBe('cue');
    const startPos = e.dotPositions();
    advance(e, DEFAULT_CONFIG.cueMs - 20);
    expect(e.phase).toBe('cue');
    expect(e.dotPositions()).toEqual(startPos); // still during the cue
    advance(e, 40);
    expect(e.phase).toBe('shuffle');
    advance(e, DEFAULT_CONFIG.shuffleMs);
    expect(e.phase).toBe('guess');
  });

  it('dots are frozen while waiting for a guess', () => {
    const e = new RoundEngine(8);
    e.start();
    advanceToGuess(e);
    const a = e.dotPositions();
    advance(e, 1000);
    expect(e.dotPositions()).toEqual(a);
  });

  it('a long frame (tab switch) cannot skip the guess phase', () => {
    const e = new RoundEngine(9);
    e.start();
    e.update(60_000);
    expect(e.phase).toBe('cue');
    expect(e.phaseMs).toBe(MAX_FRAME_MS);
    expect(e.elapsedMs).toBe(MAX_FRAME_MS);
    e.update(Number.NaN);
    e.update(-500);
    expect(e.elapsedMs).toBe(MAX_FRAME_MS);
  });

  it('the same seed and the same inputs replay the same session', () => {
    const play = () => {
      const e = new RoundEngine(4242);
      e.start();
      const log: EngineEvent[] = [];
      for (let r = 0; r < 4; r++) {
        advanceToGuess(e);
        log.push(...e.pick(r % 2 === 0 ? targetFinal(e) : decoyFinal(e)));
        advance(e, DEFAULT_CONFIG.replayMs + 16);
      }
      return { log, outcomes: e.outcomes };
    };
    expect(play()).toEqual(play());
  });
});

describe('guessing', () => {
  it('picking the original is correct and raises the speed for the next round', () => {
    const e = new RoundEngine(11);
    e.start();
    advanceToGuess(e);
    const speed0 = e.speed;
    const ev = e.pick(targetFinal(e));
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ type: 'guess', outcome: { correct: true } });
    expect(e.phase).toBe('replay');
    advance(e, DEFAULT_CONFIG.replayMs + 16);
    expect(e.phase).toBe('cue');
    expect(e.round).toBe(2);
    expect(e.speed).toBeGreaterThan(speed0);
  });

  it('a wrong pick is a miss and does not raise the speed', () => {
    const e = new RoundEngine(12);
    e.start();
    advanceToGuess(e);
    const speed0 = e.speed;
    const [ev] = e.pick(decoyFinal(e));
    expect(ev).toMatchObject({ type: 'guess', outcome: { correct: false, reason: 'wrong' } });
    advance(e, DEFAULT_CONFIG.replayMs + 16);
    expect(e.speed).toBe(speed0);
  });

  it('repeated clicks: only the first pick in a round counts', () => {
    const e = new RoundEngine(13);
    e.start();
    advanceToGuess(e);
    const t = targetFinal(e);
    const first = e.pick(t);
    expect(first).toHaveLength(1);
    for (let i = 0; i < 25; i++) {
      expect(e.pick(t)).toEqual([]);
      expect(e.pick(decoyFinal(e))).toEqual([]);
    }
    expect(e.outcomes).toHaveLength(1);
    expect(e.outcomes[0].correct).toBe(true);
  });

  it('clicks before the freeze and on empty space are ignored', () => {
    const e = new RoundEngine(14);
    e.start();
    expect(e.pick(targetFinal(e))).toEqual([]); // during cue
    advance(e, DEFAULT_CONFIG.cueMs + 100);
    expect(e.phase).toBe('shuffle');
    expect(e.pick(e.dotPositions()[e.plan.targetId])).toEqual([]); // during shuffle
    advanceToGuess(e);
    expect(e.pick({ x: -500, y: -500 })).toEqual([]); // empty space
    expect(e.phase).toBe('guess');
    expect(e.outcomes).toHaveLength(0);
  });

  it('no pick before the timeout counts as a miss', () => {
    const e = new RoundEngine(15);
    e.start();
    advanceToGuess(e);
    advance(e, DEFAULT_CONFIG.guessTimeoutMs + 16);
    expect(e.outcomes[0]).toMatchObject({ correct: false, reason: 'timeout' });
    expect(e.pickedId).toBeNull();
  });

  it('replays the original path for exactly the replay time (0.5 s)', () => {
    expect(DEFAULT_CONFIG.replayMs).toBe(500);
    const e = new RoundEngine(16);
    e.start();
    advanceToGuess(e);
    e.pick(targetFinal(e));
    advance(e, 480);
    expect(e.phase).toBe('replay');
    expect(e.replayProgress).toBeGreaterThan(0.9);
    advance(e, 32);
    expect(e.phase).toBe('cue');
  });

  it('pickDotAt chooses the nearest dot within the hit radius', () => {
    const pos = [{ x: 0, y: 0 }, { x: 200, y: 0 }];
    expect(pickDotAt(pos, { x: 60, y: 0 }, 70)).toBe(0);
    expect(pickDotAt(pos, { x: 140, y: 0 }, 70)).toBe(1);
    expect(pickDotAt(pos, { x: 100, y: 100 }, 70)).toBeNull();
  });
});

describe('30-second session', () => {
  it('ends after the session clock runs out and summarises every round', () => {
    const e = new RoundEngine(21);
    e.start();
    let done: EngineEvent | undefined;
    for (let i = 0; i < 5000 && !done; i++) {
      if (e.phase === 'guess') e.pick(targetFinal(e));
      done = e.update(16).find((ev) => ev.type === 'done');
    }
    expect(done).toBeDefined();
    expect(e.phase).toBe('done');
    // No round starts unless it can reach its freeze inside the 30 s.
    expect(e.elapsedMs).toBeLessThan(DEFAULT_CONFIG.sessionMs + DEFAULT_CONFIG.guessTimeoutMs + DEFAULT_CONFIG.replayMs);
    const summary = e.summary();
    expect(summary.attempts).toBe(e.round);
    expect(summary.correct).toBe(e.round);
    expect(summary.accuracy).toBe(1);
    expect(e.round).toBeGreaterThanOrEqual(5);
    expect(e.round).toBeLessThanOrEqual(maxRoundsPerSession());
    expect(e.update(16)).toEqual([]); // nothing after done
  });

  it('practice is one untimed round that never touches the clock', () => {
    const e = new RoundEngine(22, 'practice');
    e.start();
    expect(e.plan.paths).toHaveLength(3);
    advanceToGuess(e);
    expect(e.elapsedMs).toBe(0);
    e.pick(targetFinal(e));
    advance(e, e.cfg.replayMs + 16);
    expect(e.phase).toBe('done');
    expect(e.round).toBe(1);
  });
});
