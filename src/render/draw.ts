import type { BoothApp } from '../app';
import { ARENA_H, ARENA_W } from '../core/config';
import type { RoundEngine } from '../core/engine';
import { positionOnPath, samplePath, type Vec } from '../core/paths';

/** Original vector look: all shapes drawn with Canvas 2D paths, no image files. */
const C = {
  bg: '#060a13',
  arena: '#0b1322',
  arenaEdge: '#1c2b47',
  lane: 'rgba(94, 231, 255, 0.05)',
  dot: '#c8f7ff',
  dotEdge: '#4fdcff',
  glow: 'rgba(79, 220, 255, 0.35)',
  cue: '#ffb547',
  good: '#4dff9a',
  bad: '#ff5a6e',
  text: '#e8f1ff',
  dim: '#7f93b5',
};

const HUD_H = 80;

export interface DrawOptions {
  /** prefers-reduced-motion: no shake, no particles, no scrolling lanes. */
  reducedMotion: boolean;
}

export interface Viewport {
  scale: number;
  offsetX: number;
  offsetY: number;
  dpr: number;
  cssW: number;
  cssH: number;
}

/** Fit the arena (plus a HUD strip above it, unless hud is false) into the CSS size, letterboxed. */
export function computeViewport(cssW: number, cssH: number, dpr: number, hud = true): Viewport {
  const hudH = hud ? HUD_H : 0;
  const pad = hud ? 40 : 8;
  const scale = Math.max(0.05, Math.min(cssW / (ARENA_W + pad), cssH / (ARENA_H + hudH + pad)));
  const offsetX = (cssW - ARENA_W * scale) / 2;
  const offsetY = (cssH - (ARENA_H + hudH) * scale) / 2 + hudH * scale;
  return { scale, offsetX, offsetY, dpr, cssW, cssH };
}

/** CSS pixel (relative to the canvas) -> arena units. */
export function toArena(vp: Viewport, cssX: number, cssY: number): Vec {
  return { x: (cssX - vp.offsetX) / vp.scale, y: (cssY - vp.offsetY) / vp.scale };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawArena(ctx: CanvasRenderingContext2D, clockMs: number, reducedMotion = false) {
  roundRect(ctx, 0, 0, ARENA_W, ARENA_H, 28);
  ctx.fillStyle = C.arena;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Slow-scrolling lane chevrons: the "lane" in Echo Lane.
  ctx.strokeStyle = C.lane;
  ctx.lineWidth = 3;
  const shift = reducedMotion ? 60 : (clockMs / 40) % 120;
  for (let x = -240 + shift; x < ARENA_W + 240; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 90, ARENA_H / 2);
    ctx.lineTo(x, ARENA_H);
    ctx.stroke();
  }
  ctx.restore();
  roundRect(ctx, 0, 0, ARENA_W, ARENA_H, 28);
  ctx.strokeStyle = C.arenaEdge;
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawDot(ctx: CanvasRenderingContext2D, p: Vec, r: number, pulse = 0) {
  const glowR = r * 2.4;
  const g = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, glowR);
  g.addColorStop(0, C.glow);
  g.addColorStop(1, 'rgba(79, 220, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + pulse, 0, Math.PI * 2);
  ctx.fillStyle = C.dot;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = C.dotEdge;
  ctx.stroke();
  // Small inner chevron so the dot reads as a "signal", same on every dot.
  ctx.beginPath();
  ctx.moveTo(p.x - r * 0.3, p.y - r * 0.35);
  ctx.lineTo(p.x + r * 0.25, p.y);
  ctx.lineTo(p.x - r * 0.3, p.y + r * 0.35);
  ctx.strokeStyle = '#0b4a63';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawRing(ctx: CanvasRenderingContext2D, p: Vec, r: number, color: string, width = 6) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = C.text, align: CanvasTextAlign = 'center') {
  ctx.font = `700 ${size}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawIdleDots(ctx: CanvasRenderingContext2D, clockMs: number, r: number) {
  const t = clockMs / 1000;
  for (let i = 0; i < 6; i++) {
    const p = {
      x: ARENA_W / 2 + Math.sin(t * (0.35 + i * 0.07) + i * 1.7) * (ARENA_W * 0.38),
      y: ARENA_H / 2 + Math.cos(t * (0.45 + i * 0.05) + i * 0.9) * (ARENA_H * 0.34),
    };
    drawDot(ctx, p, r);
  }
}

function drawHud(ctx: CanvasRenderingContext2D, app: BoothApp) {
  const e = app.engine;
  if (!e) return;
  const y = -HUD_H / 2;
  const s = e.summary();
  if (e.mode === 'practice') {
    label(ctx, 'PRACTICE ROUND', 0, y, 34, C.cue, 'left');
  } else {
    label(ctx, `SCORE ${s.score}`, 0, y, 34, C.text, 'left');
    // Session time bar.
    const frac = e.remainingMs / e.cfg.sessionMs;
    const bw = 560;
    const bx = ARENA_W / 2 - bw / 2;
    roundRect(ctx, bx, y - 10, bw, 20, 10);
    ctx.fillStyle = '#16223a';
    ctx.fill();
    roundRect(ctx, bx, y - 10, Math.max(20, bw * frac), 20, 10);
    ctx.fillStyle = frac < 0.2 ? C.bad : C.dotEdge;
    ctx.fill();
    label(ctx, `${Math.ceil(e.remainingMs / 1000)}s`, bx + bw + 20, y, 28, C.dim, 'left');
  }
  label(ctx, `SPEED x${e.speed.toFixed(2)}  ·  ROUND ${e.round}`, ARENA_W, y, 28, C.dim, 'right');
}

/** Number of correct picks in a row, ending with the latest one. */
export function currentStreak(e: RoundEngine): number {
  let n = 0;
  for (let i = e.outcomes.length - 1; i >= 0 && e.outcomes[i].correct; i--) n++;
  return n;
}

/** Sideways shake (arena units) after a miss; 0 otherwise or with reduced motion. */
export function missShake(e: RoundEngine | null, reducedMotion: boolean): number {
  if (!e || reducedMotion || e.phase !== 'replay' || !e.lastOutcome || e.lastOutcome.correct) return 0;
  const left = 1 - e.replayProgress;
  return Math.sin(e.phaseMs / 16) * 12 * left * left;
}

function drawCheck(ctx: CanvasRenderingContext2D, p: Vec, size: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(p.x - size * 0.5, p.y);
  ctx.lineTo(p.x - size * 0.12, p.y + size * 0.38);
  ctx.lineTo(p.x + size * 0.55, p.y - size * 0.4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawRound(ctx: CanvasRenderingContext2D, e: RoundEngine, opts: DrawOptions, prompt = true) {
  const r = e.cfg.dotRadius;
  const plan = e.plan;
  const pos = e.dotPositions();
  const target = plan.paths[plan.targetId].points;

  if (e.phase === 'shuffle') {
    // Identical comet tails on every dot (fair: same for all).
    const u = e.phaseMs / e.cfg.shuffleMs;
    ctx.lineCap = 'round';
    for (const path of plan.paths) {
      for (let k = 1; k <= 5; k++) {
        const a = positionOnPath(path.points, u - k * 0.012);
        ctx.beginPath();
        ctx.arc(a.x, a.y, r * (1 - k * 0.15), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(79, 220, 255, ${0.16 - k * 0.025})`;
        ctx.fill();
      }
    }
  }

  if (e.phase === 'replay') {
    // Replay the original dot's path over replayMs.
    const pts = samplePath(target, 80);
    const upto = Math.max(1, Math.round(pts.length * e.replayProgress));
    ctx.beginPath();
    pts.slice(0, upto).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = C.cue;
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    const head = positionOnPath(target, e.replayProgress);
    drawRing(ctx, head, r + 10, C.cue, 5);
  }

  const pulse = e.phase === 'guess' ? Math.sin(e.phaseMs / 120) * 2 : 0;
  pos.forEach((p) => drawDot(ctx, p, r, pulse));

  if (e.phase === 'cue') {
    const t = e.phaseMs / e.cfg.cueMs;
    const p = pos[plan.targetId];
    drawRing(ctx, p, r + 16 + Math.sin(t * Math.PI * 4) * 4, C.cue, 7);
    label(ctx, 'TRACK THIS ONE', p.x, p.y - r - 46, 30, C.cue);
  }

  if (e.phase === 'guess' && prompt) {
    label(ctx, 'Which one is the original?', ARENA_W / 2, 50, 38, C.text);
    const left = 1 - e.phaseMs / e.cfg.guessTimeoutMs;
    ctx.fillStyle = C.cue;
    ctx.fillRect(ARENA_W / 2 - 200, 80, 400 * Math.max(0, left), 6);
  }

  if (e.phase === 'replay' && e.lastOutcome) {
    const o = e.lastOutcome;
    const final = pos[plan.targetId];
    const t = e.replayProgress;
    const fade = 1 - t;
    if (o.correct && !opts.reducedMotion) {
      // Shockwave plus a ring of sparks: fixed angles, so rendering stays deterministic.
      drawRing(ctx, final, r + 18 + t * 90, `rgba(77, 255, 154, ${0.8 * fade})`, 2 + 6 * fade);
      const out = 1 - fade * fade;
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + e.round * 0.7;
        const d0 = r + 24 + out * 110;
        const d1 = d0 + 18 * fade + 4;
        ctx.beginPath();
        ctx.moveTo(final.x + Math.cos(a) * d0, final.y + Math.sin(a) * d0);
        ctx.lineTo(final.x + Math.cos(a) * d1, final.y + Math.sin(a) * d1);
        ctx.strokeStyle = `rgba(77, 255, 154, ${fade})`;
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    }
    if (!o.correct) {
      // Red edge flash: the whole arena says "miss", not just one dot.
      roundRect(ctx, 0, 0, ARENA_W, ARENA_H, 28);
      ctx.strokeStyle = `rgba(255, 90, 110, ${0.85 * fade})`;
      ctx.lineWidth = 16;
      ctx.stroke();
    }
    drawRing(ctx, final, r + 18, C.good, 7);
    if (o.correct) {
      // Solid green badge with a check: shape, not only colour, says "right".
      ctx.beginPath();
      ctx.arc(final.x, final.y, r + 2, 0, Math.PI * 2);
      ctx.fillStyle = C.good;
      ctx.fill();
      drawCheck(ctx, final, r * 0.9, '#04121c');
    }
    if (e.pickedId !== null && !o.correct) {
      const pk = pos[e.pickedId];
      drawRing(ctx, pk, r + 18, C.bad, 7);
      ctx.beginPath();
      ctx.moveTo(pk.x - 14, pk.y - 14);
      ctx.lineTo(pk.x + 14, pk.y + 14);
      ctx.moveTo(pk.x + 14, pk.y - 14);
      ctx.lineTo(pk.x - 14, pk.y + 14);
      ctx.strokeStyle = C.bad;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    const msg = o.correct ? `+${o.points}` : o.reason === 'timeout' ? `Too slow  ${o.points}` : `Missed  ${o.points}`;
    const pop = opts.reducedMotion ? 1 : 1 + 0.4 * fade * fade;
    const streak = o.correct ? currentStreak(e) : 0;
    const ly = Math.max(streak >= 2 ? 84 : 40, final.y - r - 60);
    label(ctx, msg, final.x, ly, 40 * pop, o.correct ? C.good : C.bad);
    if (streak >= 2) label(ctx, `STREAK x${streak}`, final.x, ly - 44, 26, C.cue);
  }
}

/** Attract-screen demo: one practice round that plays itself, with a big caption. */
export function drawDemo(ctx: CanvasRenderingContext2D, vp: Viewport, demo: RoundEngine | null, clockMs: number, opts: DrawOptions): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, vp.cssW * vp.dpr, vp.cssH * vp.dpr);
  ctx.setTransform(vp.dpr * vp.scale, 0, 0, vp.dpr * vp.scale, vp.dpr * vp.offsetX, vp.dpr * vp.offsetY);
  drawArena(ctx, clockMs, opts.reducedMotion);
  if (!demo || demo.phase === 'done') return;
  drawRound(ctx, demo, opts, false);
  const caption =
    demo.phase === 'cue' ? '1 · WATCH THE RING' : demo.phase === 'shuffle' ? '2 · DOTS CROSS PATHS' : '3 · TAP THE ORIGINAL';
  label(ctx, caption, ARENA_W / 2, ARENA_H - 70, 72, demo.phase === 'shuffle' ? C.text : C.cue);
}

export function drawFrame(ctx: CanvasRenderingContext2D, vp: Viewport, app: BoothApp, opts: DrawOptions = { reducedMotion: false }): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, vp.cssW * vp.dpr, vp.cssH * vp.dpr);
  const playing = app.screen === 'playing' && app.engine;
  const shake = playing ? missShake(app.engine, opts.reducedMotion) : 0;
  ctx.setTransform(vp.dpr * vp.scale, 0, 0, vp.dpr * vp.scale, vp.dpr * (vp.offsetX + shake * vp.scale), vp.dpr * vp.offsetY);
  drawArena(ctx, app.clockMs, opts.reducedMotion);
  if (playing) {
    drawHud(ctx, app);
    drawRound(ctx, app.engine!, opts);
  } else {
    drawIdleDots(ctx, app.clockMs, 24);
  }
}
