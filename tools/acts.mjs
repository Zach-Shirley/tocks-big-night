// node tools/acts.mjs : finds where each act of a song can start on its own, and writes src/acts.js.
// The start is taken from a clean run: standing still or gliding, nothing pressed, with about two beats or more before the first press.
import fs from 'node:fs'; import { LEVELS } from '../src/levels.js'; import { build } from '../src/build.js'; import { TPB, start, step, copy } from '../src/sim.js'; import { run } from './bot.mjs';
const LEAD = 1.9;
export const firstBeat = (L, i) => { const c = L.secs[i], end = c.beat + c.len, k = L.taps.find(k => k.b >= c.beat - 1e-9 && k.b < end), p = c.pts?.[1]; return Math.min(k ? k.b : end, p ? p[0] - .8 : end); };
// Could someone who only starts pressing after a moment still get through?
export function playable(L, a, opts = {}) { const s = copy(a.s); while (s.t < a.s.t + .7 * TPB && !s.dead) step(L, s); if (s.dead) return false; const e = run(L, { ...opts, state: s, until: a.end }); return !e.dead && e.t >= Math.min(a.end, L.ticks); }
export function find(L) {
  const at = {}; run(L, { log: s => { if (s.t % 10 === 0) at[s.t] = copy(s); } });
  return L.secs.map((c, i) => {
    const end = i + 1 < L.secs.length ? L.secs[i + 1].t0 : L.ticks; if (!i) return { s: start(L), end };
    for (let t = Math.ceil(c.t0 / 10) * 10; t > c.t0 - 7 * TPB; t -= 10) {
      const s = at[t] && copy(at[t]); if (!s || firstBeat(L, i) * TPB - t < LEAD * TPB) continue; if (t < c.t0 && !s.ground) continue; if (L.taps.some(k => k.b * TPB >= t && k.b * TPB < c.t0)) continue;
      Object.assign(s, { hold: false, fresh: false, pressT: -99, ev: 0, roses: 0 }); if (playable(L, { s, end })) return { s, end };
    }
    throw Error(`${L.id}: act ${i + 1} has nowhere to start`);
  });
}
export const text = () => `// Written by tools/acts.mjs: where each act of a song starts when it is played on its own.\nexport const ACTS = {\n${LEVELS.map(d => `  ${d.id}: [\n${find(build(d)).map(a => '    ' + JSON.stringify(a)).join(',\n')},\n  ],`).join('\n')}\n};\n`;
if (process.argv[1]?.endsWith('acts.mjs')) {
  fs.writeFileSync('src/acts.js', text());
  for (const d of LEVELS) { const L = build(d), A = find(L); console.log(d.id.padEnd(10), A.map((a, i) => { const c = L.secs[i]; let ok = 0; for (let k = 0; k < 40; k++) ok += playable(L, a, { sd: 35, seed: k * 97 + 5 }); return `${c.mode}${c.small ? '-small' : ''}${c.g < 0 ? '-up' : ''} ${((a.end - a.s.t) / TPB * 60 / L.bpm).toFixed(0)}s lead ${(firstBeat(L, i) - a.s.t / TPB).toFixed(1)} ${ok * 100 / 40}%`; }).join(' | ')); }
}
