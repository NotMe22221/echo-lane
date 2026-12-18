import { describe, expect, it } from 'vitest';
import { BoothApp } from '../src/app';
import { FrameLoop } from '../src/platform/frameLoop';
import { LiveChannel, LIVE_STATUS_KEY, type LiveMessage } from '../src/platform/liveChannel';
import { MemoryStore, ScoreStore } from '../src/platform/scoreStore';
import { FakeHost, FakeView } from './helpers';

function makeApp() {
  const host = new FakeHost();
  const kv = new MemoryStore();
  const store = new ScoreStore(kv, () => new Date(2026, 11, 17, 14, 0, 0));
  const channel = new LiveChannel(kv, null);
  const view = new FakeView();
  const tones: string[] = [];
  let seed = 100;
  const app = new BoothApp({ host, store, channel, view, tones: { play: (k) => tones.push(k) }, seedSource: () => seed++ });
  return { app, host, kv, store, channel, view, tones };
}

/** Play frames until the engine is waiting for a pick, then pick. */
function playOneRound(app: BoothApp, host: FakeHost, correct = true) {
  for (let i = 0; i < 1000 && app.engine?.phase !== 'guess'; i++) host.step(16);
  const e = app.engine!;
  const pos = e.dotPositions();
  const id = correct ? e.plan.targetId : pos.findIndex((_, i) => i !== e.plan.targetId);
  app.press(pos[id]);
}

function playFullSession(app: BoothApp, host: FakeHost) {
  for (let i = 0; i < 6000 && app.screen === 'playing'; i++) {
    if (app.engine?.phase === 'guess') playOneRound(app, host);
    host.step(16);
  }
}

describe('frame loop', () => {
  it('start twice still means one frame chain; stop cancels it', () => {
    const host = new FakeHost();
    const loop = new FrameLoop(host);
    let frames = 0;
    loop.start(() => frames++);
    loop.start(() => frames++);
    expect(host.pending.size).toBe(1);
    host.run(160);
    expect(frames).toBe(10);
    expect(host.pending.size).toBe(1);
    loop.stop();
    expect(host.pending.size).toBe(0);
    expect(loop.running).toBe(false);
  });
});

describe('booth reset', () => {
  it('20 resets in every state leave exactly one frame callback and a clean attract screen', () => {
    const { app, host, store, channel } = makeApp();
    app.boot();
    expect(host.pending.size).toBe(1);
    const listenersBefore = channel.listenerCount;

    for (let i = 0; i < 20; i++) {
      switch (i % 4) {
        case 0: // reset during the cue
          app.startSession();
          host.run(100);
          break;
        case 1: // reset while waiting for a pick
          app.startSession();
          for (let f = 0; f < 500 && app.engine?.phase !== 'guess'; f++) host.step(16);
          break;
        case 2: // reset from the results screen
          app.startSession();
          playFullSession(app, host);
          expect(app.screen).toBe('results');
          break;
        case 3: // reset during practice
          app.startPractice();
          host.run(500);
          break;
      }
      app.reset();
      expect(host.pending.size).toBe(1);
      expect(app.loopRunning).toBe(true);
      expect(app.screen).toBe('attract');
      expect(app.engine).toBeNull();
      expect(app.results).toBeNull();
      expect(app.player).toBeNull();
      expect(app.resultsMs).toBe(0);
    }
    expect(app.resetCount).toBe(20);
    expect(channel.listenerCount).toBe(listenersBefore);
    // Only the five fully played sessions were saved; aborted ones never are.
    expect(store.list()).toHaveLength(5);
    // Frames keep flowing normally after all that.
    host.run(160);
    expect(host.pending.size).toBe(1);
  });

  it('results screen resets itself for the next person after the idle time', () => {
    const { app, host } = makeApp();
    app.boot();
    app.startSession();
    playFullSession(app, host);
    expect(app.screen).toBe('results');
    host.run(14_000);
    expect(app.screen).toBe('results');
    host.run(1_200);
    expect(app.screen).toBe('attract');
    expect(host.pending.size).toBe(1);
  });
});

describe('session flow', () => {
  it('assigns anonymous player numbers and saves the score with a rank', () => {
    const { app, host, store } = makeApp();
    app.boot();
    app.startSession();
    expect(app.player).toBe(1);
    playFullSession(app, host);
    expect(app.results?.rank).toBe(1);
    expect(app.results?.isDailyBest).toBe(true);
    app.reset();
    app.startSession();
    expect(app.player).toBe(2);
    expect(store.list()).toHaveLength(1);
  });

  it('an aborted session gives its player number to the next person', () => {
    const { app, host, store } = makeApp();
    app.boot();
    app.startSession();
    expect(app.player).toBe(1);
    host.run(2_000);
    app.reset(); // staff pressed Esc mid-session
    app.startSession();
    expect(app.player).toBe(1);
    playFullSession(app, host);
    app.reset(); // reset from results keeps the finished number
    app.startPractice();
    app.reset(); // practice never takes a number
    app.startSession();
    expect(app.player).toBe(2);
    expect(store.list().map((e) => e.player)).toEqual([1]);
  });

  it('repeated Play presses start only one session', () => {
    const { app, store } = makeApp();
    app.boot();
    expect(app.startSession()).toBe(true);
    const engine = app.engine;
    for (let i = 0; i < 10; i++) expect(app.startSession()).toBe(false);
    expect(app.startPractice()).toBe(false);
    expect(app.engine).toBe(engine);
    expect(store.nextPlayerNumber()).toBe(2); // counter only moved once
  });

  it('repeated taps on a dot count once per round', () => {
    const { app, host } = makeApp();
    app.boot();
    app.startSession();
    for (let i = 0; i < 1000 && app.engine?.phase !== 'guess'; i++) host.step(16);
    const e = app.engine!;
    const p = e.dotPositions()[e.plan.targetId];
    for (let i = 0; i < 30; i++) app.press(p);
    expect(e.outcomes).toHaveLength(1);
  });

  it('practice is not scored and gets no player number', () => {
    const { app, host, store } = makeApp();
    app.boot();
    app.startPractice();
    expect(app.player).toBeNull();
    playOneRound(app, host);
    host.run(600);
    expect(app.screen).toBe('results');
    expect(app.results?.practice).toBe(true);
    expect(app.results?.rank).toBeNull();
    expect(store.list()).toHaveLength(0);
  });

  it('broadcasts live status and score updates for the leaderboard tab', () => {
    const { app, host, kv, channel } = makeApp();
    const seen: LiveMessage[] = [];
    channel.subscribe((m) => seen.push(m));
    const posted: LiveMessage[] = [];
    const origPost = channel.post.bind(channel);
    channel.post = (m) => {
      posted.push(m);
      origPost(m);
    };
    app.boot();
    app.startSession();
    playFullSession(app, host);
    expect(posted.some((m) => m.type === 'status' && m.status === 'playing')).toBe(true);
    expect(posted.some((m) => m.type === 'scores-updated')).toBe(true);
    const last = JSON.parse(kv.getItem(LIVE_STATUS_KEY)!);
    expect(last).toMatchObject({ type: 'status', status: 'results', player: 1 });
    expect(seen).toEqual([]); // a channel does not echo to itself
  });

  it('plays the generated tones for each event', () => {
    const { app, host, tones } = makeApp();
    app.boot();
    app.startSession();
    playOneRound(app, host, true);
    expect(tones.slice(0, 4)).toEqual(['cue', 'go', 'freeze', 'correct']);
  });
});

describe('attract-screen demo', () => {
  it('plays rounds by itself and always picks the original', () => {
    const { app, host } = makeApp();
    app.boot();
    let picks = 0;
    for (let i = 0; i < 2000; i++) {
      host.step(16);
      const o = app.demo?.lastOutcome;
      if (o) {
        expect(o.correct).toBe(true);
        picks++;
      }
    }
    expect(app.demoRounds).toBeGreaterThanOrEqual(3);
    expect(picks).toBeGreaterThan(0);
    expect(host.pending.size).toBe(1);
  });

  it('never saves, scores, sounds or posts anything', () => {
    const { app, host, kv, store, tones } = makeApp();
    app.boot();
    const before = new Map(kv.data);
    host.run(30_000);
    expect(app.demoRounds).toBeGreaterThanOrEqual(3);
    expect(new Map(kv.data)).toEqual(before);
    expect(store.list()).toEqual([]);
    expect(tones).toEqual([]);
  });

  it('stops when a player starts and restarts fresh after a reset', () => {
    const { app, host } = makeApp();
    app.boot();
    host.run(1_000);
    expect(app.demo).not.toBeNull();
    app.startSession();
    expect(app.demo).toBeNull();
    host.run(1_000);
    expect(app.demo).toBeNull();
    app.reset();
    host.run(100);
    expect(app.demo).not.toBeNull();
    expect(host.pending.size).toBe(1);
  });
});
