// All sound is synthesized with WebAudio: engine, drift hiss, countdown,
// item jingles, hits, fanfare and a quiet marimba-ish race loop.
// Nothing loads from disk or network. Audio starts on first user gesture.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned oscillators through a lowpass, pitch follows speed.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineA = this.ctx.createOscillator(); this.engineA.type = 'sawtooth';
    this.engineB = this.ctx.createOscillator(); this.engineB.type = 'square';
    this.engineA.connect(this.engineFilter); this.engineB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineA.start(); this.engineB.start();
    // Drift hiss: filtered noise, gain follows drifting.
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    this.driftSrc = this.ctx.createBufferSource(); this.driftSrc.buffer = buffer; this.driftSrc.loop = true;
    this.driftFilter = this.ctx.createBiquadFilter(); this.driftFilter.type = 'bandpass'; this.driftFilter.frequency.value = 900;
    this.driftGain = this.ctx.createGain(); this.driftGain.gain.value = 0;
    this.driftSrc.connect(this.driftFilter); this.driftFilter.connect(this.driftGain); this.driftGain.connect(this.master);
    this.driftSrc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  updateEngine(speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + Math.abs(speedRatio) * 235;
    this.engineA.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineB.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + Math.abs(speedRatio) * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + Math.abs(speedRatio) * 0.05 : 0, t, 0.1);
    this.driftGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.05);
  }

  tone(freq, dur, { type = 'sine', vol = 0.18, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { vol = 0.2, freq = 800, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.55 : 0.22, { type: 'square', vol: 0.16 }); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, { type: 'triangle', vol: 0.16, delay: i * 0.06 })); }
  boost() { this.noise(0.7, { vol: 0.16, freq: 2400 }); this.tone(300, 0.6, { type: 'sawtooth', vol: 0.08, slide: 700 }); }
  shieldUp() { this.tone(520, 0.35, { type: 'sine', vol: 0.16, slide: 420 }); }
  launch() { this.tone(900, 0.4, { type: 'sawtooth', vol: 0.1, slide: -500 }); }
  splat() { this.noise(0.3, { vol: 0.2, freq: 500 }); }
  hit() { this.noise(0.35, { vol: 0.28, freq: 700 }); this.tone(160, 0.4, { type: 'square', vol: 0.16, slide: -90 }); }
  bump() { this.noise(0.12, { vol: 0.14, freq: 600 }); }
  pad() { this.tone(500, 0.3, { type: 'triangle', vol: 0.14, slide: 600 }); }
  lapJingle(final) { [523, 659, 784, final ? 1046 : 659].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.16, delay: i * 0.1 })); }
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.34, { type: 'triangle', vol: 0.2, delay: i * 0.16 })); }

  // Quiet pentatonic loop under the race; called every frame, steps itself.
  updateMusic(dt, racing) {
    if (!this.ctx || !racing || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.24;
    const bass = [110, 110, 131, 98, 110, 110, 165, 147];
    const lead = [440, 0, 523, 0, 659, 523, 0, 587, 440, 0, 392, 0, 440, 0, 0, 0];
    const step = this.musicStep++;
    if (step % 2 === 0) this.tone(bass[(step / 2) % bass.length], 0.22, { type: 'triangle', vol: 0.07 });
    const note = lead[step % lead.length];
    if (note) this.tone(note, 0.2, { type: 'sine', vol: 0.045 });
  }
}
