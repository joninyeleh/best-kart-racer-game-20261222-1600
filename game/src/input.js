/**
 * Input handling for the kart racer.
 * Maps keyboard input to player actions: steer, accelerate, brake, drift.
 */

import { PLAYER, GAME } from './config.js';

/**
 * Key codes for the game controls.
 * ← → or A/D for steer, ↑ for accelerate, ↓ for brake/reverse, Shift for drift
 */
const KEYS = {
  // Left/Right steer
  LEFT: 37,
  RIGHT: 39,
  A: 65,
  D: 68,

  // Accelerate
  UP: 38,

  // Brake/Reverse
  DOWN: 40,

  // Drift
  SHIFT: 16,

  // Screenshot
  F2: 113,

  // Pause
  ESC: 27,
};

/**
 * Current input state tracked each frame.
 */
export let inputState = {
  steer: 0,       // -1 (left), 0 (straight), 1 (right)
  accelerate: false,
  brake: false,
  drift: false,
  screenshot: false,
  pause: false,
};

/**
 * Initialize input event listeners.
 * Sets up keyboard listeners for game controls.
 */
export function initInput() {
  // Track key states
  const keyStates = new Set();

  window.addEventListener('keydown', (e) => {
    keyStates.add(e.code);

    // Handle steer: ← → or A/D
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      inputState.steer = -1;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      inputState.steer = 1;
    }

    // Accelerate: ↑
    if (e.code === 'ArrowUp') {
      inputState.accelerate = true;
    }

    // Brake/Reverse: ↓
    if (e.code === 'ArrowDown') {
      inputState.brake = true;
    }

    // Drift: Shift
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      inputState.drift = true;
    }

    // Screenshot: F2
    if (e.code === 'F2') {
      inputState.screenshot = true;
    }

    // Pause: Esc
    if (e.code === 'Escape') {
      inputState.pause = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    // Release steer
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      // Only release if not also pressing right
      if (!keyStates.has('ArrowRight') && !keyStates.has('KeyD')) {
        inputState.steer = 0;
      }
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      // Only release if not also pressing left
      if (!keyStates.has('ArrowLeft') && !keyStates.has('KeyA')) {
        inputState.steer = 0;
      }
    }

    // Release accelerate
    if (e.code === 'ArrowUp') {
      inputState.accelerate = false;
    }

    // Release brake
    if (e.code === 'ArrowDown') {
      inputState.brake = false;
    }

    // Release drift
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      inputState.drift = false;
    }

    // Screenshot release
    if (e.code === 'F2') {
      inputState.screenshot = false;
    }

    // Pause release
    if (e.code === 'Escape') {
      inputState.pause = false;
    }

    keyStates.delete(e.code);
  });

  // Also track mouse/touch for mobile if needed
  // Could add touch controls later

  console.log('Input system initialized');
}

/**
 * Get current input state snapshot.
 * @returns {Object} Current input state
 */
export function getInputState() {
  return {
    steer: inputState.steer,
    accelerate: inputState.accelerate,
    brake: inputState.brake,
    drift: inputState.drift,
    screenshot: inputState.screenshot,
    pause: inputState.pause,
  };
}

/**
 * Reset screenshot flag after it's been handled.
 */
export function clearScreenshotFlag() {
  inputState.screenshot = false;
}