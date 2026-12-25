// Instruments worked out from simple physical models. No recordings are used.
export const SR = 44100, hz = m => 440 * 2 ** ((m - 69) / 12);
let sd = 7; export const rnd = () => ((sd = Math.imul(sd, 1103515245) + 12345 | 0) >>> 8 & 0xffff) / 65536;
const cache = new Map(), memo = (k, f) => cache.get(k) || (cache.set(k, f()), cache.get(k));
const fade = (o, n = 1500) => { for (let i = 0; i < n && i < o.length; i++) o[o.length - 1 - i] *= i / n; return o; };

// Plucked string: noise going round a loop that dulls a little on every trip.
export const pluck = (m, len = 1.8, bright = .5, damp = .996) => memo(`p${m},${len},${bright},${damp}`, () => {
  const n = SR * len | 0, o = new Float32Array(n), P = SR / hz(m) - .5, N = Math.floor(P - .1), fr = P - N, d = new Float32Array(N), e = new Float32Array(N); let lp = 0;
  for (let i = 0; i < N; i++) { lp += ((rnd() * 2 - 1) - lp) * bright; e[i] = lp; } const pos = Math.max(1, N * .17 | 0); for (let i = 0; i < N; i++) d[i] = e[i] - e[(i + pos) % N] * .85;
  const c = (1 - fr) / (1 + fr); let z = 0, ap = 0, xp = 0; for (let i = 0; i < n; i++) { const k = i % N, x = d[k], a = (x + z) * .5 * damp; z = x; const y = c * a + xp - c * ap; xp = a; ap = y; d[k] = y; o[i] = x; }
  let pk = 0; for (const v of o) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < n; i++) o[i] /= pk; return fade(o, 3000); });

// Struck bars and glass: a few ringing tones at the object's natural ratios, plus the knock of the mallet.
const BAR = { marimba: [[1, 1, .38], [3.93, .3, .11], [9.6, .1, .05]], glass: [[1, 1, 1.3], [2.76, .3, .6], [5.4, .14, .3], [8.9, .06, .15]], musicbox: [[1, 1, .9], [2, .18, .5], [5.4, .3, .25], [6.27, .12, .18], [11, .08, .06]], wood: [[1, 1, .05], [2.6, .6, .03], [4.1, .3, .02]], kalimba: [[1, 1, .7], [5.4, .16, .1], [2.01, .12, .4]] };
export const bar = (kind, m, len = 1.6) => memo(kind + m + ',' + len, () => { const n = SR * len | 0, o = new Float32Array(n), f = hz(m);
  for (const [r, a, d] of BAR[kind]) { if (f * r > 15000) continue; const w = 2 * Math.PI * f * r / SR, k = Math.exp(-1 / (SR * d * (60 / m) ** 1.2)); let e = a; for (let i = 0; i < n; i++) { o[i] += Math.sin(w * i) * e; e *= k; } }
  let l = 0; for (let i = 0; i < 500; i++) { l += ((rnd() * 2 - 1) - l) * .35; o[i] += l * .35 * (1 - i / 500) ** 2; } for (let i = 0; i < 24; i++) o[i] *= i / 24; return fade(o); });

// Bowed, blown and piped sounds: one drawn wave read at the right speed. It moves between a dull and a bright version, with several players slightly apart.
const table = (key, amp, top) => memo('t' + key + top, () => { const t = new Float32Array(2049); let s = 0; for (let h = 1; h <= top; h++) { const a = amp(h); if (!a) continue; s += a; for (let i = 0; i < 2049; i++) t[i] += Math.sin(2 * Math.PI * h * i / 2048 + h * h * .7) * a; } let pk = 0; for (const v of t) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < 2049; i++) t[i] /= pk; return t; });
const VOICE = {
  strings: { dull: h => h ** -1.9, bright: h => h ** -1.05 * (h > 5 && h < 10 ? 1.3 : 1), n: 5, det: .11, vib: .1, rate: 5.4, att: .07, rel: .16, br: .55, air: .012 },
  spic: { dull: h => h ** -1.7, bright: h => h ** -.95, n: 3, det: .09, vib: 0, rate: 5, att: .012, rel: .07, br: .9, fall: .11, air: .05 },
  brass: { dull: h => h ** -1.9, bright: h => h ** -.75 * Math.exp(-h / 14), n: 2, det: .05, vib: .05, rate: 5.1, att: .035, rel: .08, br: .75, fall: .5, scoop: .5, air: .006 },
  stab: { dull: h => h ** -1.7, bright: h => h ** -.62 * Math.exp(-h / 16), n: 3, det: .07, vib: 0, rate: 5, att: .014, rel: .09, br: 1, fall: .16, scoop: .3, air: .01 },
  organ: { dull: h => ({ 1: 1, 2: .7, 3: .3, 4: .45, 6: .18, 8: .25 })[h] || 0, bright: h => ({ 1: 1, 2: .8, 3: .5, 4: .6, 6: .4, 8: .42, 12: .16, 16: .12 })[h] || 0, n: 3, det: .035, vib: .02, rate: 6, att: .018, rel: .07, br: .6, air: .01 },
  accordion: { dull: h => (h % 2 ? 1 : .5) * h ** -1.1, bright: h => (h % 2 ? 1 : .6) * h ** -.8, n: 3, det: .13, vib: 0, rate: 5, att: .03, rel: .06, br: .5, air: .008 },
};
export const play = (kind, m, len, power = 1) => memo(`v${kind}${m},${len.toFixed(3)},${power}`, () => {
  const v = VOICE[kind], n = (len + v.rel) * SR | 0, o = new Float32Array(n), f = hz(m), top = Math.max(1, Math.min(40, Math.floor(13000 / f))), A = table(kind + 'a', v.dull, top), B = table(kind + 'b', v.bright, top);
  for (let p = 0; p < v.n; p++) { let ph = rnd() * 2048; const det = v.n > 1 ? (p / (v.n - 1) * 2 - 1) * v.det : 0, vp = rnd() * 6, vr = v.rate * (.93 + rnd() * .14), late = rnd() * .008 * SR | 0;
    for (let i = late; i < n; i++) { const t = (i - late) / SR; if (!(i & 15) || i === late) { const vb = v.vib * Math.min(1, Math.max(0, (t - .15) * 4)) * Math.sin(2 * Math.PI * vr * t + vp), sc = v.scoop ? -v.scoop * Math.exp(-t / .018) : 0; var inc = f * 2 ** ((det + vb + sc) / 12) * 2048 / SR; }
      const e = Math.min(1, t / v.att) * (t > len ? Math.max(0, 1 - (t - len) / v.rel) : 1) * (v.fall ? .25 + .75 * Math.exp(-t / v.fall) : 1), b = Math.min(1, v.br * power * e); ph += inc; if (ph >= 2048) ph -= 2048; const k = ph | 0, fr = ph - k; const a = A[k] + (A[k + 1] - A[k]) * fr, c = B[k] + (B[k + 1] - B[k]) * fr; o[i] += (a + (c - a) * b) * e / v.n; } }
  if (v.air) { let l = 0, h = 0; for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1; l += (w - l) * .4; h += (l - h) * .05; o[i] += (l - h) * v.air * Math.min(1, i / (v.att * SR)) * Math.max(0, 1 - i / n); } } return fade(o, 400); });

const noise = (len, f0, f1, dec, q = .7, att = 0) => { const n = SR * len | 0, o = new Float32Array(n); let l = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / n, f = 2 * Math.sin(Math.PI * Math.min(.22, f0 * (f1 / f0) ** t / SR)), h = rnd() * 2 - 1 - l - q * b; b += f * h; l += f * b; o[i] = b * Math.exp(-i / SR / dec) * (att ? Math.min(1, i / SR / att) : 1); } return fade(o, 300); };
const thump = (f0, f1, dec, len = .4, sw = 34) => { const n = SR * len | 0, o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / SR; p += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t * sw)) / SR; o[i] = Math.sin(p) * Math.exp(-t / dec) * Math.min(1, i / 40); } return fade(o, 800); };
const sum = (...p) => { const o = new Float32Array(Math.max(...p.map(([b, , t = 0]) => b.length + (t * SR | 0)))); for (const [b, g, t = 0] of p) { const s = t * SR | 0; for (let i = 0; i < b.length; i++) o[i + s] += b[i] * g; } return o; };
const metal = (len, dec, lo) => { const n = SR * len | 0, o = new Float32Array(n), F = [205, 304, 369, 522, 540, 800, 1231, 1493].map(f => f * 2.3); let l = 0, h = 0; for (let i = 0; i < n; i++) { let v = 0; for (const f of F) v += (i * f / SR) % 1 < .5 ? 1 : -1; v = v / 8 + (rnd() * 2 - 1) * .8; l += (v - l) * lo; o[i] = (v - l) * Math.exp(-i / SR / dec); } return fade(o, 600); };
export const DRUM = {
  kick: sum([thump(150, 47, .16), 1], [noise(.02, 3000, 1500, .006), .5]), soft: sum([thump(105, 50, .12), 1], [noise(.03, 900, 400, .01), .2]),
  snare: sum([thump(230, 175, .07, .2), .55], [noise(.24, 5200, 3400, .075, 1.1), 1.1], [noise(.03, 1800, 1500, .012), .5]), brush: noise(.22, 3600, 2600, .06, .9, .008),
  clap: sum(...[0, .011, .022].map(t => [noise(.03, 1500, 1300, .009, .5), .8, t]), [noise(.2, 1600, 1200, .06, .6), .9, .028]),
  hat: metal(.09, .022, .5), open: metal(.32, .1, .5), shake: noise(.07, 8200, 9000, .018, 1, .008), crash: sum([metal(2.4, .62, .32), .7], [noise(2.2, 7000, 4200, .5, 1.2), .35]), ride: metal(.6, .2, .6),
  tomH: thump(215, 128, .17, .5, 22), tomM: thump(165, 94, .2, .55, 22), tomL: thump(122, 68, .24, .6, 22), block: bar('wood', 84, .2), blockL: bar('wood', 77, .2), tick: sum([bar('wood', 98, .1), .6], [noise(.012, 6000, 5000, .004), .5]),
  swell: (() => { const o = noise(1.8, 1600, 7000, 9, 1.1); for (let i = 0; i < o.length; i++) o[i] *= (i / o.length) ** 2.6; return fade(o, 500); })(),
};
export const timp = m => memo('timp' + m, () => { const n = SR * 1.6 | 0, o = new Float32Array(n), f = hz(m); for (const [r, a, d] of [[1, 1, .55], [1.5, .5, .4], [1.99, .35, .3], [2.44, .2, .2], [.6, .3, .1]]) { const w = 2 * Math.PI * f * r / SR; for (let i = 0; i < n; i++) o[i] += Math.sin(w * i * (1 + .012 * Math.exp(-i / 3000))) * a * Math.exp(-i / SR / d); } const k = noise(.05, 700, 300, .015); for (let i = 0; i < k.length; i++) o[i] += k[i]; return fade(o); });
export { noise, thump, sum };

export class Mix {
  constructor(sec) { this.n = Math.ceil(sec * SR); for (const k of ['l', 'r', 'dl', 'dr', 'sl', 'sr']) this[k] = new Float32Array(this.n); this.kicks = []; }
  add(buf, t, g, pan = 0, send = .2, drum = false) { const s = Math.round(t * SR), a = Math.cos((pan + 1) * Math.PI / 4) * g * 1.414, b = Math.sin((pan + 1) * Math.PI / 4) * g * 1.414, L = drum ? this.dl : this.l, R = drum ? this.dr : this.r, m = Math.min(buf.length, this.n - s); for (let i = Math.max(0, -s); i < m; i++) { const v = buf[i], k = s + i; L[k] += v * a; R[k] += v * b; this.sl[k] += v * a * send; this.sr[k] += v * b * send; } }
  finish({ room = 1, fb = .8, wet = .5, duck = .3 } = {}) {
    const verb = (src, off) => { const o = new Float32Array(this.n), T = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map(v => Math.round((v + off) * room * 1.5)), pre = .018 * SR | 0;
      for (const N of T) { const d = new Float32Array(N); let lp = 0; for (let i = 0, k = 0; i < this.n; i++) { const y = d[k]; lp += (y - lp) * .55; d[k] = (i >= pre ? src[i - pre] : 0) + lp * fb; o[i] += y; if (++k === N) k = 0; } }
      for (const N of [556, 441, 341].map(v => v + off)) { const d = new Float32Array(N); for (let i = 0, k = 0; i < this.n; i++) { const y = d[k], x = o[i]; d[k] = x + y * .5; o[i] = y - x * .5; if (++k === N) k = 0; } } return o; };
    const a = verb(this.sl, 0), b = verb(this.sr, 23), g = new Float32Array(this.n).fill(1); for (const t of this.kicks) { const s = t * SR | 0; for (let i = 0; i < SR * .4 && s + i < this.n; i++) if (s + i >= 0) g[s + i] = Math.min(g[s + i], 1 - duck * Math.min(1, i / 200) * Math.exp(-i / SR / .1)); }
    let pk = 0; for (let i = 0; i < this.n; i++) { this.l[i] = (this.l[i] + a[i] * wet * .2) * g[i] + this.dl[i]; this.r[i] = (this.r[i] + b[i] * wet * .2) * g[i] + this.dr[i]; }
    // gentle glue: push the loud parts into a soft limit
    let e = 0; for (let i = 0; i < this.n; i++) { const v = Math.max(Math.abs(this.l[i]), Math.abs(this.r[i])); e += (v - e) * (v > e ? .02 : .00012); const c = e > .7 ? (.7 + (e - .7) * .45) / e : 1; this.l[i] = Math.tanh(this.l[i] * c * 1.1); this.r[i] = Math.tanh(this.r[i] * c * 1.1); pk = Math.max(pk, Math.abs(this.l[i]), Math.abs(this.r[i])); }
    for (let i = 0; i < this.n; i++) { this.l[i] *= .9 / pk; this.r[i] *= .9 / pk; }
  }
}
