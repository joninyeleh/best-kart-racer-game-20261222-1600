/**
 * WebAudio synth for the kart racer.
 * Engine sounds, drift screech, mini-turbo, countdown beeps, collision sounds.
 * All sound is generated procedurally — no external audio assets.
 */

let audioCtx = null;
let masterGain = null;
let engineOscillator = null;
let engineGain = null;
let engineFilter = null;

/**
 * Initialize the audio system.
 * Must be called after user interaction (e.g., first keydown) to satisfy autoplay policies.
 */
export function initAudio() {
  if (audioCtx) return;

  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    audioCtx = new Ctor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(audioCtx.destination);

    // Engine sound: sawtooth oscillator through a lowpass filter
    engineOscillator = audioCtx.createOscillator();
    engineOscillator.type = 'sawtooth';
    engineOscillator.frequency.value = 60;
    engineOscillator.start();

    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 800;
    engineFilter.Q.value = 1;

    engineGain = audioCtx.createGain();
    engineGain.gain.value = 0;
    engineOscillator.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);
  } catch (e) {
    console.warn('Audio init failed:', e.message);
  }
}

/**
 * Update engine sound based on player speed.
 * @param {number} speed - Current player speed (px/s)
 */
export function updateEngineSound(speed) {
  if (!audioCtx || !engineOscillator) return;

  const normalized = Math.min(1, Math.abs(speed) / 800);
  const freq = 60 + normalized * 180;
  const gain = 0.02 + normalized * 0.15;

  try {
    engineOscillator.frequency.setTargetAtTime(freq, audioCtx.currentTime, 0.05);
    engineGain.gain.setTargetAtTime(gain, audioCtx.currentTime, 0.1);
  } catch (e) {
    // Ignore audio param errors
  }
}

/**
 * Play a short beep (for countdown and UI).
 * @param {number} frequency - Frequency in Hz
 * @param {number} duration - Duration in seconds
 * @param {number} volume - Volume 0..1
 */
export function playBeep(frequency, duration, volume = 0.5) {
  if (!audioCtx || !masterGain) return;

  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Ignore
  }
}

/**
 * Generate a short filtered noise burst (screech / thud).
 * @param {number} volume - Volume 0..1
 * @param {number} baseFreq - Base filter frequency
 * @param {number} duration - Duration in seconds
 */
function playNoiseBurst(volume, baseFreq, duration) {
  if (!audioCtx || !masterGain) return;

  try {
    const bufferSize = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * volume;
    }

    const source = audioCtx.createBufferSource();
    source.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = baseFreq;

    const gain = audioCtx.createGain();
    gain.gain.value = volume;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start();
  } catch (e) {
    // Ignore
  }
}

/**
 * Play drift screech sound (a short noise burst; sustained screech is not possible without an LFO loop).
 * @param {boolean} isDrifting - Whether the player is currently drifting
 */
export function playDriftScreech(isDrifting) {
  if (!isDrifting) return;
  playNoiseBurst(0.4, 2000, 0.15);
}

/**
 * Play mini-turbo boost sound.
 */
export function playMiniTurboSound() {
  if (!audioCtx || !masterGain) return;

  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  } catch (e) {
    // Ignore
  }
}

/**
 * Play collision sound.
 * @param {number} intensity - Collision intensity 0..1
 */
export function playCollisionSound(intensity) {
  if (!audioCtx || !masterGain) return;
  playNoiseBurst(intensity, 400, 0.2);
}

/**
 * Play engine sound based on speed (alias for updateEngineSound for compatibility).
 * @param {Object} audioEngine - Audio engine instance (unused, kept for API compatibility)
 * @param {number} speed - Current player speed (px/s)
 * @param {number} maxSpeed - Maximum player speed (unused, kept for API compatibility)
 */
export function playEngineSound(audioEngine, speed, maxSpeed) {
  updateEngineSound(speed);
}

/**
 * Play item sound effects.
 * @param {Object} audioEngine - Audio engine instance (unused, kept for API compatibility)
 * @param {string} type - Sound type: 'pickup' or 'hit'
 */
export function playItemSound(audioEngine, type) {
  switch (type) {
    case 'pickup':
      playBeep(800, 0.1, 0.3);
      break;
    case 'hit':
      playCollisionSound(0.5);
      break;
  }
}
