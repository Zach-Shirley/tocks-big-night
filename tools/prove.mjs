// node tools/prove.mjs [level|all] [tries] : proves each level can be finished, how much room every press has, and how often
// shaky players clear it. Three levels are worked on at once, at Idle priority.
import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { LEVELS } from '../src/levels.js'; import { build } from '../src/build.js'; import { run } from './bot.mjs'; import { TPB, copy } from '../src/sim.js';
os.setPriority(19); const only = process.argv[2] || 'all', N = +(process.argv[3] || 200);
if (only === 'all') {
  const out = [], todo = LEVELS.map((l, i) => [l.id, i]);
  const work = async () => { for (let j; (j = todo.pop());) await new Promise(ok => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url), j[0], N]); let s = ''; p.stdout.on('data', d => s += d); p.stderr.on('data', d => s += d); p.on('close', () => { out[j[1]] = s; ok(); }); }); };
  await Promise.all([work(), work(), work()]); console.log(out.join('')); process.exit();
}
const d = LEVELS.find(l => l.id === only), L = build(d), beat = 60 / L.bpm, where = s => { const c = L.secs[s.sec]; return `${(100 * s.t / L.ticks).toFixed(1)}% sec ${s.sec} ${s.mode} beat ${(s.t / TPB - c.beat).toFixed(2)} y ${s.y.toFixed(2)}`; };
const snaps = [], p = run(L, { log: s => { if (s.t % (2 * TPB) === 0) snaps.push(copy(s)); } }), q = run(L, { roses: true });
console.log(`\n${d.name}: ${(L.ticks / TPB * beat).toFixed(0)} s, ${L.taps.length} presses, perfect ${p.done ? 'clears' : 'DIES ' + where(p)}, with roses ${q.done ? 'clears, ' + q.roses.toString(2) + ' of ' + L.roses.length : 'DIES ' + where(q)}`);
if (!p.done) process.exit();
const room = []; L.taps.forEach((k, i) => { if (k.k === 'let' || k.k === 'slide') return; const from = snaps.findLast(s => s.t < (k.b - 1) * TPB); const lim = dir => { let m = 0; for (let v = 10; v <= 160; v += 10) { const s = run(L, { shift: { [i]: dir * v }, until: (k.b + 5) * TPB, state: from && copy(from) }); if (s.dead) break; m = v; } return m; }; room.push([lim(-1), lim(1), k]); });
const tight = room.map(([a, b, k]) => [Math.min(a, b), a, b, k]).sort((a, b) => a[0] - b[0]); console.log('  tightest presses (early/late ms):', tight.slice(0, 8).map(([, a, b, k]) => { const c = L.secs.findLast(c => c.beat <= k.b); return `-${a}/+${b} s${L.secs.indexOf(c)}b${k.b - c.beat}`; }).join('  '));
for (const sd of [15, 25, 35]) { let ok = 0; const at = {}; for (let i = 0; i < N; i++) { const s = run(L, { sd, seed: i * 7919 + sd }); if (s.done) ok++; else { const k = `s${s.sec}${s.mode}b${Math.floor(s.t / TPB - L.secs[s.sec].beat)}`; at[k] = (at[k] || 0) + 1; } } console.log(`  timing off by about ${sd} ms: clears ${(100 * ok / N).toFixed(0)}%   dies most at`, Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 5).map(a => a.join(' x')).join(', ')); }
