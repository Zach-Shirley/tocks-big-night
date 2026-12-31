// How close each jump was to the beat. It only watches: nothing in here changes a run. No page code.
import { TPB, EV } from './sim.js';
export const PERFECT = 35, GOOD = 75;                                    // milliseconds either side of the beat
export const TIERS = [8, 20, 40];                                        // jumps in time, in a row, that light the stage up
const WINDOW = .5 * TPB, KIND = { jump: 1, bell: 1, flip: 1 };
export const starsFor = p => p >= 90 ? 3 : p >= 75 ? 2 : p >= 60 ? 1 : 0;

export class Judge {
  constructor(L) { this.L = L; this.ms = 60000 / L.bpm / TPB; this.taps = L.taps.filter(k => KIND[k.k]).map(k => ({ b: k.b, t: Math.round(k.b * TPB), k: k.k, g: null })); this.reset(0); }
  reset(t) { this.i = 0; while (this.taps[this.i] && this.taps[this.i].t < t) this.i++; for (let i = this.i; i < this.taps.length; i++) this.taps[i].g = null; this.streak = 0; this.top = 0; this.last = null; this.lastT = -999; }
  // Call after every step. Returns the verdict on a jump made in it, if there was one worth judging.
  see(s) {
    const T = this.taps; while (T[this.i] && T[this.i].t < s.t - WINDOW) { if (T[this.i].g === null) this.streak = 0; this.i++; }
    if (!(s.ev & (EV.jump | EV.bell | EV.flip))) return null;
    this.lastT = s.t; this.last = null; let k = null; for (let i = this.i; i < T.length && T[i].t <= s.t + WINDOW; i++) if (T[i].g === null && (!k || Math.abs(T[i].t - s.t) < Math.abs(k.t - s.t))) k = T[i];
    if (!k) return null;                                                 // a jump of the player's own, for a rose or for fun
    const off = (s.t - k.t) * this.ms, a = Math.abs(off); k.off = off; k.g = a <= PERFECT ? 1 : a <= GOOD ? .5 : 0; this.last = k; if (k.g) this.streak++; else this.streak = 0; this.top = Math.max(this.top, this.streak);
    return { tap: k, off, g: k.g, streak: this.streak, tier: TIERS.indexOf(this.streak) + 1 };
  }
  get tier() { return TIERS.filter(n => this.streak >= n).length; }
  // Share of the whole song played in time: a perfect jump counts one, a good one half.
  percent() { return this.taps.length ? Math.round(100 * this.taps.reduce((n, k) => n + (k.g || 0), 0) / this.taps.length) : 0; }
  // After a hit: which press went wrong, and how. Null when no single press explains it.
  blame(s) {
    if (s.mode !== 'hop' && s.mode !== 'flip') return null; const near = k => k && s.t - k.t < 1.6 * TPB && k.t < s.t + WINDOW, word = { jump: 'Jump', bell: 'Ring', flip: 'Swap' };
    const missed = this.taps.find(k => k.g === null && near(k) && k.t <= s.t); if (missed) return { ...at(this.L, missed, s), say: `${word[missed.k]} here`, tap: missed };
    const k = this.last; if (near(k) && k.g < 1 && Math.abs(k.off) > PERFECT) return { ...at(this.L, k, s), say: k.off < 0 ? `${word[k.k]} here, later` : `${word[k.k]} here, sooner`, tap: k };
    const next = this.taps.find(k => k.g === null && k.t > s.t && k.t - s.t < TPB); if (next && s.t - this.lastT < 1.2 * TPB) return { ...at(this.L, next, s), say: `Wait, then ${word[next.k].toLowerCase()} here`, tap: next };
    return null;
  }
}
// Where on the stage a press belongs: the surface Tock stands on there, or the bell itself.
export function at(L, k, s) {
  const x = L.X(k.b); let sec = L.secs.length - 1; while (sec && L.secs[sec].beat > k.b + 1e-9) sec--; const c = L.secs[sec]; if (k.k === 'bell') { const b = L.bells.find(b => Math.abs(b.x - x) < .1); if (b) return { x, y: b.y, g: b.g, air: true }; }
  let g = c.g; if (c.mode === 'flip') { g = 1; for (const o of L.taps) if (o.k === 'flip' && o.b >= c.beat && o.b < k.b - 1e-9) g = -g; }
  const over = L.blocks.filter(b => b.x0 <= x + .05 && b.x1 >= x - .05), y = g > 0 ? Math.max(...over.filter(b => b.y0 < 5).map(b => b.y1), 0) : Math.min(...over.filter(b => b.y1 > 3.5).map(b => b.y0), c.ceil); return { x, y, g, air: false };
}
