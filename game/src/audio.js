// audio.js — Saltwind Spar: tiny WebAudio bleeps, no assets, no network.
// Everything is guarded: no AudioContext exists until the first user gesture, and
// every call is a no-op when sound cannot start (headless screenshots included).
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  /** Call from a user gesture; safe to call any number of times. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.enabled = true;
    } catch {
      this.enabled = false;
    }
  }

  blip(freq, dur, type = 'square', gain = 0.08, slide = 0) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  swing() { this.blip(320, 0.06, 'square', 0.04, -120); }
  hit() { this.blip(180, 0.09, 'square', 0.1, -80); }
  block() { this.blip(120, 0.07, 'triangle', 0.08); }
  special() { this.blip(520, 0.22, 'sawtooth', 0.07, 420); }
  ko() { this.blip(90, 0.5, 'sawtooth', 0.12, -50); }
  round() { this.blip(440, 0.12, 'sine', 0.08); }
}
