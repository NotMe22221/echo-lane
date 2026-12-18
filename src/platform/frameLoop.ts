/**
 * The game's only timer: one requestAnimationFrame chain. Everything that
 * "waits" (phases, results auto-reset) counts frame time instead of using
 * setTimeout, so a reset can never leave a stray timer behind.
 */
export interface FrameHost {
  request(cb: (timeMs: number) => void): number;
  cancel(id: number): void;
}

export const browserFrameHost: FrameHost = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
};

export class FrameLoop {
  private handle: number | null = null;
  private lastTime: number | null = null;
  private onFrame: ((dtMs: number) => void) | null = null;

  constructor(private readonly host: FrameHost) {}

  get running(): boolean {
    return this.handle !== null;
  }

  /** Start ticking. Calling start while running replaces the callback but never adds a second chain. */
  start(onFrame: (dtMs: number) => void): void {
    this.onFrame = onFrame;
    if (this.handle !== null) return;
    this.lastTime = null;
    this.handle = this.host.request(this.tick);
  }

  stop(): void {
    if (this.handle !== null) this.host.cancel(this.handle);
    this.handle = null;
    this.lastTime = null;
  }

  private tick = (timeMs: number): void => {
    // Schedule first so an exception in a frame does not kill the loop.
    this.handle = this.host.request(this.tick);
    const dt = this.lastTime === null ? 0 : timeMs - this.lastTime;
    this.lastTime = timeMs;
    this.onFrame?.(dt);
  };
}
