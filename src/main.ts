import './styles.css';
import { BoothApp, type BoothView, type Screen } from './app';
import { browserFrameHost } from './platform/frameLoop';
import { LiveChannel } from './platform/liveChannel';
import { KEY_PREFIX, ScoreStore, browserStore, formatPlayer } from './platform/scoreStore';
import { Tones } from './platform/tones';
import { computeViewport, drawFrame, toArena, type Viewport } from './render/draw';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>('arena');
const ctx = canvas.getContext('2d')!;
const attract = $('attract');
const results = $('results');
const soundBtn = $<HTMLButtonElement>('sound');

const kv = browserStore();
const store = new ScoreStore(kv);
const channel = new LiveChannel(kv);
const SOUND_KEY = `${KEY_PREFIX}:sound`;
const tones = new Tones(kv.getItem(SOUND_KEY) !== 'off');

let vp: Viewport = computeViewport(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  vp = computeViewport(window.innerWidth, window.innerHeight, dpr);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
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
    drawFrame(ctx, vp, app);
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
