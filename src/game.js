// Menus, input, the clock, and the loop. The rules are in sim.js and the drawing in view.js.
import { LEVELS } from './levels.js'; import { build } from './build.js'; import { TPB, start, step, press, release, copy, EV, SMALL, JUMP, PAD, HALF } from './sim.js';
import { Sound } from './audio.js'; import { View } from './view.js'; import { load, save, CAST, roseCount, takeCount, lit, litCount, ACT_TOTAL } from './store.js'; import { DRAW } from './cast.js'; import { ACTS } from './acts.js'; import { Judge, starsFor, at as spot } from './timing.js';
const $ = q => document.querySelector(q), data = load(), sound = new Sound(data.set), view = new View($('#cv'));
if (data.set.calm === null) data.set.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let pick = Math.min(LEVELS.length - 1, Math.max(0, LEVELS.findIndex(l => !(data.best[l.id] >= 100)))), L, s, mode = 'home', prac = false, flags = [], take = 0, held = new Set(), queue = [], words = [], prevY = HALF, clock = null, deadFor = 0, last = 0, script = null, si = 0, lastMark = 0, count = 0, judge = null, sore = null, act = -1, falls = {};      // act: which part of the song is being played alone, or -1
const cache = {}; const stage = i => cache[i] ||= build(LEVELS[i]);
const show = (id, on) => { $(id).hidden = !on; }, now = () => performance.now() / 1000;
const say = (t, ms = 1100) => { const m = $('#msg'); m.textContent = t; m.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => m.classList.remove('on'), ms); };
const spt = () => 60 / L.bpm / TPB;                                                    // seconds in one tick
const part = () => act < 0 ? null : ACTS[L.id][act], along = st => { const a = part(); return a ? Math.max(0, Math.min(1, (st.t - a.s.t) / (a.end - a.s.t))) : st.done ? 1 : st.t / L.ticks; };
const pctOf = st => { const p = along(st); return p >= 1 ? 100 : Math.min(99, Math.floor(100 * p)); };

// ---- the clock: song position in seconds, taken from the sound card and smoothed between its updates
class Clock {
  constructor(from) { this.pos = from; this.at = now(); this.live = false; }
  read(t = now()) {
    const guess = this.pos + (t - this.at);
    if (!sound.song || sound.song.k !== L.id || !sound.ready) { this.live = false; return guess; }
    const real = sound.heard() - data.set.delay / 1000 - (now() - t), err = real - guess;
    if (!this.live || Math.abs(err) > .12) { this.live = true; this.pos = real; this.at = t; this.fast = 20; } else { this.pos = guess + err * (this.fast-- > 0 ? .25 : .03); this.at = t; }
    return this.pos;
  }
  when(t) { return this.pos + (t - this.at); }
}

// ---- one attempt
function begin(i, practice, a = -1) {
  act = a; falls = {}; show('#learn', false); $('#hud').classList.toggle('act', a >= 0);   if (i !== pick || !L || !judge || judge.L.id !== LEVELS[i].id) sore = null; pick = i; L = stage(i); judge = new Judge(L); prac = practice; flags = []; script = null; view.begin(L); show('#home', false); show('#won', false); show('#paused', false); show('#hud', true); show('#marks', prac); $('#hud').classList.toggle('prac', prac); $('#bestmark').style.left = (data.best[L.id] || 0) + '%'; show('#bestmark', !prac && act < 0 && data.best[L.id] > 0 && data.best[L.id] < 100);
  sound.wake(); sound.stop(); mode = 'load'; const id = L.id, t0 = now(); s = opening(); prevY = s.y;
  const go = () => { if (mode === 'load' && L.id === id) launch(true); }; if (!sound.ctx) return go();
  setTimeout(() => { if (mode === 'load') say('Tuning up…', 9000); }, 250); Promise.race([sound.load(id), new Promise(r => setTimeout(r, 12000))]).then(() => { $('#msg').classList.remove('on'); setTimeout(go, Math.max(0, 200 - (now() - t0) * 1000)); });
}
const opening = () => act < 0 ? start(L) : copy(part().s);
const uncount = () => { const m = $('#msg'); if (m.n != null) { m.classList.remove('on'); m.n = null; } };   // take a countdown number off the stage
function launch(first) {                                                       // from the top, or from the last mark
  const f = prac && flags.at(-1); mode = 'play'; deadFor = 0; queue = []; si = 0; view.reset(); uncount();
  if (f) { s = copy(f.state); s.ev = 0; s.fresh = false; s.hold = held.size > 0 && (s.mode === 'fly' || s.mode === 'slide'); } else if (act >= 0) { s = opening(); s.hold = held.size > 0 && (s.mode === 'fly' || s.mode === 'slide'); } else { s = start(L); data.takes[L.id] = (data.takes[L.id] || 0) + 1; take = data.takes[L.id]; }
  judge.reset(s.t); streakText(); lastMark = s.t; prevY = s.y; const from = s.t * spt(); words = act >= 0 ? [{ x: s.x + 6, y: 4.4, t: `Act ${act + 1}`, b: ACT[kind(L.secs[act])].name }] : [{ x: 7.5, y: 4.2, t: prac ? 'Rehearsal' : `Take ${take}`, b: prac ? 'Green flags save your place' : '' }]; if (pick === 0 && !(data.best[L.id] > 20)) words.push({ x: L.X(6.2), y: 5.6, s: .62, t: matchMedia('(pointer:coarse)').matches ? 'Tap to jump' : 'Space or click to jump', b: 'Hold to keep hopping on every beat' });
  if (L.arches[0]) for (const a of L.arches) if (!data.seen.includes(a.mode + a.g + a.small)) { const t = { fly: ['Hold to rise', 'Let go to sink'], slide: ['Hold to go up', 'Let go to go down. Stay between the curtains'], flip: ['Tap to swap floor and ceiling', 'One tap, one swap'], hop: a.g < 0 ? ['Upside down', 'Everything else is the same'] : a.small ? ['Small steps', 'Jumps are twice as quick'] : null }[a.mode]; if (t) words.push({ x: a.x + L.secs[a.sec].speed * 1.9, y: a.mode === 'hop' && a.g > 0 ? 4.3 : a.g < 0 ? 3 : L.secs[a.sec].ceil * .72, t: t[0], b: t[1], s: .7 }); }
  if (act >= 0 && words.some((w, i) => i && Math.abs(w.x - words[0].x) < 14)) words.shift();   // the hint for a new way of moving matters more than the title
  if (first && act >= 0) { mode = 'count'; count = 1.5; last = 0; } else { clock = new Clock(from); sound.play(L.id, from + 0); } save(data);
}
function die() {
  sound.stop(.02); sound.fx('dead'); sore = judge.blame(s) || sore; view.burst(s, data.look); if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) try { navigator.vibrate(30); } catch { /* not allowed */ }
  if (prac && flags.length) { const f = flags.at(-1); f.bad = s.t - f.state.t < 1.5 * TPB ? (f.bad || 0) + 1 : 0; if (f.bad >= 3 && flags.length > 1) { flags.pop(); say('Moved back one flag', 900); } }   // a flag in a hopeless spot
  deadFor = 0; const p = pctOf(s), k = prac ? 'prac' : 'best', old = data[k][L.id] || 0; if (act < 0 && p > old) { data[k][L.id] = p; if (!prac && p >= 10) { say(`New best ${p}%`, 900); sound.fx('best'); } } mode = 'dead'; if (act < 0 && !prac) { const i = s.sec; falls[i] = (falls[i] || 0) + 1; if (falls[i] >= 3 && !(lit(data, L.id) >> i & 1)) { $('#learn').replaceChildren(actIcon(kind(L.secs[i])), `Learn act ${i + 1}`); $('#learn').act = i; show('#learn', true); } } save(data);
}
// An act got through: its lamp comes on. In a real take it happens on the way past.
function light(i) { const id = L.id, was = lit(data, id), had = CAST.filter(c => c.ok(data)).map(c => c.id); if (was >> i & 1) return []; data.acts[id] = (data.acts[id] | 0) | 1 << i; return CAST.filter(c => c.ok(data) && !had.includes(c.id)); }
function winAct() {
  const id = L.id, i = act, a = part(), had = lit(data, id) >> i & 1, fresh = light(i), T = judge.taps.filter(k => k.t >= a.s.t && k.t < a.end), inTime = T.length ? Math.round(100 * T.reduce((n, k) => n + (k.g || 0), 0) / T.length) : 0; sore = null; for (const q of L.arches) if (q.sec === i) { const t = q.mode + q.g + q.small; if (!data.seen.includes(t)) data.seen.push(t); } save(data);
  mode = 'won'; sound.stop(.3); sound.fx('win'); if (!view.calm) view.confetti(); const bits = lit(data, id), n = ACTS[id].length, next = [...Array(n).keys()].map(k => (i + 1 + k) % n).find(k => !(bits >> k & 1));
  $('#wtitle').textContent = had ? `Act ${i + 1}, again!` : `Act ${i + 1} lit!`; $('#winfo').textContent = next == null ? `You know every act of ${LEVELS[pick].name}. Now play it in one go.` : `${LEVELS[pick].name}`; $('#wtime').hidden = !T.length; $('#wtime').innerHTML = `<b>${inTime}% in time</b>`; $('#wroses').hidden = true; actRow($('#wacts'), i); $('#wacts').hidden = false;
  $('#wnew').textContent = fresh.length ? `New performer: ${fresh.map(c => c.name).join(' and ')}` : ''; $('#wnext').textContent = next == null ? 'Play the whole song' : `Act ${next + 1}`; $('#wnext').go = () => begin(pick, false, next ?? -1); setTimeout(() => { if (mode === 'won') { show('#won', true); show('#hud', false); } }, 900);
}
function win() {
  $('#wacts').hidden = true; $('#wnext').go = null; if (!prac) light(L.secs.length - 1);
  const id = L.id, was = CAST.filter(c => c.ok(data)).map(c => c.id), k = prac ? 'prac' : 'best'; data[k][id] = 100; if (!prac) data.roses[id] = (data.roses[id] || 0) | s.roses; const inTime = judge.percent(), wasTime = data.time[id] || 0; if (!prac) data.time[id] = Math.max(wasTime, inTime); sore = null; for (const a of L.arches) { const t = a.mode + a.g + a.small; if (!data.seen.includes(t)) data.seen.push(t); } save(data);
  mode = 'won'; sound.fx('win'); if (!view.calm) view.confetti(); const fresh = CAST.filter(c => c.ok(data) && !was.includes(c.id));
  $('#wtitle').textContent = prac ? 'Rehearsed!' : 'Bravo!'; $('#winfo').textContent = prac ? `You got through ${LEVELS[pick].name} in practice. Now try it in one go.` : `${LEVELS[pick].name}, finished on take ${take}.`; $('#wtime').hidden = prac; if (!prac) $('#wtime').innerHTML = `${starRow(starsFor(inTime))}<b>${inTime}% in time</b><span>${wasTime && inTime > wasTime ? `Your best yet. It was ${wasTime}%. ` : ''}Longest streak ${judge.top}</span>`; drawRoses($('#wroses'), prac ? 0 : s.roses); $('#wroses').hidden = prac;
  $('#wnew').textContent = fresh.length ? `New performer: ${fresh.map(c => c.name).join(' and ')}` : ''; $('#wnext').textContent = prac ? 'Play it for real' : pick < LEVELS.length - 1 ? 'Next song' : 'Song list'; setTimeout(() => { if (mode === 'won') { show('#won', true); show('#hud', false); } }, 1200);
}
function mark(auto) { if (!prac || mode !== 'play' || s.dead) return; flags.push({ x: s.x, y: s.y, g: s.g, state: copy(s) }); lastMark = s.t; if (!auto) sound.fx('mark'); }
function unmark() { if (prac && flags.length) { flags.pop(); sound.fx('ui'); lastMark = s.t; } }
const calmSpot = () => { if (s.mode === 'fly' || s.mode === 'slide') return s.t - lastMark > 10 * TPB; if (!s.ground) return false; const b = s.t / TPB; return !L.taps.some(k => k.b > b - .1 && k.b < b + .8) && !L.pads.some(p => p.x > s.x - 1 && p.x < s.x + 4); };

function pause(why) {
  if (mode !== 'play' && mode !== 'count' && mode !== 'dead' && mode !== 'load') return; if (mode === 'dead' || mode === 'load') { sound.stop(); if (mode === 'dead') launch(); else { s = opening(); mode = 'play'; clock = new Clock(s.t * spt()); } }
  if (mode === 'play') held.clear(), queue = []; uncount(); mode = 'pause'; sound.stop(.02); show('#paused', true); $('#ptitle').textContent = LEVELS[pick].name; $('#pinfo').textContent = why || `${act >= 0 ? `Act ${act + 1}` : prac ? 'Practice' : `Take ${take}`}, ${pctOf(s)}%`; $('#again').textContent = act >= 0 ? 'Start the act again' : 'From the start'; $('#swap').textContent = act >= 0 ? 'Play the whole song' : prac ? 'Switch to playing for real' : 'Switch to practice'; fullText(); $('#resume').focus({ preventScroll: true });
}
function resume() { if (mode !== 'pause') return; sound.wake(); if ((s.t === 0 || act >= 0) && sound.ctx && !sound.buf[L.id]) return begin(pick, prac, act); show('#paused', false); mode = 'count'; count = 1.5; last = 0; $('#msg').classList.remove('on'); }
function home() { mode = 'home'; act = -1; sound.stop(); sound.menu(); for (const q of ['#won', '#paused', '#hud', '#cast', '#settings', '#tuner']) show(q, false); show('#home', true); card(); }

// ---- one step of the rules, with its sounds and sparks
function tick() {
  if (script) while (si < script.length && script[si][0] <= s.t) { script[si][1] ? press(s) : release(s); si++; }
  prevY = s.y; const was = s.ground, run0 = judge.streak; step(L, s); const e = s.ev, v = judge.see(s); if (v) judged(v); else if (run0 && !judge.streak) streakText(); if (was && !s.ground && !(e & (EV.jump | EV.pad))) view.fall();
  if (act >= 0 && !s.dead && s.t >= part().end) winAct(); if (!e) return; const sm = L.secs[s.sec].small;
  if (e & (EV.jump | EV.bell)) { view.jump(sm ? SMALL.len : JUMP.len); data.jumps++; view.puff(s.x, s.y - s.g * .35, e & EV.bell ? 9 : 3, '#ffe2a0', 3, .3, -s.g); } if (e & EV.bell) sound.fx('bell'); if (e & EV.pad) { view.jump(PAD); sound.fx('drum'); }
  if (e & EV.flip) { view.puff(s.x, s.y + s.g * .4, 5, '#8fe8ff', 3, .3, -s.g); view.fall(); data.jumps++; } if (e & EV.land) { view.land(s); view.jumped = false; } if (e & EV.arch) { view.jumped = false; } if (e & EV.rose) { sound.fx('rose'); view.puff(s.x, s.y, 14, '#ff6b84', 5, .5, 1); }
  if (e & EV.dead) return die(); if (act >= 0) return; if (e & EV.done) win(); else if (e & EV.arch && !prac && !(lit(data, L.id) >> s.sec - 1 & 1)) { light(s.sec - 1); if ($('#learn').act === s.sec - 1) show('#learn', false); say(`Act ${s.sec} lit`, 900); }
}
// What a jump looked like against the beat: a gold ring when it was right on, a word when it was off, and a brighter stage for a streak
function judged(v) {
  view.verdict(s, v); streakText(v.g > 0); if (sore && sore.tap.b === v.tap.b && v.g) sore = null;
  if (v.tier && v.g) { say(`${v.streak} in time!`, 900); view.cheer(v.tier); }
}
function streakText(bump) { const n = judge.streak, e = $('#streak'); if (n < 3) { e.hidden = true; return; } e.hidden = false; e.textContent = `${n} in time`; e.className = 't' + judge.tier; if (bump) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } }
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.500l2.900 6.200 6.800.8-5 4.600 1.300 6.700L12 17.500l-6 3.300 1.300-6.700-5-4.600 6.800-.8z"/></svg>', starRow = n => `<i class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => STAR.replace('<svg', `<svg class="${i < n ? 'on' : ''}"`)).join('')}</i>`;
// Where to press: the spot that caught you last time, or the first three jumps for a newcomer
function spots() { const l = []; if (pick === 0 && !(data.best[L.id] > 20) && mode !== 'home') for (const k of judge.taps.slice(0, 3)) if (k.g === null && !(sore && sore.tap.b === k.b)) l.push({ ...(k.at ||= spot(L, k)), say: 'Jump' }); if (sore && mode !== 'home') l.push(sore); return l; }
function advance(tf) {                                                    // run the rules up to this moment, placing each press at the exact tick it was made
  while (mode === 'play') { const q = queue[0], stop = q ? Math.min(tf, q.t) : tf; while (s.t < stop && mode === 'play') { tick(); if (mode === 'play' && prac && !script && s.t - lastMark > 7 * TPB && calmSpot()) mark(true); } if (!q || q.t > tf || mode !== 'play') break; queue.shift(); q.down ? press(s) : release(s); }
}
let idle = null;
function frame(ms) {
  requestAnimationFrame(frame); if (document.hidden) return; const gap = last ? ms - last : 16; if (last && gap < 10.4) return; last = ms; const dt = Math.min(.05, gap / 1000); if (lost) return;
  if (mode === 'home') { idleShow(dt); return; }
  if (!L) return; let tf = s.t;
  if (mode === 'play') { view.pace(gap); tf = clock.read() / spt(); if (tf - s.t > 1.2 * L.bpm / 60 * TPB) { if (!prac && act < 0 && s.t < 3 * TPB) return launch(); return pause('That was a long hitch, so the show stopped for you.'); } const to = Math.floor(tf); advance(to); if (mode !== 'play') tf = s.t; else tf = Math.max(tf, 0); }
  else if (mode === 'dead') { deadFor += Math.min(.5, gap / 1000); if (deadFor > .5) { launch(); tf = s.t; } }
  else if (mode === 'count') { const n = Math.ceil(count * 2); if (n !== $('#msg').n) { $('#msg').n = n; $('#msg').textContent = n || ''; $('#msg').classList.add('on'); sound.fx('ui'); } count -= Math.min(.3, gap / 1000); if (count <= 0) { $('#msg').classList.remove('on'); $('#msg').n = null; mode = 'play'; s.hold = held.size > 0; const from = s.t * spt(); clock = new Clock(from); sound.play(L.id, from); } }
  const f = Math.max(0, Math.min(1, tf - s.t)); view.calm = data.set.calm; paint(tf, dt, f);
  const p = along(s); $('#bar i').style.transform = `scaleX(${p.toFixed(4)})`; const t = pctOf(s) + '%'; if ($('#pct').textContent !== t) $('#pct').textContent = t;
}
function paint(tf, dt, f = 0) { const grounded = s.ground || s.dead; view.draw(L, s, tf, dt, { look: data.look, shake: data.set.shake, y: grounded ? s.y : s.y + (s.y - prevY) * f, flags: prac ? flags : null, spots: judge ? spots() : null, tier: mode === 'home' || !judge ? 0 : judge.tier, words, had: data.roses[L.id] || 0, still: mode === 'pause' || mode === 'count' }); }

// Behind the menu: the star strolls up to the first jump of the chosen song and waits there
function idleShow(dt) {
  const i = pick; if (!idle || idle.i !== i) { L = stage(i); idle = { i, L, s: start(L), t: (L.taps[0].b - 2.5) * TPB, end: (L.taps[0].b - .3) * TPB }; view.begin(L); s = idle.s; words = []; flags = []; }
  s = idle.s; view.calm = data.set.calm; idle.t = Math.min(idle.t + dt / spt() * .8, idle.end); while (s.t < idle.t && !s.dead) step(L, s); prevY = s.y; paint(idle.t, dt);
}

// ---- input
const inPlay = () => mode === 'play' || mode === 'dead' || mode === 'count' || mode === 'pause';
function down(key, stamp) { if (tuner) return tapTune(stamp); if (!inPlay()) return; const first = held.size === 0; held.add(key); if (mode === 'dead') { if (deadFor > .18 && first) launch(); return; } if (mode === 'play' && !script) { const t = at(stamp); if (!first) queue.push({ t, down: 0 }); queue.push({ t, down: 1 }); } }   // a second thumb is a fresh tap
function up(key, stamp) { if (!held.delete(key) || held.size) return; if (mode === 'play' && !script) queue.push({ t: at(stamp), down: 0 }); }
const at = stamp => { const t = stamp > 0 && Math.abs(performance.now() - stamp) < 250 ? stamp / 1000 : now(); return Math.max(s.t, queue.at(-1)?.t || 0, Math.round(clock.when(t) / spt())); };
const JUMPKEYS = ['Space', 'ArrowUp', 'KeyW', 'Enter', 'NumpadEnter'];
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const sheet = document.querySelector('.sheet:not([hidden])'), onButton = e.target.closest?.('button,input');
  if (e.code === 'Escape' || e.code === 'KeyP') { if (e.repeat) return; e.preventDefault(); if (tuner) return stopTune(); if (!$('#settings').hidden || !$('#cast').hidden) return closeSheet(); if (mode === 'pause') resume(); else pause(); return; }
  if (e.repeat) { if (JUMPKEYS.includes(e.code) && !(onButton && onButton.type === 'range')) e.preventDefault(); return; }
  if (tuner && JUMPKEYS.includes(e.code)) { e.preventDefault(); return down(e.code, e.timeStamp); }
  if (sheet) return;
  if (mode === 'home') { if (e.code === 'ArrowRight') turn(1); if (e.code === 'ArrowLeft') turn(-1); if ((e.code === 'Space' || e.code === 'Enter') && !onButton) { e.preventDefault(); begin(pick, false); } return; }
  if (JUMPKEYS.includes(e.code)) { e.preventDefault(); down(e.code, e.timeStamp); } if (e.code === 'KeyR' && inPlay() && mode !== 'pause') { sound.stop(.02); launch(); } if (e.code === 'KeyZ') mark(); if (e.code === 'KeyX') unmark();
});
addEventListener('keyup', e => { if (JUMPKEYS.includes(e.code)) { if (inPlay()) e.preventDefault(); up(e.code, e.timeStamp); } });
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; if (e.target.closest('button,input,label,.panel') && !tuner) return; if (e.target.closest('#tstop')) return; e.preventDefault(); if (mode !== 'pause') down('p' + e.pointerId, e.timeStamp); }, { passive: false });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => up('p' + e.pointerId, e.timeStamp));
addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); }); for (const k of ['touchmove', 'gesturestart', 'dblclick']) document.addEventListener(k, e => { if (!e.target.closest?.('.panel,input')) e.preventDefault(); }, { passive: false });
const away = () => { held.clear(); if (inPlay() || mode === 'load') pause('Paused while you were away.'); if (tuner) stopTune(); };
addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) { away(); sound.sleep(); } else { last = 0; if (sound.ctx) sound.wake(); } });
let lost = false; $('#cv').addEventListener('contextlost', e => { e.preventDefault(); lost = true; away(); }); $('#cv').addEventListener('contextrestored', () => { lost = false; view.back = null; view.vig = null; view.spr = {}; });
addEventListener('resize', () => { view.resize(); tip(); }); addEventListener('orientationchange', () => { if (mode === 'play') pause('Paused while you turned the screen.'); });

// ---- full screen
const fs = () => document.fullscreenElement || document.webkitFullscreenElement, canFull = document.fullscreenEnabled || document.webkitFullscreenEnabled;
function fullText() { for (const q of ['#full', '#pfull']) { show(q, !!canFull); $(q).textContent = fs() ? 'Leave full screen' : 'Full screen'; } }
function full() { const d = document.documentElement, p = fs() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d); p?.then?.(() => { if (fs()) screen.orientation?.lock?.('landscape').catch(() => {}); }).catch?.(() => {}); }
for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, () => { fullText(); if (!fs() && mode === 'play') pause('Paused, because full screen closed.'); });

// ---- the "turn your phone" tip: on the song list, upright phones only, gone for good once closed or once the phone has been turned
const coarse = matchMedia('(pointer:coarse)').matches; function tip(done) { const up = innerHeight > innerWidth; if (!data.turned && (done || (coarse && !up))) { data.turned = true; save(data); } show('#turn', coarse && up && innerWidth < 600 && !data.turned); }
$('#turnx').addEventListener('click', () => tip(true));

// ---- menus
const icon = (id, size) => { const o = document.createElement('canvas'); o.width = o.height = size * 2; const c = o.getContext('2d'); c.scale(size * 1.6, size * 1.6); c.translate(.625, .7); DRAW[id](c, .5, 1, 0); return o; };
function drawRoses(el, bits) { el.replaceChildren(...[0, 1, 2].map(i => { const o = document.createElement('canvas'); o.width = 80; o.height = 90; const c = o.getContext('2d'); c.scale(50, 50); c.translate(.8, .95); view.roseIcon(c); if (!(bits >> i & 1)) o.className = 'off'; return o; })); el.setAttribute('aria-label', `${[0, 1, 2].filter(i => bits >> i & 1).length} of 3 roses`); }
const kind = c => c.mode === 'hop' ? c.g < 0 ? 'up' : c.small ? 'small' : 'hop' : c.mode;
const ACT = { hop: { name: 'Jump', d: 'M3 20h18M5 15C7 4 14 4 17 14M17.500 14.500l-4-1.500M17.500 14.500l1.700-3.800' }, up: { name: 'Upside down', d: 'M3 4h18M5 9C7 20 14 20 17 10M17.500 9.500l-4 1.500M17.500 9.500l1.700 3.800' }, small: { name: 'Small steps', d: 'M3 20h18M4 16c1-6 4.300-6 5.300 0c1-6 4.300-6 5.300 0c1-6 4.300-6 5.300 0' }, fly: { name: 'Fly', d: 'M3 17c5 1 6-10 11-9s4 6 7 3M14 13l3.500-1' }, slide: { name: 'Slide', d: 'M3 18l6-11 5 9 6-10' }, flip: { name: 'Swap floor and ceiling', d: 'M3 3.500h18M3 20.500h18M8.500 17V7M5.500 10l3-3 3 3M15.500 7v10M12.500 14l3 3 3-3' } };
function actIcon(k) { const o = document.createElement('i'); o.className = 'ai'; o.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ACT[k].d}"/></svg>`; return o; }
function actRow(el, now = -1) { const d = LEVELS[pick], bits = lit(data, d.id); el.replaceChildren(...stage(pick).secs.map((c, i) => { const b = document.createElement('button'), k = kind(c), on = bits >> i & 1; b.className = (on ? 'lit ' : '') + (i === now ? 'now' : ''); b.setAttribute('aria-label', `Act ${i + 1}, ${ACT[k].name}${on ? ', lit' : ''}`); b.title = ACT[k].name; b.append(actIcon(k), String(i + 1)); b.addEventListener('click', () => { b.blur(); sound.wake(); begin(pick, false, i); }); return b; })); }
function acts() { const n = stage(pick).secs.length; let on = 0; for (let b = lit(data, LEVELS[pick].id); b; b &= b - 1) on++; $('#actinfo').innerHTML = on === n ? '<b>Every act lit</b>' : `Learn it act by act <b>${on} of ${n} lit</b>`; $('#acts').classList.toggle('full', on === n); actRow($('#acts .acts')); }
function card() { acts(); const d = LEVELS[pick], b = data.best[d.id] || 0, p = data.prac[d.id] || 0; $('#grade').textContent = `${pick + 1} of ${LEVELS.length} · ${d.grade}`; $('#name').textContent = d.name; $('#about').textContent = d.song; $('#bestv').textContent = b + '%'; $('#bestb').style.width = b + '%'; $('#pracv').textContent = p + '%'; $('#pracb').style.width = p + '%'; const tm = data.time[d.id] || 0; $('#timing').innerHTML = b >= 100 && tm ? `${starRow(starsFor(tm))}<b>${tm}% in time</b>` : `${starRow(0)}<span>${b >= 100 ? 'Play again for stars' : 'Finish for stars'}</span>`; drawRoses($('#roses'), data.roses[d.id] || 0); $('#dots').replaceChildren(...LEVELS.map((l, i) => { const o = document.createElement('i'); o.className = (i === pick ? 'on ' : '') + (data.best[l.id] >= 100 ? 'done' : ''); return o; })); }
function turn(d) { pick = (pick + d + LEVELS.length) % LEVELS.length; sound.fx('ui'); card(); }
function castList() { const n = CAST.filter(c => c.ok(data)).length; $('#castinfo').textContent = `${n} of ${CAST.length} have joined. They look different but play the same. Roses caught: ${roseCount(data)} of 18. Acts lit: ${litCount(data)} of ${ACT_TOTAL}.`; $('#grid').replaceChildren(...CAST.map(p => { const ok = p.ok(data), b = document.createElement('button'), t = document.createElement('small'); b.append(icon(p.id, 76), p.name); t.textContent = p.how; b.append(t); b.disabled = !ok; b.className = (ok ? '' : 'no ') + (data.look === p.id ? 'on' : ''); b.onclick = () => { data.look = p.id; save(data); sound.fx('mark'); castList(); }; return b; })); }
function closeSheet() { show('#cast', false); show('#settings', false); if (mode === 'pause') show('#paused', true); save(data); }
function settings() { const v = data.set; for (const k of ['music', 'sound', 'delay']) $('#' + k).value = v[k]; for (const k of ['mute', 'calm', 'shake']) $('#' + k).checked = v[k]; $('#delayv').textContent = v.delay + ' ms'; show('#paused', false); show('#settings', true); }
for (const k of ['music', 'sound', 'delay']) $('#' + k).addEventListener('input', e => { data.set[k] = +e.target.value; $('#delayv').textContent = data.set.delay + ' ms'; sound.set(data.set); if (k === 'sound') sound.fx('mark'); save(data); });
for (const k of ['mute', 'calm', 'shake']) $('#' + k).addEventListener('change', e => { data.set[k] = e.target.checked; sound.set(data.set); save(data); });
const on = (q, f) => $(q).addEventListener('click', e => { e.currentTarget.blur(); sound.wake(); f(); });
on('#prev', () => turn(-1)); on('#next', () => turn(1)); on('#play', () => begin(pick, false)); on('#practice', () => begin(pick, true)); on('#toCast', () => { castList(); show('#cast', true); sound.menu(); }); on('#toSet', settings); on('#pset', settings); on('#full', full); on('#pfull', full);
on('#pause', () => pause()); on('#resume', resume); on('#again', () => { flags = []; show('#paused', false); launch(); }); on('#swap', () => begin(pick, act < 0 && !prac)); on('#learn', () => begin(pick, false, $('#learn').act)); on('#quit', home); on('#whome', home); on('#wagain', () => begin(pick, prac, act)); on('#wnext', () => $('#wnext').go ? $('#wnext').go() : prac ? begin(pick, false) : pick < LEVELS.length - 1 ? begin(pick + 1, false) : home()); on('#mark', () => mark()); on('#unmark', unmark); for (const b of document.querySelectorAll('.back')) b.addEventListener('click', closeSheet);

// ---- setting the sound delay by tapping along: compares each tap with the click it was meant for
let tuner = null; on('#tune', async () => { show('#settings', false); show('#tuner', true); if (data.set.mute) $('#tinfo').textContent = 'Sound is muted, so there is nothing to tap to. Turn mute off first.'; else $('#tinfo').textContent = 'Listen for a moment, then tap anywhere or press Space on every click.'; await sound.load('fx'); if (sound.song) sound.stop(); const t0 = (sound.ctx?.currentTime || 0) + .6; tuner = { t0, off: [], n: 0 }; $('#tdots').replaceChildren(...Array.from({ length: 12 }, () => document.createElement('i'))); if (sound.ready) for (let i = 0; i < 40; i++) sound.fx('test', 1, i % 4 ? 1 : 1.3, t0 + i * .6); });
function tapTune(stamp) { const c = sound.ctx; if (!c) return; const lag = Math.min(.2, Math.max(0, (performance.now() - (stamp || performance.now())) / 1000)), t = c.currentTime - lag - (c.outputLatency || c.baseLatency || 0) - tuner.t0; if (t < .3) return; let d = t % .6; if (d > .42) d -= .6; if (++tuner.n > 2) { tuner.off.push(d); $('#tdots').children[tuner.off.length - 1]?.classList.add('on'); } if (tuner.off.length >= 12) { const a = tuner.off.sort((x, y) => x - y).slice(3, 9), m = a.reduce((x, y) => x + y) / 6; data.set.delay = Math.max(-100, Math.min(400, Math.round(m * 200) * 5)); save(data); stopTune(); } }
function stopTune() { tuner = null; show('#tuner', false); const v = data.set; sound.sfx?.disconnect(); if (sound.ctx) { sound.sfx = sound.ctx.createGain(); sound.sfx.connect(sound.master); sound.set(v, true); } settings(); if (mode === 'home') sound.menu(); } on('#tstop', stopTune);

addEventListener('pointerup', () => { if (mode === 'home' && !tuner) { sound.wake(); if (!sound.song && !sound.want) sound.menu(); } }, { passive: true });
fullText(); card(); tip(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw'))) navigator.serviceWorker.register('sw.js').catch(() => {});
// For the tests: play written presses through the real page, and look at the state.
window.__game = { data, sound, view, get s() { return s; }, get L() { return L; }, get mode() { return mode; }, get prac() { return prac; }, get act() { return act; }, get flags() { return flags; }, get clock() { return clock; }, get judge() { return judge; }, get sore() { return sore; }, begin, launch, pause, resume, home, mark, script(e) { script = e; si = 0; }, skip(sec) { const n = Math.round(sec / spt()); for (let i = 0; i < n && mode === 'play'; i++) tick(); }, trial(ev) { const L0 = L, go = (st, e) => { let i = 0; const at = []; while (!st.dead && !st.done) { while (i < e.length && e[i][0] <= st.t) { e[i][1] ? press(st) : release(st); i++; } step(L0, st); s = st; if (at && !st.dead && !st.done && st.t - lastMark > 7 * TPB && calmSpot()) { at.push(copy(st)); lastMark = st.t; } } return at; }; lastMark = 0; const at = go(start(L), ev), bad = []; for (const m of at) { const q = copy(m); q.fresh = false; go(q, ev.filter(e => e[0] >= m.t)); if (!q.done) bad.push(m.t); } home(); return [at.length, bad]; }, shoot(sec) { mode = 'play'; const n = Math.round(sec / spt()); while (s.t < n && mode === 'play') { tick(); if (n - s.t < 480 && s.t % 12 === 0) paint(s.t, 12 * spt()); } if (mode === 'play') mode = 'pause'; }, frame(dt = .016) { paint(s.t, dt); }, spt: () => spt() };
