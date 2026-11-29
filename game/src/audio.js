// audio.js — all sound is synthesized WebAudio. One job: every effect
// and the background music, with no audio files and no network.
// Muted state lives here so M can toggle it from anywhere.
export class AudioSys {
  constructor() {
    this.ctx = null; this.muted = false; this.musicOn = false;
    this.musicTimer = null; this.step = 0;
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
  _tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return; const c = this.ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  }
  _noise(dur, vol, low) {
    if (this.muted) return; const c = this.ensure(); if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low || 1800;
    const g = c.createGain(); g.gain.value = vol || 0.2;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start();
  }
  hit(power) { this._noise(0.09, 0.22 + power * 0.1, 2400); this._tone(160, 0.1, 'square', 0.14, 55); }
  block() { this._tone(320, 0.07, 'triangle', 0.12, 220); this._noise(0.05, 0.1, 3200); }
  whoosh() { this._noise(0.14, 0.09, 900); }
  jump() { this._tone(240, 0.12, 'sine', 0.08, 520); }
  ko() { this._tone(90, 0.7, 'sawtooth', 0.2, 30); this._noise(0.5, 0.3, 900); }
  round() { this._tone(440, 0.12, 'square', 0.12); setTimeout(() => this._tone(660, 0.18, 'square', 0.12), 130); }
  select() { this._tone(660, 0.06, 'square', 0.1); }
  special() { this._tone(180, 0.3, 'sawtooth', 0.16, 900); this._noise(0.25, 0.18, 3000); }
  // Simple dusk-temple loop: slow pentatonic bass + sparse bell notes.
  // A timer, not a scheduler, so it survives tab throttling gracefully.
  startMusic() {
    if (this.musicOn || this.muted) return; this.musicOn = true; this.step = 0;
    const bass = [110, 0, 0, 98, 0, 0, 87, 0, 110, 0, 0, 130.8, 0, 0, 98, 0];
    const bell = [440, 0, 523, 0, 0, 587, 0, 0, 523, 0, 659, 0, 0, 587, 523, 0];
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const i = this.step % 16; this.step++;
      if (bass[i]) this._tone(bass[i], 0.5, 'triangle', 0.07);
      if (bell[i]) this._tone(bell[i], 0.7, 'sine', 0.045);
    }, 260);
  }
  stopMusic() { this.musicOn = false; if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } }
}
