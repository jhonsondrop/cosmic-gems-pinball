/**
 * Cosmic Gems Pinball - Procedural WebAudio Sound Synthesizer
 * Synthesizes crisp mechanical solenoids, cosmic chimes, electric slingshots,
 * ramp arpeggios, wormhole sweeps, and multiball chords without external assets.
 */

export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.015);
    }
    return this.muted;
  }

  playTone(fStart, fEnd, dur, wave = 'sine', amp = 0.24, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(30, fStart), t0);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(amp, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playNoise(dur, centerFreq, amp = 0.2, q = 2.0, delay = 0) {
    if (this.muted || !this.ctx || !this.master) return;
    const count = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, count, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < count; i++) ch[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerFreq;
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    const t0 = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(amp, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  playFlipper() {
    this.unlock();
    this.playNoise(0.035, 1150, 0.24, 1.5);
    this.playTone(165, 76, 0.045, 'triangle', 0.26);
  }

  playLaunch(power = 1) {
    this.unlock();
    const base = 175 + power * 185;
    this.playNoise(0.09, 950, 0.22, 1.2);
    this.playTone(base, base * 2.5, 0.22, 'sawtooth', 0.14);
    this.playTone(base * 1.5, base * 3.0, 0.18, 'sine', 0.16, 0.03);
  }

  playBumper(kind, idx = 0) {
    this.unlock();
    const scale = [440, 523.25, 587.33, 659.25, 783.99];
    const f = scale[idx % scale.length];
    if (kind === 'star') {
      this.playTone(f * 1.5, f * 2.0, 0.14, 'triangle', 0.22);
      this.playTone(f * 3.0, f * 2.8, 0.1, 'sine', 0.12, 0.02);
    } else {
      this.playTone(150, 65, 0.08, 'sine', 0.28);
      this.playTone(f, f * 1.24, 0.17, 'triangle', 0.22);
    }
  }

  playGemHit(idx = 0) {
    this.unlock();
    const notes = [587.33, 659.25, 783.99, 880, 1046.5];
    const f = notes[idx % notes.length];
    this.playTone(f, f * 1.02, 0.14, 'sine', 0.22);
    this.playTone(f * 2, f * 2.01, 0.11, 'triangle', 0.1, 0.015);
  }

  playSlingshot() {
    this.unlock();
    this.playNoise(0.06, 2200, 0.26, 2.2);
    this.playTone(310, 130, 0.08, 'square', 0.12);
  }

  playRollover() {
    this.unlock();
    this.playTone(740, 980, 0.08, 'sine', 0.16);
  }

  playRamp() {
    this.unlock();
    const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    arp.forEach((f, i) => this.playTone(f, f * 1.03, 0.16, 'triangle', 0.16, i * 0.045));
  }

  playWormhole() {
    this.unlock();
    this.playTone(180, 720, 0.36, 'sawtooth', 0.13);
    this.playTone(360, 160, 0.42, 'sine', 0.22, 0.08);
    this.playTone(880, 1320, 0.22, 'triangle', 0.15, 0.24);
  }

  playMultiball() {
    this.unlock();
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((f, i) => this.playTone(f, f, 0.35, 'triangle', 0.15, i * 0.05));
  }

  playBallSave() {
    this.unlock();
    this.playTone(440, 587.33, 0.12, 'triangle', 0.2);
    this.playTone(587.33, 880, 0.22, 'sine', 0.22, 0.09);
  }

  playStageUp() {
    this.unlock();
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((f, i) => this.playTone(f, f * 1.01, 0.22, 'sine', 0.18, i * 0.06));
  }

  playDrain() {
    this.unlock();
    this.playTone(280, 82, 0.36, 'sawtooth', 0.16);
    this.playTone(190, 62, 0.42, 'sine', 0.22, 0.05);
  }
}
