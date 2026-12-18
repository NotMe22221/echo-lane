import './styles.css';
import { BoothApp, type BoothView, type Screen } from './app';
import { browserFrameHost } from './platform/frameLoop';
import { LiveChannel } from './platform/liveChannel';
import { KEY_PREFIX, ScoreStore, browserStore, formatPlayer } from './platform/scoreStore';
import { Tones } from './platform/tones';
import { computeViewport, drawDemo, drawFrame, toArena, type DrawOptions, type Viewport } from './render/draw';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('arena');
const ctx = canvas.getContext('2d')!;
const attract = $('attract');
const results = $('results');
const soundBtn = $<HTMLButtonElement>('sound');
const demoCanvas = $<HTMLCanvasElement>('demo');
const demoCtx = demoCanvas.getContext('2d')!;
const stepItems = [...$('steps').querySelectorAll('li')];

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const drawOpts: DrawOptions = { reducedMotion: motionQuery.matches };
motionQuery.addEventListener('change', () => (drawOpts.reducedMotion = motionQuery.matches));

const kv = browserStore();
const store = new ScoreStore(kv);
const channel = new LiveChannel(kv);
const SOUND_KEY = `${KEY_PREFIX}:sound`;
const tones = new Tones(kv.getItem(SOUND_KEY) !== 'off');

let vp: Viewport = computeViewport(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
let demoVp: Viewport = computeViewport(1, 1, 1, false);
function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  vp = computeViewport(window.innerWidth, window.innerHeight, dpr);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  sizeDemo();
}
/** The demo canvas follows its CSS box (hidden on short screens). */
function sizeDemo(): void {
  const dpr = window.devicePixelRatio || 1;
  const w = demoCanvas.clientWidth;
  const h = demoCanvas.clientHeight;
  if (w === 0 || h === 0) return;
  demoVp = computeViewport(w, h, dpr, false);
  demoCanvas.width = Math.round(w * dpr);
  demoCanvas.height = Math.round(h * dpr);
}
let activeStep = -1;
function highlightStep(i: number): void {
  if (i === activeStep) return;
  activeStep = i;
  stepItems.forEach((li, k) => li.classList.toggle('active', k === i));
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
let lastCountdown = -1;

const view: BoothView = {
  showScreen(screen: Screen, app: BoothApp) {
    attract.classList.toggle('hidden', screen !== 'attract');
    results.classList.toggle('hidden', screen !== 'results');
    document.body.dataset.screen = screen;
    lastCountdown = -1;
    if (screen === 'attract') {
      sizeDemo();
      const best = store.highScore();
      $('daily-best').textContent = best
        ? `Today's best: ${best.score} by ${formatPlayer(best.player)} (${pct(best.accuracy)} accuracy)`
        : "No scores yet today. Be the first on the board!";
      $<HTMLButtonElement>('play').focus({ preventScroll: true });
    }
    if (screen === 'results' && app.results) {
      const r = app.results;
      const s = r.summary;
      $('res-title').textContent = r.practice ? 'Practice done' : r.isDailyBest ? 'New daily best!' : 'Time!';
      $('res-player').textContent = r.player !== null ? `Player ${formatPlayer(r.player)}` : 'Not scored';
      $('res-score').textContent = String(s.score);
      $('res-acc').textContent = `${pct(s.accuracy)} (${s.correct}/${s.attempts})`;
      $('res-react').textContent = s.avgReactionMs !== null ? `${(s.avgReactionMs / 1000).toFixed(2)} s` : '–';
      $('res-rank').textContent = r.rank !== null ? `Rank #${r.rank} today` : 'Ready? Play the 30-second round.';
      $('real').classList.toggle('hidden', !r.practice);
      $('next').textContent = r.practice ? 'Back' : 'Next player';
      $<HTMLButtonElement>(r.practice ? 'real' : 'next').focus({ preventScroll: true });
    }
  },
  draw(app: BoothApp) {
    drawFrame(ctx, vp, app, drawOpts);
    if (app.screen === 'attract' && demoCanvas.clientWidth > 0) {
      drawDemo(demoCtx, demoVp, app.demo, app.clockMs, drawOpts);
      const ph = app.demo?.phase;
      highlightStep(ph === 'cue' ? 0 : ph === 'shuffle' ? 1 : ph ? 2 : -1);
    }
    if (app.screen === 'results' && app.engine) {
      const left = Math.ceil((app.engine.cfg.resultsIdleMs - app.resultsMs) / 1000);
      if (left !== lastCountdown) {
        lastCountdown = left;
        $('res-countdown').textContent = `Resets for the next player in ${left} s`;
      }
    }
  },
};

const app = new BoothApp({ host: browserFrameHost, store, channel, view, tones });

// All listeners are attached exactly once, here. Resets never add listeners.
window.addEventListener('resize', resize);
canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  tones.unlock();
  const rect = canvas.getBoundingClientRect();
  app.press(toArena(vp, ev.clientX - rect.left, ev.clientY - rect.top));
});
$('play').addEventListener('click', () => {
  tones.unlock();
  app.startSession();
});
$('practice').addEventListener('click', () => {
  tones.unlock();
  app.startPractice();
});
$('next').addEventListener('click', () => app.reset());
$('real').addEventListener('click', () => {
  app.reset();
  app.startSession();
});
function setSound(on: boolean): void {
  tones.enabled = on;
  if (on) tones.unlock();
  kv.setItem(SOUND_KEY, on ? 'on' : 'off');
  soundBtn.textContent = `Sound: ${on ? 'on' : 'off'}`;
  soundBtn.setAttribute('aria-pressed', String(on));
}
soundBtn.addEventListener('click', () => setSound(!tones.enabled));
window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  const key = ev.key.toLowerCase();
  if (key === 'escape') {
    app.reset();
  } else if ((key === ' ' || key === 'enter') && app.screen === 'attract') {
    ev.preventDefault();
    tones.unlock();
    app.startSession();
  } else if (key === 'enter' && app.screen === 'results') {
    ev.preventDefault();
    app.reset();
  } else if (key === 'p' && app.screen === 'attract') {
    tones.unlock();
    app.startPractice();
  } else if (key === 'm') {
    setSound(!tones.enabled);
  }
});

resize();
setSound(tones.enabled);
app.boot();

// Handy in the WebStorm debugger console: inspect `echoLane.app.engine`.
(window as unknown as { echoLane: unknown }).echoLane = { app, store, channel };
