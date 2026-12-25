// Turns the written charts in levels.js into a stage. Each character is one step of time, and says what the player
// does then; the builder works out where the scenery must stand so that acting exactly on that beat is right.
import { TPB, HALF, JUMP, SMALL, PAD, FLIP_V } from './sim.js';
const T = b => Math.round(b * TPB);

export function build(def) {
  const L = { id: def.id, bpm: def.bpm, meter: def.meter || 4, secs: [], blocks: [], hazards: [], bells: [], pads: [], roses: [], arches: [], ribbon: {}, taps: [], path: [], marks: [] };
  let beat = 0, x = 0;
  for (const s of def.secs) {
    const step = s.step || .5, chart = s.chart.replace(/[|\s]/g, ''), len = chart.length * step;
    const c = { mode: s.mode, g: s.g || 1, small: !!s.small, speed: s.speed || def.speed, ceil: s.ceil || (s.mode === 'flip' ? 5 : s.mode === 'fly' || s.mode === 'slide' ? 10 : s.g < 0 ? 7 : 0), t0: T(beat), x0: x, beat, len, step, chart, gap: s.gap, part: s.part, look: s.look };
    if (len % L.meter) throw Error(`${def.id} section ${L.secs.length} is ${len} beats, not whole bars`);
    L.secs.push(c); beat += len; x += len * c.speed;
  }
  L.beats = beat; L.ticks = T(beat); L.len = x;
  const X = b => { let i = L.secs.length - 1; while (i && L.secs[i].beat > b + 1e-9) i--; const c = L.secs[i]; return c.x0 + (b - c.beat) * c.speed; };
  L.X = X;
  const tap = (b, k, up) => L.taps.push({ b, k, up });
  const block = (a, b, y0, y1, k = 'stage') => { if (b - a > .02) L.blocks.push({ x0: a, x1: b, y0, y1, k }); };
  const floorGaps = [], ceilGaps = [];
  const tack = (px, y, g, small, k = 'tack') => { const hh = small ? .35 : .7, w = small ? .11 : .18; L.hazards.push({ k, x: px, y, g, small, w, y0: g > 0 ? y : y - hh, y1: g > 0 ? y + hh : y }); };
  const cym = (px, y, r) => L.hazards.push({ k: 'cym', x: px, y, r: r * .8, R: r });

  L.secs.forEach((c, n) => {
    const { chart, step } = c, end = c.beat + c.len, prev = L.secs[n - 1];
    if (n && (prev.mode !== c.mode || prev.g !== c.g || prev.small !== c.small || prev.speed !== c.speed)) L.arches.push({ x: c.x0, mode: c.mode, g: c.g, small: c.small, speed: c.speed, from: prev.speed, sec: n });
    if (c.mode === 'hop') hop(c, end); else if (c.mode === 'flip') flip(c, end); else if (c.mode === 'fly') fly(c, end); else slide(c, end, n);
    if (c.ceil) L.marks.push([c.x0 + (prev && prev.ceil > c.ceil && prev.mode !== 'slide' ? 1.3 * c.speed : 0), c.x0 + c.len * c.speed, c.ceil]);
  });

  function hop(c, end) {
    const g = c.g, base = g > 0 ? 0 : c.ceil, Y = h => base + g * h, J = c.small ? SMALL : JUMP, z = c.small ? SMALL.z : 1, v = c.speed;
    const q = 4 * J.high / (J.len * J.len), rise = (u, d = J.len) => q * u * (d - u);        // height after u beats
    const fall = (h, d = J.len) => (d + Math.sqrt(d * d + 4 * h / q)) / 2;                       // time to come down to h below take-off
    let h = 0, from = c.beat, air = null;                                                       // height we stand at, since when
    const lay = to => { if (h > 0) block(X(from), X(to), Math.min(Y(0), Y(h)), Math.max(Y(0), Y(h)), 'box'); };
    const pit = (a, b) => (g > 0 ? floorGaps : ceilGaps).push([X(a), X(b)]);
    const gap = (a, b, nh) => { lay(a); pit(a, b); from = b; h = nh; };
    const settle = t => { if (air && t + 1e-9 >= air.land) { if (air.gap) gap((air.start ?? air.t0) + .2, air.land - .22, air.nh); air = null; } };
    [...c.chart].forEach((ch, i) => {
      const t = c.beat + i * c.step; if (ch === '.') return; settle(t + .001);
      const L1 = J.len, mid = t + L1 / 2, need = () => { if (air) throw Error(`${def.id}: '${ch}' at beat ${t} (section beat ${t - c.beat}) but still in the air until ${air.land}`); };
      const jump = land => { need(); tap(t, 'jump', L1 * .45); air = { t0: t, y: h, d: L1, land: land || t + L1, nh: h }; };
      if ('1234'.includes(ch)) { jump(); const k = +ch, w = c.small ? .62 : 1; for (let j = 0; j < k; j++) tack(X(mid) + (j - (k - 1) / 2) * w, Y(h), g, c.small); }
      else if (ch === 'c') { jump(); cym(X(mid), Y(h + (c.small ? .1 : .25)), c.small ? .5 : .95); }
      else if (ch === 'p') { jump(); gap(t + .17 * L1, t + .83 * L1, h); }
      else if (ch === 'P') { jump(); gap(t + .1 * L1, t + .9 * L1, h); }
      else if (ch === 'u' || ch === 'U') { const n = (ch === 'u' ? 1 : 2) * (c.small ? .5 : 1); jump(t + fall(-n)); const a = t + (ch === 'u' ? .55 : .6) * L1; lay(a); from = a; h += n; air.nh = h; }
      else if (ch === 'q') { jump(t + fall(-1)); gap(t + .17, t + .62, h + 1); }                                // over a gap, up one
      else if (ch === 'n') { const to = Math.max(0, h - 1); jump(t + fall(h - to)); gap(t + .17, t + .8, to); }   // over a gap, down one
      else if (ch === 'd' || ch === 'D') { need(); const to = ch === 'D' ? 0 : Math.max(0, h - 1), f = Math.sqrt((h - to) / q); lay(t); air = { t0: t, y: h, d: 0, land: t + f, nh: to }; from = t; h = to; }
      else if (ch === 'h') { L.hazards.push({ k: 'bag', x: X(t), y: Y(h + 1.35), g, w: .34, y0: Math.min(Y(h + 1.35), Y(h + 9)), y1: Math.max(Y(h + 1.35), Y(h + 9)) }); }
      else if (ch === 'j') { jump(); air.gap = true; }
      else if (ch === 'b') {
        if (!air) throw Error(`${def.id}: bell at ${t} but standing`); const y = air.y + rise(t - air.t0, air.d); tap(t, 'bell', L1 * .3);
        L.bells.push({ x: X(t), y: Y(y + HALF * z), g }); air = { t0: t, y, d: L1, land: t + fall(y - air.nh), nh: air.nh, gap: true, start: air.start ?? air.t0 };
      }
      else if (ch === 'o') { need(); L.pads.push({ x: X(t), y: Y(h + HALF * z), at: Y(h), g }); const d = PAD; air = { t0: t, y: h, d, land: t + d, nh: h }; gap(t + .22, t + d - .22, h); }
      else if (ch === 'O') { need(); L.pads.push({ x: X(t), y: Y(h + HALF * z), at: Y(h), g }); const l = fall(-3, PAD); lay(t + .7); air = { t0: t, y: h, d: PAD, land: t + l, nh: h + 3 }; from = t + .7; h += 3; }
      else if (ch === 'r') { L.roses.push({ x: X(t + .5), y: Y(h + JUMP.high + HALF + .1), b: t }); }
      else throw Error(`${def.id}: unknown '${ch}'`);
    });
    settle(1e9); lay(end);
  }

  function flip(c, end) {
    let side = 1, last = null; const v = c.speed, half = .5, flips = [];
    [...c.chart].forEach((ch, i) => { const t = c.beat + i * c.step; if (ch === '.') return; if (ch === 't') { tack(X(t), side > 0 ? c.ceil : 0, -side); return; } if (ch === 'r') { L.roses.push({ x: X(t), y: side > 0 ? c.ceil - .6 : .6, b: t }); return; } flips.push({ t, ch, side }); side = -side; });
    flips.forEach((f, i) => {
      tap(f.t, 'flip', .2); const next = flips[i + 1], till = Math.min(next ? next.t + .3 : end - 1, f.t + 4), a = f.t + .3, y = f.side > 0 ? 0 : c.ceil;
      if (f.ch === 'x') tack(X(f.t + half), y, f.side);
      else if (f.ch === 'X') { const n = Math.max(2, Math.floor((X(till) - X(a)) - .6)); for (let j = 0; j < n; j++) tack(X(a) + .5 + j, y, f.side); }
      else if (f.ch === 'o') (f.side > 0 ? floorGaps : ceilGaps).push([X(f.t + .2), X(Math.max(f.t + .7, till - .35))]);
      else if (f.ch === 'w') block(X(f.t + .42), X(Math.max(f.t + .8, till - .45)), f.side > 0 ? 0 : c.ceil - 2.4, f.side > 0 ? 2.4 : c.ceil, 'box');
      else if (f.ch === 'c') cym(X(f.t + half), y, 1.3);
      else throw Error(`${def.id}: unknown '${f.ch}' in flip`);
    });
    if (side < 0) throw Error(`${def.id}: flip section must end on the floor`);
  }

  function fly(c, end) {
    const gap = c.gap || 4, pts = [[c.beat, null]];
    [...c.chart].forEach((ch, i) => {
      const t = c.beat + i * c.step; if (ch === '.') return;
      if (/[0-9]/.test(ch)) { const y = +ch, w = .17; if (y - gap / 2 > .1) block(X(t - w), X(t + w), 0, y - gap / 2, 'pipe'); if (y + gap / 2 < c.ceil - .1) block(X(t - w), X(t + w), y + gap / 2, c.ceil, 'pipe'); pts.push([t, y]); }
      else if (/[A-I]/.test(ch)) { const y = ch.charCodeAt(0) - 64, near = pts.at(-1)[1] ?? 5; cym(X(t), y, 1); pts.push([t, near >= y ? y + 2.3 : y - 2.3]); }
      else if (/[a-i]/.test(ch)) pts.push([t, ch.charCodeAt(0) - 96]);                                   // a place to aim for, nothing there
      else throw Error(`${def.id}: unknown '${ch}' in fly`);
    });
    c.pts = pts;
  }

  function slide(c, end, n) {
    let y = HALF, cur = null; const v = c.speed, G = c.gap || 1.5, P = [[c.beat, y]], R = [];
    [...c.chart].forEach((ch, i) => {
      const t = c.beat + i * c.step; if (ch === '.') { P.push([t + c.step, y]); return; }
      if (ch === '^' || ch === 'v') { const u = ch === '^', q = c.step / 2; if (cur !== (u ? '/' : '\\')) L.taps.push({ b: t, k: u ? 'slide' : 'let' }); L.taps.push({ b: t + q, k: u ? 'let' : 'slide' }); P.push([t + q, y + (u ? 1 : -1) * v * q], [t + c.step, y]); cur = u ? '\\' : '/'; return; }
      const d = ch === '/' ? 1 : -1; y += d * v * c.step;
      if (y > c.ceil - .8 || y < -.01) throw Error(`${def.id}: slide leaves the stage at section beat ${t - c.beat} (y ${y.toFixed(2)})`);
      if (ch !== cur) { if (d > 0) tap(t, 'slide'); else if (cur) L.taps.push({ b: t, k: 'let' }); cur = ch; } P.push([t + c.step, y]);
    });
    for (const [b, py] of P) { const e = Math.min(1, (b - c.beat) / 1.5), g = G + (1 - e) * 3; R.push([T(b), py - g, py + g]); }
    c.way = P; L.ribbon[n] = R;
  }

  // The stage floor and ceiling, with the gaps cut out.
  const cut = (a, b, gaps, f) => { gaps.sort((p, q) => p[0] - q[0]); let at = a; for (const [p, q] of gaps) { if (q <= a || p >= b) continue; f(at, Math.min(b, Math.max(at, p))); at = Math.max(at, q); } f(at, b); };
  cut(-30, x + 60, floorGaps, (a, b) => block(a, b, -12, 0));
  for (const [a, b, h] of L.marks) cut(a, b, ceilGaps.filter(q => q[0] < b && q[1] > a), (p, q) => block(p, q, h, h + 14));
  L.pits = floorGaps; L.ceilPits = ceilGaps;
  L.blocks.sort((a, b) => a.x0 - b.x0);
  for (const b of L.blocks) b.reach = b.x1;
  L.hazards.sort((a, b) => a.x - b.x); L.bells.sort((a, b) => a.x - b.x); L.pads.sort((a, b) => a.x - b.x); L.taps.sort((a, b) => a.b - b.b);
  return L;
}
