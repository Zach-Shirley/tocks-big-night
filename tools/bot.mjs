// The automatic player. It reads the same stage as a person, aims to press on the beat, and misses by a random
// amount each time (a normal curve, sd in milliseconds). When flying or sliding it steers by eye with a delay.
import { TPB, start, step, press as doPress, release as doRelease } from '../src/sim.js';
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());

export function wayAt(pts, b) { let i = 0; while (i < pts.length - 1 && pts[i + 1][0] <= b) i++; const p = pts[i], q = pts[i + 1]; if (!q) return p[1]; return p[1] + (q[1] - p[1]) * (b - p[0]) / (q[0] - p[0]); }

function lastTurn(L, c, at) { const T = c.turns ||= L.taps.filter(k => k.b >= c.beat && k.b < c.beat + c.len && (k.k === 'slide' || k.k === 'let')); let n; for (const k of T) { if (k.b > at + 1e-9) break; n = k; } return n; }

// opts: sd (ms), seed, shift {tap index: ms}, roses: also take the optional jumps, from/until in ticks, log
export function run(L, { onPress = null, sd = 0, seed = 1, shift = {}, roses = false, log = null, state = null, until = 1e9 } = {}) {
  const press = s => { doPress(s); onPress?.(s.t, 1); }, release = s => { doRelease(s); onPress?.(s.t, 0); };
  const r = rng(seed), ms = 60000 / L.bpm / TPB, s = state || start(L), ev = [];
  const taps = L.taps.slice(); if (roses) for (const o of L.roses) taps.push({ b: o.b, k: 'jump', up: .3 }); taps.sort((a, b) => a.b - b.b);
  taps.forEach((k, i) => { if (k.k === 'let' || k.k === 'slide') return; const t = Math.max(1, Math.round(k.b * TPB + (normal(r) * sd + (shift[i] || 0)) / ms)); ev.push([t, 1], [Math.round(t + (k.up || .2) * TPB), 0]); });
  ev.sort((a, b) => a[0] - b[0]); let e = 0; while (e < ev.length && ev[e][0] < s.t) e++; let was = s.mode, noise = 0, next = 0, seen = [], last = 0; const lag = Math.round(sd ? 30 / ms : 0);
  while (!s.dead && !s.done && s.t < until) {
    const c = L.secs[s.sec], b = s.t / TPB; if (s.mode !== was) { if (was === 'fly' || was === 'slide') release(s); was = s.mode; }
    while (e < ev.length && ev[e][0] <= s.t) { if (s.mode === 'hop' || s.mode === 'flip') ev[e][1] ? (release(s), press(s)) : release(s); e++; }
    if (s.mode === 'fly' || s.mode === 'slide') {
      if (s.t >= next) { noise = normal(r) * sd / ms; next = s.t + 30; }
      let want;
      if (s.mode === 'slide') { const at = b + (noise / TPB), n = lastTurn(L, c, at); const err = s.y - wayAt(c.way, b), tol = .28;
        const flat = !n; want = flat ? false : n.k === 'slide'; if (!flat) { if (err > tol && s.hold) want = false; if (err < -tol) want = true; } }
      else { const P = c.pts.map(p => p[1] === null ? [p[0], L.secs[s.sec - 1].g > 0 ? 1 : c.ceil - 1] : p), P2 = [...P, [c.beat + c.len, P.at(-1)[1]]], look = .16, y = s.y + s.vy * look; want = y < wayAt(P2, Math.min(b + look + noise / TPB * .5, c.beat + c.len)); }
      if (want !== s.hold && s.t - last > lag) { want ? press(s) : release(s); last = s.t; }
    }
    step(L, s); if (log) log(s);
  }
  return s;
}
