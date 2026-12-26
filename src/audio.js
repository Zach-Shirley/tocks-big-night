// Plays the songs and keeps the one clock the whole game follows: how much of the song has been heard so far.
import { PRE, MARK, MENU, FX } from './tones.js';
export class Sound {
  constructor(set) { this.v = { ...set }; this.buf = {}; this.raw = {}; this.t0 = {}; this.song = null; this.want = null; }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  wake() {
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A({ latencyHint: 'interactive' });
      this.master = c.createGain(); this.meter = c.createAnalyser(); this.beat = c.createAnalyser(); this.beat.fftSize = 256; this.master.connect(this.meter); this.meter.connect(c.destination);
      this.mus = c.createGain(); this.sfx = c.createGain(); this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 20000; this.mus.connect(this.low); this.low.connect(this.master); this.sfx.connect(this.master); this.set(this.v, true); this.load('fx');
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  sleep() { this.ctx?.suspend().catch(() => {}); }
  // Each file starts with a click at a known moment. Finding it cancels whatever padding a browser's decoder adds.
  load(k) {
    const song = k !== 'fx' && k !== 'menu'; if (song) this.wanted = k;                                                   // the last song asked for is the one to keep
    if (!this.ctx) return Promise.resolve(null); if (this.buf[k]) return Promise.resolve(this.buf[k]);
    return this.raw[k] ||= fetch(`audio/${k}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then(b => {
      const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * .2); let i = 0; while (i < n && Math.abs(d[i]) < .1) i++; this.t0[k] = i < n ? i / b.sampleRate - MARK : 0;
      if (song && this.wanted !== k) { this.raw[k] = null; return null; }                                                 // another song was chosen while this one loaded
      if (song) for (const o of Object.keys(this.buf)) if (o !== 'fx' && o !== 'menu') { delete this.buf[o]; delete this.raw[o]; }      // one song in memory at a time
      return this.buf[k] = b;
    }).catch(() => { this.raw[k] = null; return null; });
  }
  set(v, now) { this.v = { ...v }; if (!this.ctx) return; const t = this.ctx.currentTime, g = (n, x) => now ? n.gain.value = x : n.gain.setTargetAtTime(x, t, .03); g(this.master, v.mute ? 0 : 1); g(this.mus, v.music ** 2 * .8); g(this.sfx, v.sound ** 2 * .8); }
  stop(fade = .04) { const o = this.song; this.song = null; this.want = null; if (!o) return; const t = this.ctx.currentTime; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, fade); o.s.stop(t + fade * 6); }
  // Starts a song so that `from` seconds after beat 0 is heard at once. Returns false if it is not loaded yet.
  play(k, from = 0) {
    this.stop(); const b = this.buf[k]; if (!b || !this.ready) return false; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), at = c.currentTime + .02, off = this.t0[k] + PRE + from;
    s.buffer = b; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + (from ? .06 : .008)); s.connect(g); g.connect(this.mus); s.start(at, Math.max(0, off)); this.song = { s, g, zero: at - from, k }; return true;
  }
  // Seconds of song heard so far (what is leaving the speaker now, not what was sent to it).
  heard() { const c = this.ctx; return c.currentTime - this.song.zero - (c.outputLatency || c.baseLatency || 0); }
  async menu() { this.want = 'menu'; if (!this.ctx) return; const b = await this.load('menu'); if (!b || this.want !== 'menu' || this.song) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = b; s.loop = true; s.loopStart = this.t0.menu + PRE; s.loopEnd = s.loopStart + MENU; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t, .5); s.connect(g); g.connect(this.mus); s.start(t, s.loopStart); this.song = { s, g, zero: t, k: 'menu' }; }
  fx(name, vol = 1, rate = 1, when = 0) { const b = this.buf.fx, d = FX[name]; if (!b || !d || !this.ready) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.sfx); s.start(when, this.t0.fx + d[0], d[1]); }
}
