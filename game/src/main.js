/**
 * Main game loop and race logic for the kart racer.
 * Handles the fixed-step game loop, countdown lights, lap tracking,
 * item system, AI management, and race completion.
 */

import { TRACK, PLAYER, AI, ITEMS, PHYSICS, GAME, COUNTDOWN, HUD, PALETTE } from './config.js';
import { initInput, getInputState, clearScreenshotFlag } from './input.js';
import { initRendering, renderGame } from './render.js';
import { PlayerKart } from './karts.js';
import { AIKart } from './karts.js';
import { pickUpItem, useItem, updateItem, processItemEffects, ITEM_TYPES } from './items.js';
import { initAudio, playBeep, playCollisionSound, playEngineSound, playItemSound } from './audio.js';

// Parse URL query for staging screenshots
function parseStagingQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = parseInt(params.get('seed') || '1', 10);
  return { shot, seed };
}

// Game state
let gameLoop = null;
let lastTimestamp = 0;
let accumulatedTime = 0;
const FIXED_DT = 1 / 60; // 60 FPS fixed step

// Staging mode
const { shot, seed } = parseStagingQuery();
const isStaging = !!shot;

// Game state object - shared with render.js for staging
const gameState = {
  raceStarted: false,
  raceOver: false,
  startTime: 0,
  lap: 1,
  lapsRequired: GAME.lapsRequired,
  timer: 0,
  playerPosition: 1,
  totalKarts: 1 + AI.count,
  countdown: 3,
  countdownTimer: 0,
  countdownNumbers: COUNTDOWN.steps,
  countdownStepDelay: COUNTDOWN.stepDelay,
  finishedLaps: 0,
};

// Export gameState for render.js access
window.gameState = gameState;

// Create player kart
const playerKart = new PlayerKart(640, 300);

// Export player kart for rendering
window.playerKart = playerKart;

// Create AI karts
const aiKarts = [];
for (let i = 0; i < AI.count; i++) {
  aiKarts.push(new AIKart(i + 1, AI.skillLevels[i]));
}

// Attach AI karts to window for rendering access
window.aiKarts = aiKarts;

// Countdown state
let countdownState = {
  value: 3,
  timer: 0,
  stepDelay: COUNTDOWN.stepDelay,
  active: false,
  startTime: 0,
};

// Initialize audio
let audioEngine = null;
let audioInitialized = false;

// Apply staging setup based on shot type
function applyStagingSetup() {
  if (!isStaging) return;

  // Seed random for deterministic screenshots
  Math.seed = seed;
  Math.seededRandom = function() {
    Math.seed = (Math.seed * 9301 + 49297) % 233280;
    return Math.seed / 233280;
  };

  // Helper to sync countdown state to gameState for rendering
  function syncCountdown() {
    gameState.countdown = countdownState.value;
    gameState.countdownTimer = countdownState.timer;
    gameState.countdownNumbers = COUNTDOWN.steps;
    gameState.countdownStepDelay = COUNTDOWN.stepDelay;
  }

  switch (shot) {
    case 'cover':
      // Title screen - race not started, show countdown at 3
      gameState.raceStarted = false;
      gameState.raceOver = false;
      countdownState.active = true;
      countdownState.value = 3;
      countdownState.timer = COUNTDOWN.stepDelay;
      syncCountdown();
      playerKart.x = 640;
      playerKart.y = 300;
      playerKart.speed = 0;
      playerKart.angle = 0;
      playerKart.item = ITEM_TYPES.NITRO;
      for (let i = 0; i < aiKarts.length; i++) {
        aiKarts[i].x = 640 + (i + 1) * 80;
        aiKarts[i].y = 600;
        aiKarts[i].speed = 0;
        aiKarts[i].angle = Math.PI;
      }
      break;

    case 'grid':
      // Starting grid - countdown at 1 (GO!)
      gameState.raceStarted = false;
      gameState.raceOver = false;
      countdownState.active = true;
      countdownState.value = 1;
      countdownState.timer = COUNTDOWN.stepDelay;
      syncCountdown();
      playerKart.x = 640;
      playerKart.y = 300;
      playerKart.speed = 0;
      playerKart.angle = 0;
      playerKart.item = ITEM_TYPES.BUBBLE_SHIELD;
      for (let i = 0; i < aiKarts.length; i++) {
        aiKarts[i].x = 640 + (i + 1) * 80;
        aiKarts[i].y = 600;
        aiKarts[i].speed = 0;
        aiKarts[i].angle = Math.PI;
      }
      break;

    case 'item':
      // Mid-race with item active
      gameState.raceStarted = true;
      gameState.raceOver = false;
      gameState.startTime = performance.now() / 1000 - 30; // 30 seconds into race
      gameState.lap = 2;
      gameState.timer = 30;
      countdownState.active = false;
      playerKart.x = 640;
      playerKart.y = 360;
      playerKart.speed = PLAYER.speed;
      playerKart.angle = 0;
      playerKart.item = ITEM_TYPES.PEPPER_BOOST;
      playerKart.itemTimer = GAME.itemDuration;
      for (let i = 0; i < aiKarts.length; i++) {
        aiKarts[i].x = 500 + i * 100;
        aiKarts[i].y = 200 + i * 150;
        aiKarts[i].speed = AI.maxSpeed * 0.8;
        aiKarts[i].angle = 0;
        aiKarts[i].item = i === 0 ? ITEM_TYPES.OIL_SLICK : null;
        aiKarts[i].itemTimer = GAME.itemDuration;
      }
      break;

    case 'finish':
      // Race complete screen
      gameState.raceStarted = false;
      gameState.raceOver = true;
      gameState.lap = GAME.lapsRequired;
      gameState.timer = 45.5;
      gameState.startTime = performance.now() / 1000 - 45.5;
      countdownState.active = false;
      playerKart.x = 640;
      playerKart.y = 30;
      playerKart.speed = 0;
      playerKart.angle = 0;
      playerKart.item = null;
      for (let i = 0; i < aiKarts.length; i++) {
        aiKarts[i].x = 640 + (i + 1) * 60;
        aiKarts[i].y = 100 + i * 40;
        aiKarts[i].speed = 0;
        aiKarts[i].angle = Math.PI;
      }
      break;
  }

  console.log(`Staging mode: ${shot}, seed: ${seed}`);
}

// Initialize the game
export function initGame() {
  // Apply staging setup BEFORE initializing rendering
  applyStagingSetup();

  // Get canvas element
  const canvasEl = document.getElementById('gameCanvas');
  if (!canvasEl) {
    console.error('Game canvas not found!');
    return;
  }

  // Initialize rendering
  initRendering(canvasEl);

  // Initialize input
  initInput();

  // Initialize audio (on first user interaction)
  canvasEl.addEventListener('click', initAudioOnce, { once: true });
  canvasEl.addEventListener('keydown', initAudioOnce, { once: true });

  // Set up canvas
  canvasEl.width = 1280;
  canvasEl.height = 720;

  // Start the game loop
  gameLoop = setInterval(updateGameLoop, 1000 / 60);

  console.log('Game initialized');
}

/**
 * Initialize audio once on first user interaction.
 */
function initAudioOnce() {
  if (!audioInitialized) {
    audioEngine = initAudio();
    audioInitialized = true;
    console.log('Audio initialized');
  }
}

/**
 * Update game loop - called at 60 FPS.
 */
function updateGameLoop() {
  // In staging mode, render once and stop the loop
  if (isStaging) {
    // Sync countdown state to gameState for rendering
    gameState.countdown = countdownState.value;
    gameState.countdownTimer = countdownState.timer;

    const cameraAngle = playerKart.angle;
    renderGame(FIXED_DT, cameraAngle);
    if (gameLoop) {
      clearInterval(gameLoop);
      gameLoop = null;
    }
    return;
  }

  const now = performance.now() / 1000; // seconds
  const dt = now - lastTimestamp;
  lastTimestamp = now;
  accumulatedTime += dt;

  // Process fixed-step updates
  while (accumulatedTime >= FIXED_DT) {
    updateGameState(FIXED_DT);
    accumulatedTime -= FIXED_DT;
  }

  // Render frame - use player kart angle for camera
  const cameraAngle = playerKart.angle;
  renderGame(FIXED_DT, cameraAngle);
}

/**
 * Update game state with fixed timestep.
 * @param {number} dt - Fixed delta time in seconds
 */
function updateGameState(dt) {
  // Get current input
  const input = getInputState();

  // Handle countdown
  if (countdownState.active) {
    countdownState.timer -= dt;
    if (countdownState.timer <= 0) {
      countdownState.value--;
      countdownState.timer = countdownState.stepDelay;

      if (countdownState.value <= 0) {
        countdownState.active = false;
        gameState.raceStarted = true;
        gameState.startTime = performance.now() / 1000;
      }
    }
    return;
  }

  // If race hasn't started with countdown
  if (!gameState.raceStarted) {
    // Start countdown on first input or after delay
    if (input.accelerate || input.drift) {
      startRace();
    }
    return;
  }

  // Update game timer
  if (gameState.startTime > 0) {
    gameState.timer = performance.now() / 1000 - gameState.startTime;
  }

  // Update player kart
  playerKart.handleInput(input.steer, input.accelerate, input.brake, input.drift, dt);
  playerKart.update(dt, playerKart.angle);

  // Update item timer
  playerKart.updateItem(dt);

  // Play engine sound
  if (audioEngine) {
    playEngineSound(audioEngine, playerKart.speed, PLAYER.speed);
  }

  // Check for item pickup
  checkItemPickup();

  // Update AI karts
  for (const aiKart of aiKarts) {
    const worldState = {
      player: {
        x: playerKart.x,
        y: playerKart.y,
        speed: playerKart.speed,
        angle: playerKart.angle
      },
      cameraAngle: playerKart.angle
    };
    aiKart.update(dt, worldState);
  }

  // Update AI items
  for (const aiKart of aiKarts) {
    updateItem(aiKart, dt);
    processItemEffects(aiKart, [playerKart, ...aiKarts], dt);
  }

  // Check collisions
  checkCollisions();

  // Check lap completion
  checkLapCompletion();

  // Check race over
  checkRaceOver();
}

/**
 * Start the race (begin countdown).
 */
function startRace() {
  countdownState.active = true;
  countdownState.value = 3;
  countdownState.timer = COUNTDOWN.stepDelay; // Use stepDelay for first step

  // Reset positions
  playerKart.x = 640;
  playerKart.y = 300;
  playerKart.speed = 0;
  playerKart.angle = 0;
  for (const aiKart of aiKarts) {
    aiKart.x = 640 + aiKart.index * 80;
    aiKart.y = 600;
    aiKart.speed = 0;
    aiKart.angle = Math.PI;
  }
}

/**
 * Check for item pickups on the track.
 * Simplified: item zones at fixed positions along the track.
 */
function checkItemPickup() {
  // Item zone positions (x, y) along the track
  const itemZones = [
    { x: 640, y: 360 },
    { x: 500, y: 200 },
    { x: 800, y: 500 },
    { x: 400, y: 450 },
    { x: 900, y: 300 },
    { x: 350, y: 600 },
    { x: 950, y: 100 },
    { x: 300, y: 150 }
  ];

  const pickupRadius = 50; // pixels

  for (const zone of itemZones) {
    const distance = Math.hypot(playerKart.x - zone.x, playerKart.y - zone.y);
    if (distance < pickupRadius && !playerKart.item) {
      // Roll item based on player position
      const itemType = pickUpItem(playerKart, gameState.playerPosition, gameState.totalKarts);
      console.log(`Player picked up: ${itemType}`);

      // Play item pickup sound
      if (audioEngine) {
        playItemSound(audioEngine, 'pickup');
      }
      break; // Only pick up one item per frame
    }
  }
}

/**
 * Check collisions between karts and track boundaries.
 */
function checkCollisions() {
  // Player kart collisions with AI karts
  for (const aiKart of aiKarts) {
    const distance = Math.hypot(
      playerKart.x - aiKart.x,
      playerKart.y - aiKart.y
    );

    // If karts are close enough and player is not invulnerable
    if (distance < PLAYER.width && playerKart.invulnerable <= 0) {
      // Player hit by AI kart - spin out
      playerKart.hit();

      // Play hit sound
      if (audioEngine) {
        playItemSound(audioEngine, 'hit');
      }
    }
  }

  // AI karts hitting each other (simplified)
  for (let i = 0; i < aiKarts.length; i++) {
    for (let j = i + 1; j < aiKarts.length; j++) {
      const distance = Math.hypot(
        aiKarts[i].x - aiKarts[j].x,
        aiKarts[i].y - aiKarts[j].y
      );

      if (distance < PLAYER.width) {
        // Simple bounce apart
        aiKarts[i].x += 20;
        aiKarts[j].x -= 20;
      }
    }
  }
}

/**
 * Check lap completion for player.
 */
function checkLapCompletion() {
  const finishLineX = GAME.finishLineX;
  const finishLineY = GAME.finishLineY;

  // Check if player crossed the finish line (near start position)
  // Using playerKart position, not PLAYER config
  if (playerKart.y < finishLineY + 50 && playerKart.y > finishLineY - 50 && Math.abs(playerKart.x - finishLineX) < 100) {
    // Only count lap if moving in correct direction (y decreasing toward finish)
    if (playerKart.speed > 0) {
      gameState.lap++;
      console.log(`Lap ${gameState.lap} completed!`);

      if (gameState.lap > gameState.lapsRequired) {
        gameState.raceOver = true;
      }
    }
  }
}

/**
 * Check if race is over (laps completed or time limit).
 */
function checkRaceOver() {
  // Check time limit
  if (gameState.startTime > 0) {
    const elapsed = performance.now() / 1000 - gameState.startTime;
    if (elapsed > GAME.raceDuration) {
      gameState.raceOver = true;
    }
  }

  if (gameState.raceOver) {
    // Stop game loop
    if (gameLoop) {
      clearInterval(gameLoop);
      gameLoop = null;
    }

    // Display race results
    displayRaceResults();
  }
}

/**
 * Display race results.
 */
function displayRaceResults() {
  const canvasEl = document.getElementById('gameCanvas');
  const ctx = canvasEl.getContext('2d');

  // Clear and show results
  ctx.fillStyle = '#0a0a0f';
  ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);

  ctx.fillStyle = '#ffffff';
  ctx.font = '32px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillText('RACE COMPLETE', canvasEl.width / 2, canvasEl.height / 2 - 50);

  const minutes = Math.floor(gameState.timer / 60);
  const seconds = Math.floor(gameState.timer % 60);

  ctx.fillText(`Final Lap: ${gameState.lap}`, canvasEl.width / 2, canvasEl.height / 2);
  ctx.fillText(`Time: ${minutes}:${seconds.toString().padStart(2, '0')}`, canvasEl.width / 2, canvasEl.height / 2 + 50);

  ctx.fillText('Press F2 to screenshot or Esc to exit', canvasEl.width / 2, canvasEl.height / 2 + 100);
}

// initGame is already exported above

// Auto-initialize on module load
function autoInit() {
  initGame();

  // For staging mode: render first frame SYNCHRONOUSLY so Chrome --screenshot captures it
  if (isStaging) {
    // Canvas should already be initialized by initGame
    // Force one render pass with current staging state
    const canvasEl = document.getElementById('gameCanvas');
    if (canvasEl && canvasEl.width > 0 && canvasEl.height > 0) {
      // Sync countdown state to gameState for rendering
      gameState.countdown = countdownState.value;
      gameState.countdownTimer = countdownState.timer;

      const cameraAngle = playerKart.angle;
      renderGame(FIXED_DT, cameraAngle);
      console.log('Staging: Initial synchronous render complete');
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoInit);
} else {
  autoInit();
}