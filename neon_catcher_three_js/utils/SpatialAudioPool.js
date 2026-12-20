export class SpatialAudioPool {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.02, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTurretFire() {
    this._tone(180, 520, 0.14, 'sawtooth', 0.06, 0);
    this._tone(480, 140, 0.16, 'triangle', 0.07, 0.06);
  }

  playCatchHum() {
    this._tone(240, 420, 0.14, 'sine', 0.11, 0);
    this._tone(360, 540, 0.18, 'triangle', 0.07, 0.02);
  }

  playThrowZip(speed = 10) {
    const boost = Math.min(1.6, Math.max(0.8, speed / 10));
    this._tone(340 * boost, 1180 * boost, 0.15, 'sawtooth', 0.09, 0);
    this._tone(720 * boost, 260, 0.12, 'sine', 0.06, 0.04);
  }

  playCoreShatter() {
    this._tone(523.25, 1046.5, 0.24, 'triangle', 0.12, 0);
    this._tone(659.25, 1318.5, 0.28, 'sine', 0.1, 0.03);
    this._tone(783.99, 1567.98, 0.34, 'triangle', 0.09, 0.06);
  }

  playMineHit() {
    this._tone(150, 42, 0.32, 'sawtooth', 0.16, 0);
    this._tone(95, 36, 0.28, 'square', 0.1, 0.02);
  }

  playWaveClear() {
    this._tone(440, 440, 0.14, 'triangle', 0.1, 0);
    this._tone(554.37, 554.37, 0.14, 'triangle', 0.1, 0.1);
    this._tone(659.25, 880, 0.3, 'sine', 0.12, 0.2);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
