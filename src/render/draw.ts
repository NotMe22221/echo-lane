import type { BoothApp } from '../app';
import { ARENA_H, ARENA_W } from '../core/config';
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

export interface Viewport {
  scale: number;
  offsetX: number;
  offsetY: number;
  dpr: number;
  cssW: number;
  cssH: number;
}

/** Fit the arena (plus a HUD strip above it) into the CSS size, letterboxed. */
export function computeViewport(cssW: number, cssH: number, dpr: number): Viewport {
  const scale = Math.max(0.05, Math.min(cssW / (ARENA_W + 40), cssH / (ARENA_H + HUD_H + 40)));
  const offsetX = (cssW - ARENA_W * scale) / 2;
  const offsetY = (cssH - (ARENA_H + HUD_H) * scale) / 2 + HUD_H * scale;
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

function drawArena(ctx: CanvasRenderingContext2D, clockMs: number) {
  roundRect(ctx, 0, 0, ARENA_W, ARENA_H, 28);
  ctx.fillStyle = C.arena;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Slow-scrolling lane chevrons: the "lane" in Echo Lane.
  ctx.strokeStyle = C.lane;
  ctx.lineWidth = 3;
  const shift = (clockMs / 40) % 120;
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

function drawPlaying(ctx: CanvasRenderingContext2D, app: BoothApp) {
  const e = app.engine!;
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

  if (e.phase === 'guess') {
    label(ctx, 'Which one is the original?', ARENA_W / 2, 50, 38, C.text);
    const left = 1 - e.phaseMs / e.cfg.guessTimeoutMs;
    ctx.fillStyle = C.cue;
    ctx.fillRect(ARENA_W / 2 - 200, 80, 400 * Math.max(0, left), 6);
  }

  if (e.phase === 'replay' && e.lastOutcome) {
    const o = e.lastOutcome;
    const final = pos[plan.targetId];
    drawRing(ctx, final, r + 18, C.good, 7);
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
    label(ctx, msg, final.x, final.y - r - 50, 40, o.correct ? C.good : C.bad);
  }
}

export function drawFrame(ctx: CanvasRenderingContext2D, vp: Viewport, app: BoothApp): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, vp.cssW * vp.dpr, vp.cssH * vp.dpr);
  ctx.setTransform(vp.dpr * vp.scale, 0, 0, vp.dpr * vp.scale, vp.dpr * vp.offsetX, vp.dpr * vp.offsetY);
  drawArena(ctx, app.clockMs);
  if (app.screen === 'playing' && app.engine) {
    drawHud(ctx, app);
    drawPlaying(ctx, app);
  } else {
    drawIdleDots(ctx, app.clockMs, 24);
  }
}
