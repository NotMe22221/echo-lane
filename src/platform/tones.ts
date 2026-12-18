/**
 * Optional generated tones (Web Audio oscillators). No audio files, so there
 * is nothing to license. Muted state is remembered per browser.
 */
export type ToneKind = 'cue' | 'go' | 'freeze' | 'correct' | 'wrong' | 'end';

const NOTES: Record<ToneKind, Array<[freqHz: number, startS: number, durS: number]>> = {
  cue: [[660, 0, 0.09], [880, 0.1, 0.12]],
  go: [[520, 0, 0.06]],
  freeze: [[300, 0, 0.08]],
  correct: [[660, 0, 0.08], [880, 0.08, 0.08], [1175, 0.16, 0.14]],
  wrong: [[180, 0, 0.22]],
  end: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1046, 0.36, 0.25]],
};

export class Tones {
  private ctx: AudioContext | null = null;
  enabled: boolean;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  /** Must be called from a user gesture (browsers block audio until then). */
  unlock(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  play(kind: ToneKind): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.01;
    for (const [freq, start, dur] of NOTES[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'wrong' ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + start);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.02);
    }
  }
}
