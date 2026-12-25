// The rules, with no page code. Time is counted in ticks: 120 to one beat of the song, so the whole game is
// measured in beats. A jump always lasts exactly one beat, which is why holding the button hops in time.
// Only + - * / are used, so every device gets the same answer from the same presses.
export const TPB = 120;
export const HALF = .42, CORE = .3;          // body used for standing, smaller body used for getting hurt
export const JUMP = { len: 1, high: 2.3 }, SMALL = { len: .5, high: 1.3, z: .55 }, PAD = 1.5;
export const FLIP_V = 8.32, FLY_A = 10, FLY_MAX = 4.6, REACH = 1.15, ROSE = .95;
export const EARLY = 12, LATE = 7;           // a tap this many ticks before landing, or after leaving an edge, still jumps

export function start(L) {
  const s = { t: 0, x: 0, y: HALF, vy: 0, g: 1, ground: true, left: -99, hold: false, fresh: false, pressT: -99, mode: 'hop', z: 1, sec: 0, bell: -1, pad: -1, roses: 0, dead: false, done: false, ev: 0, bi: 0, hi: 0 };
  enter(L, s, 0); return s;
}
export const EV = { jump: 1, land: 2, bell: 4, pad: 8, flip: 16, arch: 32, rose: 64, dead: 128, done: 256 };
export const copy = s => ({ ...s });
export function press(s) { if (!s.hold) { s.hold = true; s.fresh = true; s.pressT = s.t; } }
export function release(s) { s.hold = false; }

function enter(L, s, i) {
  const c = L.secs[i]; s.sec = i; const was = s.mode; s.mode = c.mode; s.z = c.small ? SMALL.z : 1;
  const feet = s.y - s.g * HALF * (i ? (L.secs[i - 1].small ? SMALL.z : 1) : 1);
  if (s.ground) s.y = feet + s.g * HALF * s.z;
  if (s.g !== c.g || was !== c.mode) { if (s.g !== c.g || c.mode === 'fly' || c.mode === 'slide') s.ground = false; if (s.g !== c.g) s.vy = 0; s.g = c.g; if (c.mode === 'fly') s.vy = 0; if (c.mode === 'hop' && was !== 'hop') s.vy = 0; }
}
export const xAt = (L, t) => { let i = L.secs.length - 1; while (i && L.secs[i].t0 > t) i--; const c = L.secs[i]; return c.x0 + (t - c.t0) * c.speed / TPB; };
const grav = c => { const j = c.small ? SMALL : JUMP, n = j.len * TPB; return 4 * j.high / (n * n); };
function launch(s, c, beats) { const b = grav(c); s.vy = b * beats * TPB - b; s.ground = false; s.left = -99; s.fresh = false; s.pressT = -99; }

export function step(L, s) {
  if (s.dead || s.done) return;
  s.ev = 0; s.t++;
  while (s.sec + 1 < L.secs.length && s.t >= L.secs[s.sec + 1].t0) { enter(L, s, s.sec + 1); s.ev |= EV.arch; }
  const c = L.secs[s.sec]; s.x = c.x0 + (s.t - c.t0) * c.speed / TPB;
  if (s.t >= L.ticks) { s.done = true; s.ev |= EV.done; return; }
  const h = HALF * s.z, k = CORE * s.z, y0 = s.y;
  if (s.mode === 'hop') { if (!s.ground) { s.y += s.vy * s.g; s.vy -= 2 * grav(c); const m = -2.2 * 4 * JUMP.high / TPB; if (s.vy < m) s.vy = m; } }
  else if (s.mode === 'flip') { if (!s.ground) s.y -= s.g * FLIP_V / TPB; }
  else if (s.mode === 'fly') { s.vy += (s.hold ? 1 : -1) * FLY_A / TPB; if (s.vy > FLY_MAX) s.vy = FLY_MAX; if (s.vy < -FLY_MAX) s.vy = -FLY_MAX; s.y += s.vy / TPB; }
  else { s.y += (s.hold ? 1 : -1) * c.speed / TPB; }

  // Blocks: stand on them, or run into them.
  const B = L.blocks; while (s.bi < B.length && B[s.bi].reach < s.x - 1) s.bi++;
  let stand = false;
  for (let i = s.bi; i < B.length && B[i].x0 < s.x + h; i++) {
    const b = B[i]; if (b.x1 <= s.x - h) continue;
    if (s.mode === 'fly' || s.mode === 'slide') {
      if (y0 - h >= b.y1 - .3 && s.y - h <= b.y1 && s.y > b.y1) { s.y = b.y1 + h; if (s.vy < 0) s.vy = 0; continue; }
      if (y0 + h <= b.y0 + .3 && s.y + h >= b.y0 && s.y < b.y0) { s.y = b.y0 - h; if (s.vy > 0) s.vy = 0; continue; }
    } else {
      const top = s.g > 0 ? b.y1 : -b.y0, feet = s.g * s.y - h, was = s.g * y0 - h;
      if (feet <= top + 1e-6 && was >= top - .3 && feet >= top - .4 && (s.ground || s.mode === 'flip' || s.vy < 0)) {
        if (!s.ground) { s.ground = true; s.vy = 0; s.ev |= EV.land; } s.y = s.g * (top + h); stand = true; continue;
      }
    }
    if (b.x0 < s.x + k && b.x1 > s.x - k && b.y0 < s.y + k && b.y1 > s.y - k) return die(s);
  }
  if (s.ground && !stand) { s.ground = false; s.left = s.t; s.vy = s.mode === 'hop' ? -grav(c) : 0; }
  if (s.y < -2 || s.y > 26 || (c.ceil && s.y > c.ceil + 2)) return die(s);

  // Things that hurt.
  const H = L.hazards; while (s.hi < H.length && H[s.hi].x < s.x - 4) s.hi++;
  for (let i = s.hi; i < H.length && H[i].x < s.x + 4; i++) {
    const o = H[i], dx = Math.max(0, Math.abs(o.x - s.x) - k);
    if (o.r) { const dy = Math.max(0, Math.abs(o.y - s.y) - k); if (dx * dx + dy * dy < o.r * o.r) return die(s); }
    else if (dx < o.w && s.y + k > o.y0 && s.y - k < o.y1) return die(s);
  }
  if (s.mode === 'slide' && L.ribbon) { const r = ribbonAt(L, s.t, s.sec); if (r && (s.y - .2 < r[0] || s.y + .2 > r[1])) return die(s); }
  for (let i = 0; i < L.roses.length; i++) { const o = L.roses[i]; if (!(s.roses >> i & 1) && Math.abs(o.x - s.x) < ROSE && Math.abs(o.y - s.y) < ROSE) { s.roses |= 1 << i; s.ev |= EV.rose; } }

  // What the button does now.
  const tapped = s.fresh && (s.hold || s.t - s.pressT <= EARLY);
  if (s.fresh && !tapped) s.fresh = false;
  if (s.mode === 'hop') {
    while (L.pads[s.pad + 1] && L.pads[s.pad + 1].x < s.x - .8) s.pad++;
    const p = L.pads[s.pad + 1]; if (p && s.x >= p.x - 1e-6 && s.ground && Math.abs(s.y - p.y) < 1) { { s.pad++; launch(s, c, PAD); s.ev |= EV.pad; return; } }
    while (L.bells[s.bell + 1] && L.bells[s.bell + 1].x < s.x - REACH) s.bell++;
    const b = L.bells[s.bell + 1];
    if ((s.ground && (s.hold || tapped)) || (tapped && s.t - s.left <= LATE)) { launch(s, c, c.small ? SMALL.len : JUMP.len); s.ev |= EV.jump; }
    else if (!s.ground && tapped && b && Math.abs(b.x - s.x) < REACH && Math.abs(b.y - s.y) < REACH + .35) { launch(s, c, c.small ? SMALL.len : JUMP.len); s.bell++; s.ev |= EV.bell; }
  } else if (s.mode === 'flip') {
    if (tapped && (s.ground || s.t - s.left <= LATE)) { s.g = -s.g; s.ground = false; s.left = -99; s.fresh = false; s.ev |= EV.flip; }
  }
}
function die(s) { s.dead = true; s.ev |= EV.dead; }
export function ribbonAt(L, t, sec) {
  const R = L.ribbon[sec]; if (!R || t < R[0][0]) return null; let i = 0; while (i < R.length - 1 && R[i + 1][0] <= t) i++;
  const a = R[i], b = R[i + 1]; if (!b) return null; const f = (t - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
