import type { BoothApp, BoothView, Screen } from '../src/app';
import type { RoundEngine } from '../src/core/engine';
import type { Vec } from '../src/core/paths';
import type { FrameHost } from '../src/platform/frameLoop';

/** Fake requestAnimationFrame host: we decide when frames happen. */
export class FakeHost implements FrameHost {
  readonly pending = new Map<number, (t: number) => void>();
  private nextId = 0;
  private t = 0;
  requested = 0;
  cancelled = 0;

  request(cb: (t: number) => void): number {
    this.requested += 1;
    this.pending.set(++this.nextId, cb);
    return this.nextId;
  }
  cancel(id: number): void {
    if (this.pending.delete(id)) this.cancelled += 1;
  }
  /** Fire every pending frame once, dt ms after the last. */
  step(dt = 16): void {
    this.t += dt;
    const cbs = [...this.pending.values()];
    this.pending.clear();
    for (const cb of cbs) cb(this.t);
  }
  run(ms: number, dt = 16): void {
    for (let elapsed = 0; elapsed < ms; elapsed += dt) this.step(dt);
  }
}

export class FakeView implements BoothView {
  screens: Screen[] = [];
  draws = 0;
  showScreen(screen: Screen, _app: BoothApp): void {
    this.screens.push(screen);
  }
  draw(_app: BoothApp): void {
    this.draws += 1;
  }
}

/** Advance an engine in realistic 16 ms frames. */
export function advance(engine: RoundEngine, ms: number, dt = 16): void {
  for (let t = 0; t < ms; t += dt) engine.update(Math.min(dt, ms - t));
}

export function advanceToGuess(engine: RoundEngine): void {
  for (let i = 0; i < 2000 && engine.phase !== 'guess'; i++) engine.update(16);
  if (engine.phase !== 'guess') throw new Error(`engine stuck in ${engine.phase}`);
}

export function targetFinal(engine: RoundEngine): Vec {
  return engine.dotPositions()[engine.plan.targetId];
}

export function decoyFinal(engine: RoundEngine): Vec {
  const pos = engine.dotPositions();
  const id = pos.findIndex((_, i) => i !== engine.plan.targetId);
  return pos[id];
}
