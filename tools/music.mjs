// node tools/music.mjs [song|all] : composes and writes the songs. Needs ffmpeg.
// The tune is written from the stage itself: every press in the chart is a loud note of the melody, softer notes fill
// the space between, and the drums mark where the ground changes. So the music tells you when to jump.
import fs from 'node:fs'; import os from 'node:os'; import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { SR, rnd, pluck, bar, play, timp, DRUM, Mix, noise, thump } from './instruments.mjs'; import { LEVELS } from '../src/levels.js'; import { build } from '../src/build.js';
os.setPriority(19); fs.mkdirSync('audio', { recursive: true }); const which = process.argv[2] || 'all';
export const PRE = .25, MARK = .05;                       // beat 0 is .25 s into the file; a click at .05 s lets the game find it exactly

const CH = { Am: [45, 0, 3, 7], F: [41, 0, 4, 7], C: [48, 0, 4, 7], G: [43, 0, 4, 7], Dm: [50, 0, 3, 7], E7: [40, 0, 4, 7, 10], Gm: [43, 0, 3, 7], Eb: [51, 0, 4, 7], Cm: [48, 0, 3, 7], D7: [50, 0, 4, 7, 10], Bb: [46, 0, 4, 7], A7: [45, 0, 4, 7, 10], Em: [40, 0, 3, 7], A: [45, 0, 4, 7], D: [50, 0, 4, 7], B7: [47, 0, 4, 7, 10], Fm: [41, 0, 3, 7], Ab: [44, 0, 4, 7], G7: [43, 0, 4, 7, 10], Bm: [47, 0, 3, 7] };
const SONG = {
  rehearsal: { scale: [9, 11, 0, 2, 4, 5, 7], prog: { intro: 'Am F C G', a: 'Am F C G F C Dm E7', b: 'F G Am C F G Dm E7', c: 'Dm Am F C Dm Am E7 E7', a2: 'Am F C G F C Dm E7 Am Am' }, lead: 'musicbox', mid: 79, shape: { intro: [0, 2, 4, 2], a: [2, 5, 7, 3], b: [6, 8, 5, 3], c: [0, 3, 1, 4], a2: [4, 7, 9, 4] }, room: 1.1, fb: .8 },
  brass: { scale: [7, 9, 10, 0, 2, 3, 5], prog: { intro: 'Gm Gm Eb D7', a: 'Gm Cm Eb D7', b: 'Eb F Gm Gm Eb F D7 D7', c: 'Cm Gm Eb D7', a2: 'Gm Cm Eb D7 Gm Cm Eb D7 Gm Gm' }, lead: 'brass', mid: 70, shape: { intro: [0, 3, 1, 4], a: [2, 5, 3, 0], b: [5, 7, 8, 4], c: [3, 1, 5, 2], a2: [4, 7, 5, 2] }, room: 1, fb: .74 },
  waltz: { scale: [2, 4, 5, 7, 9, 10, 0], prog: { intro: 'Dm Dm Gm A7 Dm Bb Gm A7 Dm Gm A7 Dm', a: 'Dm Bb F C Gm Dm A7 A7 Bb Gm A7 Dm', b: 'Bb C Am Dm Gm C F A7', c: 'Gm Dm A7 Dm Gm Dm E7 A7', a2: 'Dm Bb F C Gm Dm A7 Dm Bb C Am Dm Gm A7 Dm Dm' }, lead: 'glass', mid: 77, shape: { intro: [0, 3, 5, 2], a: [2, 6, 7, 4], b: [7, 5, 8, 4], c: [3, 0, 4, 1], a2: [4, 8, 6, 3] }, room: 1.5, fb: .84 },
  clockwork: { scale: [4, 6, 7, 9, 11, 1, 2], prog: { intro: 'Em Em G A', a: 'Em G A Em C G A B7', b: 'C D Em G C D B7 B7', c: 'Em A Em A C D Em B7', a2: 'Em G A Em C G A B7 Em G Em Em' }, lead: 'marimba', mid: 76, shape: { intro: [0, 4, 2, 5], a: [2, 5, 4, 1], b: [6, 8, 5, 3], c: [0, 1, 4, 3], a2: [4, 7, 6, 2] }, room: .85, fb: .72 },
  strings: { scale: [0, 2, 3, 5, 7, 8, 10], prog: { intro: 'Cm Cm Ab G7', a: 'Cm Ab Eb Bb Fm Cm G7 G7', b: 'Ab Bb Cm Gm Ab Bb G7 G7', c: 'Fm Cm G7 Cm Fm Cm D7 G7', a2: 'Cm Ab Eb Bb Fm Cm G7 G7 Ab Bb Cm Cm' }, lead: 'strings', mid: 75, shape: { intro: [0, 2, 5, 4], a: [2, 6, 7, 3], b: [7, 9, 6, 4], c: [3, 5, 1, 4], a2: [5, 9, 7, 4] }, room: 1.25, fb: .8 },
  encore: { scale: [2, 4, 5, 7, 9, 10, 0], prog: { intro: 'Dm Dm Bb A7', a: 'Dm Bb F C Gm Dm A7 A7', b: 'Bb C Dm F Gm Bb A7 A7', c: 'Gm Dm A7 Dm Gm Bb E7 A7', a2: 'Dm Bb F C Gm Dm A7 A7 Bb C Dm Dm' }, lead: 'organ', mid: 74, shape: { intro: [0, 4, 3, 6], a: [2, 6, 7, 4], b: [7, 9, 8, 5], c: [1, 5, 3, 6], a2: [5, 9, 8, 4] }, room: 1.6, fb: .84 },
};

function tune(S, L, sec, chordAt) {           // choose the melody notes: stay near a drawn curve, land on the chord when loud, move by small steps
  const shape = S.shape[sec.part], M = L.meter, loud = L.taps.filter(k => k.b >= sec.beat && k.b < sec.beat + sec.len && k.k !== 'let').map(k => k.b), ev = loud.map(b => ({ b, loud: 1 })), has = b => ev.some(e => Math.abs(e.b - b) < .45);
  for (let b = sec.beat; b < sec.beat + sec.len; b += .5) { const q = (b - sec.beat) % M, barN = Math.floor((b - sec.beat) / M); if (has(b) || has(b - .45)) continue; const fill = M === 3 ? [0, 1, 2, 2.5] : barN % 2 ? [0, 1.5, 2.5, 3, 3.5] : [0, 1.5, 3]; if (fill.includes(q)) ev.push({ b, loud: 0 }); }
  ev.sort((a, b) => a.b - b.b); const last = L.beats - 2 * M, out = []; let prev = null, rep = 0;
  const pcs = []; for (let m = S.mid - 14; m < S.mid + 17; m++) if (S.scale.includes(m % 12)) pcs.push(m); const zero = pcs.findIndex(m => m >= S.mid - 5);
  for (const e of ev) { if (e.b >= last) continue; const rel = (e.b - sec.beat) / M, p = (rel % 4), i = Math.floor(p), f = p - i, c = chordAt(e.b), goal = zero - 1 + shape[i] + (shape[(i + 1) % 4] - shape[i]) * f + (Math.floor(rel / 4) % 2 ? 1 : 0);
    const inCh = m => c.slice(1).some(k => (c[0] + k) % 12 === m % 12), strong = e.loud || (e.b % 1 === 0); let best = 1e9, at = 0;
    pcs.forEach((m, k) => { let cost = (k - goal) ** 2 * .22 + (inCh(m) ? 0 : strong ? 5 : 1.1); const real = m % 12 === (c[0] + 4) % 12 && c[2] === 4; if (real) cost -= .1; if (prev !== null) { const j = Math.abs(k - prev); cost += j === 0 ? 1 + rep * 2 : j <= 2 ? 0 : (j - 2) * .5; } if (cost < best) { best = cost; at = k; } });
    rep = at === prev ? rep + 1 : 0; prev = at; let m = pcs[at]; if (c.length === 5 && !inCh(m) && (m + 1) % 12 === (c[0] + 4) % 12) m++; out.push({ ...e, m }); }
  out.forEach((e, i) => e.d = Math.min(1.5, (out[i + 1]?.b ?? e.b + 1) - e.b)); return out;
}

function song(id) {
  const def = LEVELS.find(l => l.id === id), S = SONG[id], L = build(def), spb = 60 / L.bpm, M = L.meter, X = new Mix(PRE + L.beats * spb + 2.6), T = b => PRE + b * spb, hum = (a = .006) => rnd() * a, endB = L.beats - 2 * M;
  const D = (k, b, g, pan = 0, send = .12) => { if (b < endB || k === 'crash') { X.add(typeof k === 'string' ? DRUM[k] : k, T(b), g, pan, send, true); if (k === 'kick' || k === 'soft') X.kicks.push(T(b)); } };
  const up = (m, lo) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };
  L.secs.forEach((c, n) => {
    const P = S.prog[c.part].split(' '), bars = c.len / M, part = c.part, full = part === 'a2', calm = part === 'b', intro = part === 'intro', chord = i => CH[P[i % P.length]], chordAt = b => chord(Math.floor((b - c.beat) / M + 1e-9)), quiet = c.small;
    if (n) D('crash', c.beat, .3, .3, .3); if (n + 1 < L.secs.length) X.add(DRUM.swell, T(c.beat + c.len) - 1.8, .13, 0, .3);
    // tune
    for (const e of tune(S, L, c, chordAt)) { const t = T(e.b) + (e.loud ? 0 : hum(.004)), g = e.loud ? 1 : .5, len = e.d * spb;
      if (S.lead === 'musicbox') { X.add(bar('musicbox', e.m + 12, 1.8), t, .2 * g, .1, .5); if (!intro) X.add(pluck(e.m, .7, .5, .985), t, .24 * g, -.15, .3); if (full) X.add(bar('glass', e.m, 1.6), t, .13 * g, .3, .5); }
      if (S.lead === 'brass') { X.add(play('brass', e.m, Math.min(len * .86, .9), e.loud ? 1.1 : .7), t, .34 * g, .12, .3); if (full || part === 'c') X.add(play('brass', e.m - 12, Math.min(len * .7, .6), .9), t, .2 * g, -.2, .3); if (calm) X.add(bar('glass', e.m + 12, 1.4), t, .09 * g, -.3, .5); }
      if (S.lead === 'glass') { X.add(bar('glass', e.m + 12, 2.2), t, .17 * g, .15, .6); X.add(pluck(e.m, 1.8, .55, .997), t, .26 * g, -.15, .45); if (full || calm) X.add(play('strings', e.m, len * .95, .9), t, .2 * g, .3, .5); }
      if (S.lead === 'marimba') { X.add(bar('marimba', e.m, 1.2), t, .42 * g, .1, .3); X.add(bar('marimba', e.m + 12, 1), t, .2 * g, -.1, .3); if (full || part === 'c') X.add(bar('kalimba', e.m + 12, 1.4), t, .14 * g, .35, .4); if (calm) X.add(play('accordion', e.m, len * .9, 1), t, .12 * g, .25, .4); }
      if (S.lead === 'strings') { X.add(play('strings', e.m, Math.max(.12, len * .9), 1.2), t, .32 * g, -.12, .4); X.add(play('spic', e.m + 12, .16, 1.1), t, .2 * g, .2, .35); if (full) X.add(play('strings', e.m + 12, Math.max(.12, len * .85), 1.1), t, .13 * g, .25, .45); }
      if (S.lead === 'organ') { X.add(play('organ', e.m, Math.max(.1, len * .85), 1), t, .26 * g, 0, .45); X.add(play('stab', e.m - 12, .22, 1), t, .2 * g, -.25, .35); if (full || calm) X.add(play('strings', e.m + 12, Math.max(.12, len * .9), 1), t, .14 * g, .3, .5); }
      if (e.loud && !calm) D(S.lead === 'marimba' ? 'block' : S.lead === 'glass' ? 'tick' : S.lead === 'musicbox' ? 'blockL' : 'clap', e.b, S.lead === 'brass' ? .1 : S.lead === 'glass' ? .12 : .13, .2, .3);
    }
    for (let i = 0; i < bars; i++) {
      const b = c.beat + i * M, ch = chord(i), root = up(ch[0], 33), tones = ch.slice(1).map(k => up(ch[0] + k, 57)), lastBar = i === bars - 1, half = intro && i < bars / 4; if (b >= endB) break;
      const bass = (q, m, g, l = .5) => { const t = T(b + q) + hum(); if (id === 'brass') X.add(pluck(m, 1, .28, .99), t, .62 * g, 0, .06); else if (id === 'encore') { X.add(play('organ', m, l * spb, .6), t, .26 * g, 0, .15); X.add(pluck(m, .8, .3, .99), t, .4 * g, 0, .05); } else if (id === 'strings') { X.add(play('spic', m, .2, .9), t, .34 * g, .05, .12); X.add(pluck(m, .8, .25, .99), t, .4 * g, 0, .05); } else X.add(pluck(m, 1.2, .24, .993), t, .6 * g, 0, .08); };
      if (id === 'rehearsal') {
        if (!half) { bass(0, root, 1); bass(2.5, root + (i % 2 ? 7 : 0), .6); if (!intro) bass(1.5, root + 7, .6); }
        [0, 1, 2, 1, 3, 1, 2, 1].forEach((k, j) => { const m = [...tones, tones[0] + 12][k]; X.add(pluck(m, .5, .45, .97), T(b + j * .5) + hum(), (j % 4 ? .13 : .18) * (calm ? .7 : 1), j % 2 ? .4 : -.4, .3); });
        if (calm || full) tones.forEach((m, j) => X.add(play('strings', m, M * spb, .5), T(b), .06, j * .3 - .3, .5));
        if (!half) { D('soft', b, .6); D('soft', b + 2, .45); if (full) D('soft', b + 2.5, .35); D('brush', b + 1, .26, .1); D('brush', b + 3, .3, .1); for (let q = 0; q < 8; q++) D('shake', b + q / 2, q % 2 ? .15 : .08, .4); }
      }
      if (id === 'brass') {
        const nx = up(chord(i + 1)[0], 33), third = root + ch[2]; bass(0, root, 1); bass(1, third, .8); bass(2, root + 7, .9); bass(3, nx + (nx > root ? -1 : 1), .8); if (full) bass(3.5, nx + (nx > root ? -1 : 1), .4);
        if (!half) for (const q of calm ? [0] : i % 2 ? [.5, 2.5, 3] : [.5, 2]) tones.forEach((m, j) => X.add(play('stab', m, calm ? 1.2 : .13, .85), T(b + q) + j * .003, calm ? .07 : .1, j * .3 - .3, .3));
        if (full) tones.forEach((m, j) => X.add(play('organ', m, M * spb * .95, .4), T(b), .035, .5 - j * .4, .4));
        D('kick', b, .5); D('kick', b + 2, .42); if (!half) { D('kick', b + 2.5, .3); D('snare', b + 1, .24, .05, .2); D('snare', b + 3, .27, .05, .2); if (full) D('snare', b + 3.75, .1); } for (let q = 0; q < 4; q++) { D('ride', b + q, .09, .35); D('hat', b + q + .5, .12, .35); if (q % 2) D('ride', b + q + .66, .05, .35); }
      }
      if (id === 'waltz') {
        bass(0, root, 1, 1); if (full && i % 2) bass(2.5, root + 7, .4); for (const q of [1, 2]) tones.forEach((m, j) => X.add(pluck(m, .7, .45, .985), T(b + q) + j * .009 + hum(), .15, j * .35 - .35, .35));
        if (!intro) tones.forEach((m, j) => X.add(play('strings', m + (calm ? 12 : 0), M * spb * 1.02, calm ? .7 : .45), T(b), calm ? .06 : .055, .5 - j * .5, .6));
        if (calm) [0, 1, 2, 3, 2, 1].forEach((k, j) => X.add(pluck([...tones, tones[0] + 12][k] + 12, 1.6, .6, .997), T(b + j * .5) + hum(), .1, j / 3 - .8, .5));
        if (!half) { D('soft', b, .55); D('brush', b + 1, .2, .1); D('brush', b + 2, .24, .1); if (full) { D('kick', b, .25); X.add(timp(up(ch[0], 38)), T(b), .2, -.2, .4); for (let q = 0; q < 6; q++) D('shake', b + q / 2, q % 2 ? .12 : .06, .4); } }
      }
      if (id === 'clockwork') {
        for (let j = 0; j < 16; j++) { const k = [0, 2, 1, 2, 3, 2, 1, 2][(j * (i % 2 ? 3 : 1)) % 8]; if (calm && j % 2) continue; X.add(bar('marimba', [...tones, tones[0] + 12][k], .5), T(b + j / 4) + hum(.004), (j % 4 ? .09 : .15), j % 2 ? .5 : -.5, .2); D('tick', b + j / 4, j % 4 ? .035 : .1, j % 2 ? .6 : -.6); }
        bass(0, root, 1); bass(.75, root, .6); bass(1.5, root + 12, .6); if (!half) { bass(2.5, root + 7, .7); bass(3.5, root + 10 - (ch[2] === 4 ? 1 : 0), .5); }
        if (!half) { D('kick', b, .5); D('kick', b + 1.5, .38); D('kick', b + 2.5, .42); D(quiet ? 'blockL' : 'snare', b + 1, .22, 0, .2); D(quiet ? 'blockL' : 'snare', b + 3, .25, 0, .2); D('tomM', b + 3.5, .2, -.3); if (full) [.5, 1.25, 2, 2.75].forEach(q => D('tomH', b + q, .12, .3)); }
        if (calm || full) tones.forEach((m, j) => X.add(play('accordion', m, M * spb * .96, .5), T(b), .04, j * .4 - .4, .4));
      }
      if (id === 'strings') {
        for (let j = 0; j < 16; j++) { if (half && j % 2) continue; const k = [0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 2][j]; X.add(play('spic', [...tones, tones[0] + 12][k], .1, j % 4 ? .75 : 1), T(b + j / 4) + hum(.005), (j % 4 ? .1 : .17) * (calm ? .7 : 1), .4, .25); if (!intro) X.add(play('spic', [...tones, tones[0] + 12][k] - 12, .1, .7), T(b + j / 4) + hum(.005), j % 4 ? .07 : .12, -.4, .25); }
        for (const q of [0, .5, 1.5, 2, 2.5, 3.5]) bass(q, q === 3.5 ? root + 7 : root, q % 2 ? .65 : .95); if (calm) tones.forEach((m, j) => X.add(play('strings', m + 12, M * spb, .8), T(b), .06, j * .5 - .5, .6));
        if (!half) { for (let q = 0; q < 4; q++) { if (!calm || q % 2 === 0) D('kick', b + q, .5); D('hat', b + q + .5, .15, .3); } D('snare', b + 1, .26, 0, .25); D('snare', b + 3, .28, 0, .25); if (full) for (let q = 0; q < 16; q++) if (q % 4) D('hat', b + q / 4, .05, .3); if (i % 2 === 0) X.add(timp(up(ch[0], 38)), T(b), .28, -.1, .4); }
      }
      if (id === 'encore') {
        tones.forEach((m, j) => { X.add(play('organ', m, M * spb * .97, .55), T(b), half ? .06 : .05, j * .3 - .3, .5); if (calm || full) X.add(play('strings', m + 12, M * spb, .8), T(b), .05, .5 - j * .5, .6); });
        for (let j = 0; j < 16; j++) if (!half && !(calm && j % 2)) X.add(play('spic', [...tones, tones[0] + 12][[0, 1, 2, 3, 2, 1, 2, 1][j % 8]], .1, j % 4 ? .7 : 1), T(b + j / 4) + hum(.005), j % 4 ? .08 : .13, j % 2 ? .5 : -.5, .25);
        for (const q of [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]) bass(q, q % 1 ? root + 12 : root, q % 1 ? .5 : .9, .4);
        if (!half) { for (let q = 0; q < 4; q++) { if (!calm || !(q % 2)) D('kick', b + q, .55); D('open', b + q + .5, .08, .3); } D('snare', b + 1, .28, 0, .25); D('snare', b + 3, .3, 0, .25); D('clap', b + 3, .14, 0, .3); X.add(timp(up(ch[0], 38)), T(b), .24, -.1, .4); if (full) { [1.75, 2.75].forEach(q => D('kick', b + q, .28)); if (i % 2) tones.forEach((m, j) => X.add(play('stab', m + 12, .3, 1), T(b + 2.5), .08, j * .4 - .4, .4)); } }
      }
      if (lastBar && n + 1 < L.secs.length) (M === 3 ? [1.5, 2, 2.5] : [2.5, 3, 3.25, 3.5, 3.75]).forEach((q, j) => D(['tomH', 'tomH', 'tomM', 'tomM', 'tomL'][j], b + q, .22 + j * .03, .4 - j * .2, .3));
    }
  });
  // Loud and quiet: the opening and the flying parts sit back, the last part is full
  const G = L.secs.map(c => [T(c.beat) * SR, { intro: .62, a: .86, b: .68, c: .8, a2: 1 }[c.part]]); let gi = 0, gv = G[0][1]; for (let i = 0; i < X.n; i++) { while (G[gi + 1] && i >= G[gi + 1][0]) gi++; gv += (G[gi][1] - gv) * .0006; for (const k of ['l', 'r', 'dl', 'dr', 'sl', 'sr']) X[k][i] *= gv; }
  // The last chord, left to ring
  const ch = CH[S.prog.a2.split(' ').at(-1)]; D('crash', endB, .4, 0, .4); X.add(timp(up(ch[0], 38)), T(endB), .5, 0, .5); X.add(DRUM.kick, T(endB), .6, 0, .2, true);
  [ch[0] - 12, ch[0], ...ch.slice(1).map(k => ch[0] + k + 12), ch[0] + 24].forEach((m, j) => { X.add(pluck(m, 3, .5, .998), T(endB) + j * .014, .24, j * .25 - .6, .5); if (id !== 'rehearsal') X.add(play(id === 'brass' ? 'brass' : id === 'encore' ? 'organ' : id === 'clockwork' ? 'accordion' : 'strings', m, 2 * spb, .9), T(endB), .08, .5 - j * .2, .5); X.add(bar(id === 'clockwork' ? 'marimba' : 'glass', m + 24 > 100 ? m + 12 : m + 24, 2.6), T(endB) + j * .03, .06, 0, .6); });
  X.finish({ room: S.room, fb: S.fb, wet: ['strings', 'encore', 'brass'].includes(id) ? .36 : .5, duck: id === 'waltz' || id === 'rehearsal' ? .15 : .28 }); write(X, id);
}

function write(X, id, lufs = -16) {
  const k0 = MARK * SR | 0; for (let i = 0; i < k0 + 900; i++) { X.l[i] = X.r[i] = 0; } for (let i = 0; i < 30; i++) X.l[k0 + i] = X.r[k0 + i] = (i % 6 < 3 ? .7 : -.7) * (1 - i / 30);
  const b = Buffer.alloc(X.n * 4), p = `audio/${id}.raw`; for (let i = 0; i < X.n; i++) { b.writeInt16LE(X.l[i] * 32000 | 0, i * 4); b.writeInt16LE(X.r[i] * 32000 | 0, i * 4 + 2); } fs.writeFileSync(p, b);
  const io = ['-f', 's16le', '-ar', '44100', '-ac', '2', '-i', p], m = execFileSync('ffmpeg', ['-hide_banner', '-threads', '1', ...io, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' });
  void m; execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-threads', '1', ...io, '-af', `loudnorm=I=${lufs}:TP=-1.5:linear=true`, '-ar', '44100', '-b:a', '128k', `audio/${id}.mp3`]); fs.unlinkSync(p); console.log(id, (X.n / SR).toFixed(1), 's', (fs.statSync(`audio/${id}.mp3`).size / 1e6).toFixed(2), 'MB');
}

function menu() {                              // eight slow bars that loop
  const spb = 60 / 76, X = new Mix(PRE + 32 * spb + 34 * spb), P = 'Am F C E7 Am Dm F E7'.split(' '), tn = [76, 72, 79, 77, 76, 74, 72, 71]; for (let r = 0; r < 2; r++) P.forEach((p, i) => { const c = CH[p], t = PRE + (r * 32 + i * 4) * spb; if (t > (PRE + 63 * spb)) return; X.add(pluck(c[0] - (c[0] > 45 ? 12 : 0), 2.4, .24, .996), t, .5, 0, .2); c.slice(1, 4).forEach((k, j) => { X.add(play('strings', c[0] + k + 12, 4 * spb, .4), t, .07, j * .5 - .5, .6); [0, 1, 2, 3].forEach(q => { if ((q + j) % 2) X.add(pluck(c[0] + k + 12, .9, .4, .99), t + (q + j / 3) * spb, .11, .4 - j * .4, .4); }); }); X.add(bar('musicbox', tn[i] + 12, 2.4), t + spb, .15, .2, .6); X.add(bar('musicbox', c[0] + c[3] + 24, 2.4), t + 2.5 * spb, .1, -.2, .6); for (let q = 0; q < 4; q++) X.add(DRUM.tick, t + q * spb, .12, q % 2 ? .3 : -.3, .3); });
  X.finish({ room: 1.4, fb: .82, wet: .6, duck: 0 }); const s = Math.round((PRE + 32 * spb) * SR), n = Math.round(32 * spb * SR), pre = PRE * SR | 0, Y = { n: n + 2 * pre, l: new Float32Array(n + 2 * pre), r: new Float32Array(n + 2 * pre) }; for (let i = 0; i < Y.n; i++) { Y.l[i] = X.l[s - pre + i]; Y.r[i] = X.r[s - pre + i]; } write(Y, 'menu', -19);
}
function effects() {
  const out = [], put = (name, len, ...parts) => { const o = new Float32Array(len * SR | 0); for (const [b, t, g] of parts) { const s = t * SR | 0; for (let i = 0; i < b.length && s + i < o.length; i++) o[s + i] += b[i] * g; } for (let i = 0; i < 500; i++) o[o.length - 1 - i] *= i / 500; out.push([name, o]); };
  put('dead', .9, [thump(190, 50, .16, .5), 0, .8], [noise(.5, 2600, 300, .13), 0, .5], ...[0, .05, .11, .18, .27].map((t, i) => [bar('wood', 80 - i * 4, .2), t, .4]), [pluck(45, .8, .4), .02, .35], [bar('marimba', 57, .5), 0, .25]);
  put('bell', .9, [bar('glass', 91, .9), 0, .3], [bar('glass', 98, .8), .01, .12]); put('drum', .5, [DRUM.tomL, 0, .8], [DRUM.tomH, 0, .3]); put('rose', 1.3, ...[84, 88, 91, 96].map((m, i) => [bar('musicbox', m, 1.1), i * .055, .2]));
  put('mark', .5, [bar('kalimba', 76, .5), 0, .35], [bar('kalimba', 83, .45), .06, .25]); put('ui', .12, [DRUM.block, 0, .3]); put('arch', .7, [noise(.6, 500, 3600, .3, .8, .12), 0, .35]);
  put('win', 3.6, ...[57, 60, 64, 69, 72, 76, 81].map((m, i) => [pluck(m, 2.6, .55, .998), .02 * i, .2]), ...[81, 84, 88, 93].map((m, i) => [bar('musicbox', m, 1.8), .3 + i * .1, .16]), ...Array.from({ length: 90 }, (_, i) => [noise(.03, 1100 + rnd() * 900, 1000, .008, .5), .2 + rnd() * 3, .12 + .25 * rnd() * Math.sin(Math.PI * Math.min(1, i / 60))]));
  put('best', 1.2, ...[76, 81, 88].map((m, i) => [bar('musicbox', m, 1), i * .09, .22])); put('test', .1, [DRUM.tick, 0, .9]);
  let at = 0; const map = {}, all = []; for (const [k, o] of out) { map[k] = [+(at / SR + .1).toFixed(4), +(o.length / SR).toFixed(4)]; all.push([at, o]); at += o.length + SR * .06 | 0; } const n = at + SR * .2 | 0, b = Buffer.alloc(n * 2), off = SR * .1 | 0; for (const [s, o] of all) for (let i = 0; i < o.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, o[i])) * 32000 | 0, (off + s + i) * 2);
  const k0 = MARK * SR | 0; for (let i = 0; i < 30; i++) b.writeInt16LE((i % 6 < 3 ? .7 : -.7) * (1 - i / 30) * 32000 | 0, (k0 + i) * 2); fs.writeFileSync('audio/fx.raw', b); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', 'audio/fx.raw', '-b:a', '112k', 'audio/fx.mp3']); fs.unlinkSync('audio/fx.raw');
  fs.writeFileSync('src/tones.js', `// Written by tools/music.mjs: where each sound sits in fx.mp3, and the menu loop's length. Seconds, counted from the click at the start of the file minus ${MARK}.\nexport const PRE = ${PRE}, MARK = ${MARK}, MENU = ${(32 * 60 / 76).toFixed(5)};\nexport const FX = ${JSON.stringify(map)};\n`); console.log('effects', (fs.statSync('audio/fx.mp3').size / 1e3).toFixed(0), 'KB');
}
if (which === 'menu') menu(); else if (which === 'fx') effects(); else if (SONG[which]) song(which); else {
  const todo = ['fx', 'menu', ...Object.keys(SONG)].reverse(), work = async () => { for (let j; (j = todo.pop());) await new Promise(ok => spawn(process.execPath, [fileURLToPath(import.meta.url), j], { stdio: 'inherit' }).on('close', ok)); }; await Promise.all([work(), work(), work()]);
}
