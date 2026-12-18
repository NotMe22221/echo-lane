import { RoundEngine, type EngineEvent } from './core/engine';
import { mixSeed } from './core/rng';
import type { Vec } from './core/paths';
import type { SessionSummary } from './core/scoring';
import type { FrameHost } from './platform/frameLoop';
import { FrameLoop } from './platform/frameLoop';
import type { BoothStatus, LiveChannel } from './platform/liveChannel';
import type { ScoreStore } from './platform/scoreStore';
import type { ToneKind } from './platform/tones';

export type Screen = 'attract' | 'playing' | 'results';

/** The attract-screen demo: a slow practice round that picks the original itself. */
export const DEMO_OVERRIDES = { replayMs: 1_200, dotRadius: 40 } as const;
/** How long the demo "thinks" before picking, and the pause before the next demo round. */
export const DEMO_PICK_MS = 900;
export const DEMO_PAUSE_MS = 900;

export interface ResultsInfo {
  practice: boolean;
  summary: SessionSummary;
  player: number | null;
  rank: number | null;
  isDailyBest: boolean;
}

export interface BoothView {
  /** Called once per screen change. */
  showScreen(screen: Screen, app: BoothApp): void;
  /** Called every frame. */
  draw(app: BoothApp): void;
}

export interface ToneSink {
  play(kind: ToneKind): void;
}

export interface BoothDeps {
  host: FrameHost;
  store: ScoreStore;
  channel: LiveChannel;
  view: BoothView;
  tones?: ToneSink;
  /** Seed for each new session or practice round. */
  seedSource?: () => number;
}

/**
 * Booth controller: attract -> playing -> results -> attract.
 * Owns the single frame loop. reset() is the one way back to a clean attract
 * screen, whether a session ended normally, idled out, or staff pressed Esc.
 */
export class BoothApp {
  screen: Screen = 'attract';
  engine: RoundEngine | null = null;
  player: number | null = null;
  results: ResultsInfo | null = null;
  /** Time spent on the results screen (auto-reset when it passes resultsIdleMs). */
  resultsMs = 0;
  resetCount = 0;
  /** Wall-clock-free animation time for attract-screen visuals. */
  clockMs = 0;
  /**
   * Self-playing demo round shown on the attract screen. Display only: it
   * never saves, scores, posts status or plays tones.
   */
  demo: RoundEngine | null = null;
  demoRounds = 0;
  private demoPauseMs = 0;

  private readonly loop: FrameLoop;
  private readonly seedSource: () => number;
  private lastStatusKey = '';

  constructor(private readonly deps: BoothDeps) {
    this.loop = new FrameLoop(deps.host);
    this.seedSource = deps.seedSource ?? (() => (Math.random() * 2 ** 32) >>> 0);
  }

  get loopRunning(): boolean {
    return this.loop.running;
  }

  boot(): void {
    this.setScreen('attract');
    this.loop.start(this.frame);
  }

  startSession(): boolean {
    if (this.screen !== 'attract') return false;
    this.demo = null;
    this.player = this.deps.store.nextPlayerNumber();
    this.engine = new RoundEngine(this.seedSource(), 'session');
    this.results = null;
    this.setScreen('playing');
    this.handle(this.engine.start());
    return true;
  }

  startPractice(): boolean {
    if (this.screen !== 'attract') return false;
    this.demo = null;
    this.player = null;
    this.engine = new RoundEngine(this.seedSource(), 'practice');
    this.results = null;
    this.setScreen('playing');
    this.handle(this.engine.start());
    return true;
  }

  /** Pointer press in arena coordinates. */
  press(p: Vec): void {
    if (this.screen !== 'playing' || !this.engine) return;
    this.handle(this.engine.pick(p));
  }

  /**
   * Back to a clean attract screen. Unfinished sessions are discarded, never
   * saved, and their player number is handed to the next person.
   */
  reset(): void {
    this.loop.stop();
    const aborted = this.screen === 'playing' && this.engine?.mode === 'session';
    if (aborted && this.player !== null) this.deps.store.releasePlayerNumber(this.player);
    this.engine = null;
    this.demo = null;
    this.demoPauseMs = DEMO_PAUSE_MS; // next demo round starts on the first attract frame
    this.results = null;
    this.player = null;
    this.resultsMs = 0;
    this.resetCount += 1;
    this.setScreen('attract');
    this.loop.start(this.frame);
  }

  dispose(): void {
    this.loop.stop();
  }

  /** Exposed for tests; the frame loop calls it in the browser. */
  readonly frame = (dtMs: number): void => {
    this.clockMs += Math.max(0, Math.min(dtMs, 250));
    if (this.screen === 'attract') {
      this.stepDemo(dtMs);
    } else if (this.screen === 'playing' && this.engine) {
      this.handle(this.engine.update(dtMs));
    } else if (this.screen === 'results') {
      this.resultsMs += Math.max(0, Math.min(dtMs, 250));
      const idle = this.engine?.cfg.resultsIdleMs ?? 15_000;
      if (this.resultsMs >= idle) {
        this.reset();
        return;
      }
    }
    this.deps.view.draw(this);
  };

  private stepDemo(dtMs: number): void {
    const dt = Math.max(0, Math.min(dtMs, 250));
    if (!this.demo) {
      this.demoPauseMs += dt;
      if (this.demoPauseMs < DEMO_PAUSE_MS && this.demoRounds > 0) return;
      this.demoPauseMs = 0;
      this.demoRounds += 1;
      this.demo = new RoundEngine(mixSeed(0xec0a7e, this.demoRounds), 'practice', DEMO_OVERRIDES);
      this.demo.start(); // events ignored: the demo is silent and never posts status
      return;
    }
    const d = this.demo;
    d.update(dt);
    if (d.phase === 'guess' && d.phaseMs >= DEMO_PICK_MS) d.pick(d.dotPositions()[d.plan.targetId]);
    if (d.phase === 'done') this.demo = null;
  }

  private handle(events: EngineEvent[]): void {
    const tones = this.deps.tones;
    for (const ev of events) {
      switch (ev.type) {
        case 'round-start':
          tones?.play('cue');
          break;
        case 'shuffle-start':
          tones?.play('go');
          break;
        case 'freeze':
          tones?.play('freeze');
          break;
        case 'guess':
          tones?.play(ev.outcome.correct ? 'correct' : 'wrong');
          this.postStatus(true);
          break;
        case 'replay-end':
          break;
        case 'done':
          tones?.play('end');
          this.finish(ev.summary);
          break;
      }
    }
  }

  private finish(summary: SessionSummary): void {
    const practice = this.engine?.mode === 'practice';
    let rank: number | null = null;
    let isDailyBest = false;
    if (!practice && this.player !== null) {
      const saved = this.deps.store.record(this.player, summary);
      rank = saved.rank;
      isDailyBest = saved.isDailyBest;
      this.deps.channel.post({ type: 'scores-updated', day: this.deps.store.today(), at: Date.now() });
    }
    this.results = { practice, summary, player: this.player, rank, isDailyBest };
    this.resultsMs = 0;
    this.setScreen('results');
  }

  private setScreen(screen: Screen): void {
    this.screen = screen;
    this.deps.view.showScreen(screen, this);
    this.postStatus();
  }

  private postStatus(force = false): void {
    const status: BoothStatus =
      this.screen === 'playing'
        ? this.engine?.mode === 'practice'
          ? 'practice'
          : 'playing'
        : this.screen;
    const summary = this.results?.summary ?? this.engine?.summary();
    const key = `${status}|${this.player}|${summary?.score}|${summary?.attempts}`;
    if (!force && key === this.lastStatusKey) return;
    this.lastStatusKey = key;
    this.deps.channel.post({
      type: 'status',
      status,
      player: this.player,
      score: summary?.score ?? 0,
      correct: summary?.correct ?? 0,
      attempts: summary?.attempts ?? 0,
      remainingMs: this.engine && this.engine.mode === 'session' ? Math.round(this.engine.remainingMs) : null,
      at: Date.now(),
    });
  }
}
