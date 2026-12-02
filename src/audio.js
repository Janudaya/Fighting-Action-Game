// Procedural Web Audio SFX Engine (no external audio assets required)
window.Game = window.Game || {};

window.Game.Audio = class TacticalAudio {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this._createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _noise(duration, filterFreq, filterType = 'bandpass', gainVal = 0.25, q = 1.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration);
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.2) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playShot(weaponId) {
    if (!this.ctx) return;
    if (weaponId === 'rifle') {
      this._noise(0.11, 1600, 'bandpass', 0.34, 0.7);
      this._tone(180, 55, 0.09, 'sawtooth', 0.22);
    } else if (weaponId === 'shotgun') {
      this._noise(0.24, 900, 'lowpass', 0.5, 0.6);
      this._tone(130, 35, 0.19, 'triangle', 0.38);
    } else if (weaponId === 'smg') {
      this._noise(0.065, 2400, 'bandpass', 0.25, 1.0);
      this._tone(230, 90, 0.055, 'sawtooth', 0.15);
    } else if (weaponId === 'sniper') {
      this._noise(0.32, 1100, 'lowpass', 0.58, 0.5);
      this._tone(160, 28, 0.28, 'sawtooth', 0.42);
    } else {
      // Tactical pistol
      this._noise(0.08, 2200, 'bandpass', 0.24, 1.2);
      this._tone(240, 75, 0.07, 'square', 0.16);
    }
  }

  playDodge() {
    this._noise(0.12, 1400, 'highpass', 0.16, 1.2);
    this._tone(320, 140, 0.1, 'sine', 0.12);
  }

  playUavPing() {
    this._tone(1100, 1500, 0.14, 'sine', 0.16);
    setTimeout(() => this._tone(1500, 1800, 0.16, 'sine', 0.12), 130);
  }

  playRage() {
    this._tone(90, 420, 0.35, 'sawtooth', 0.32);
    this._noise(0.38, 700, 'bandpass', 0.4, 0.8);
  }

  playGrenadeThrow() {
    this._tone(280, 180, 0.09, 'sine', 0.15);
  }

  playEnemyShot() {
    this._noise(0.09, 1300, 'bandpass', 0.14, 1.0);
    this._tone(150, 60, 0.07, 'sawtooth', 0.09);
  }

  playHitmarker(isCrit = false) {
    if (isCrit) {
      this._tone(1350, 900, 0.06, 'triangle', 0.22);
      this._tone(1800, 1400, 0.05, 'sine', 0.15);
    } else {
      this._tone(950, 650, 0.045, 'triangle', 0.16);
    }
  }

  playMeleeSwing(comboStep = 1) {
    const base = 260 + comboStep * 60;
    this._noise(0.11, 700 + comboStep * 200, 'bandpass', 0.18, 1.5);
    this._tone(base, 90, 0.1, 'sine', 0.12);
  }

  playMeleeHit(heavy = false) {
    if (heavy) {
      this._noise(0.18, 420, 'lowpass', 0.45, 0.8);
      this._tone(140, 32, 0.2, 'sawtooth', 0.35);
    } else {
      this._noise(0.11, 650, 'lowpass', 0.32, 0.9);
      this._tone(175, 48, 0.12, 'triangle', 0.26);
    }
  }

  playParrySuccess() {
    this._tone(980, 1480, 0.22, 'triangle', 0.3);
    this._tone(1960, 2400, 0.28, 'sine', 0.22);
    this._noise(0.15, 3200, 'highpass', 0.2, 1.2);
  }

  playParryRaise() {
    this._tone(420, 640, 0.07, 'sine', 0.1);
  }

  playExecute() {
    this._tone(110, 38, 0.35, 'sawtooth', 0.4);
    this._tone(660, 220, 0.28, 'triangle', 0.25);
    this._noise(0.25, 500, 'lowpass', 0.4, 0.8);
  }

  playReload() {
    this._tone(520, 380, 0.06, 'square', 0.1);
    setTimeout(() => this._tone(680, 880, 0.07, 'square', 0.11), 220);
  }

  playPlateInsert() {
    this._tone(340, 520, 0.11, 'triangle', 0.18);
    setTimeout(() => this._tone(520, 740, 0.12, 'triangle', 0.16), 140);
  }

  playExplosion() {
    this._noise(0.55, 340, 'lowpass', 0.65, 0.5);
    this._tone(95, 24, 0.48, 'sawtooth', 0.45);
  }

  playPlayerDamage() {
    this._tone(120, 52, 0.14, 'sawtooth', 0.25);
    this._noise(0.1, 450, 'lowpass', 0.2, 1.0);
  }

  playWaveStart() {
    this._tone(330, 440, 0.18, 'triangle', 0.16);
    setTimeout(() => this._tone(440, 660, 0.28, 'triangle', 0.18), 160);
  }
};
