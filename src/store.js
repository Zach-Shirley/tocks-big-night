// Saved progress, on this device only.
import { LEVELS } from './levels.js';
const KEY = 'tocks-big-night-v1';
const fresh = () => ({ best: {}, prac: {}, roses: {}, time: {}, takes: {}, jumps: 0, look: 'tock', seen: [], turned: false, set: { music: .8, sound: .7, mute: false, delay: 0, calm: null, shake: true } });
export function load() { const d = fresh(); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') { for (const k of ['best', 'prac', 'roses', 'time', 'takes']) if (o[k] && typeof o[k] === 'object') d[k] = o[k]; d.jumps = +o.jumps || 0; d.turned = o.turned === true; if (typeof o.look === 'string') d.look = o.look; if (Array.isArray(o.seen)) d.seen = o.seen; Object.assign(d.set, o.set); } } catch { /* unreadable: start clean */ } return d; }
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private window: play on without saving */ } }
export const roseCount = d => LEVELS.reduce((n, l) => n + [0, 1, 2].filter(i => (d.roses[l.id] || 0) >> i & 1).length, 0);
export const takeCount = d => Object.values(d.takes).reduce((a, b) => a + b, 0);
const won = id => d => d.best[id] >= 100;
// Performers, and what opens each one.
export const CAST = [
  { id: 'tock', name: 'Tock', how: 'The star of the show', ok: () => true, c: '#ffcf8a' },
  { id: 'snare', name: 'Rattle', how: 'Get 50% on any song', ok: d => Object.values(d.best).some(v => v >= 50), c: '#ff6b5e' },
  { id: 'bell', name: 'Ding', how: 'Finish Dress Rehearsal', ok: won('rehearsal'), c: '#ffd75e' },
  { id: 'record', name: 'Groove', how: 'Finish Brass Tacks', ok: won('brass'), c: '#ff8f5a' },
  { id: 'moon', name: 'Luna', how: 'Finish Midnight Waltz', ok: won('waltz'), c: '#c9c4ff' },
  { id: 'cog', name: 'Cog', how: 'Finish Clockwork', ok: won('clockwork'), c: '#7fe0cf' },
  { id: 'fiddle', name: 'Viola', how: 'Finish Broken Strings', ok: won('strings'), c: '#ff9a6e' },
  { id: 'mask', name: 'Maestro', how: 'Finish The Last Encore', ok: won('encore'), c: '#fff1d6' },
  { id: 'sock', name: 'Understudy', how: 'Start 100 takes', ok: d => takeCount(d) >= 100, c: '#9fd0ff' },
  { id: 'maraca', name: 'Shaker', how: 'Jump 1,000 times', ok: d => d.jumps >= 1000, c: '#9ee37d' },
  { id: 'rose', name: 'Rosie', how: 'Catch 6 roses', ok: d => roseCount(d) >= 6, c: '#ff4f6d' },
  { id: 'gold', name: 'Golden Tock', how: 'Catch all 18 roses', ok: d => roseCount(d) >= 18, c: '#ffe27a' },
];
