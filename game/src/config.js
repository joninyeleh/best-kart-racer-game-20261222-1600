/**
 * Cinder Circuit — Ember Kart Grand Prix
 * Configuration and constants for the kart racer.
 *
 * The playfield is a fixed 1280x720 logical area;
 * the renderer scales it to the window.
 */

// Track segments: [x, y, width, height, angle] for pseudo-3D road
export const TRACK = {
  // Format: [x, y, width, height, angle_radians]
  // Each segment defines a road piece
  segments: [
    [640, 360, 400, 280, 0],          // Start straight
    [640, 360, 400, 280, -0.15],      // Slight left curve
    [640, 360, 400, 280, -0.30],      // sharper left
    [640, 360, 400, 280, -0.45],      // curve
    [640, 360, 400, 280, -0.60],      // near hairpin
    [640, 360, 400, 280, -0.75],      // hairpin left
    [640, 360, 400, 280, -0.90],      // exiting hairpin
    [640, 360, 400, 280, -1.0],       // slight right curve
    [640, 360, 400, 280, -1.1],       // medium right
    [640, 360, 400, 280, -1.2],       // right bend
    [640, 360, 400, 280, -1.3],       // sweeping right
    [640, 360, 400, 280, -1.4],       // approaching finish
    [640, 360, 400, 280, -1.5],       // final stretch
  ],
};

// Player kart tuning
export const PLAYER = {
  width: 64,
  height: 32,
  speed: 300,          // pixels per second
  reverseSpeed: 150,
  turnSpeed: 2.5,      // radians per second (speed-dependent)
  driftTurnMultiplier: 1.5,
  minDriftSpeed: 100,  // minimum speed to initiate drift
  maxDriftTime: 3.0,   // max drift time in seconds
  miniTurboBoost: 200, // extra speed on mini-turbo release
  miniTurboCooldown: 2.0, // cooldown between mini-turbos
};

// AI tuning
export const AI = {
  count: 3,
  skillLevels: [0.5, 0.7, 0.9], // per-kart skill (0-1, higher = better racing line)
  rubberBandStrength: 0.3,      // how much AI speeds up/down to stay competitive
  acceleration: 200,            // AI acceleration pixels/s²
  maxSpeed: 350,                // AI max speed
  turnSpeed: 3.0,               // AI turn speed radians/s
  slipProbability: 0.02,        // chance AI goes off-track
};

// Item system
export const ITEMS = {
  count: 8,          // number of items on track at once
  spawnRadius: 200,  // distance from player/karts to spawn items
  types: ['pepper', 'bubble', 'seeker', 'oil'], // item types
  respawnTime: 5.0,  // seconds before item respawns
};

// Physics / drift
export const PHYSICS = {
  drag: 0.99,          // air drag per frame
  groundDrag: 0.95,    // ground friction
  centrifugalFactor: 0.5, // drift turning power
  spinDuration: 2.0,   // seconds kart spins after hit
  invulnerableDuration: 3.0, // seconds invulnerable after hit
  screenWrap: true,    // wrap around screen edges
  pepperBoostSpeed: 300,
  bubbleShieldDuration: 3.0,
  nitroSpeed: 500,
};

// Countdown
export const COUNTDOWN = {
  duration: 2.0,      // total countdown time in seconds
  steps: [3, 2, 1, 0], // countdown numbers
  stepDelay: 0.5,     // delay between countdown steps in seconds
};

// Visuals
export const PALETTE = {
  backdrop: '#0a0a0f',
  sky: '#1a1a2e',
  road: '#1f1f2f',
  grass: '#2a4b3c',
  kerb: '#ffd700',
  player1: '#ff6b6b',    // Ember red
  player2: '#4ecdc4',    // teal
  ai: ['#ff8c42', '#ffe65c', '#ffe066'], // AI kart colors
  text: '#ffffff',
  miniMapBackground: '#111122',
  miniMapKart: '#00ff00',
  driftSparkColor: '#ffd700',
  boostColor: '#ff6b6b',
};

// HUD
export const HUD = {
  font: '16px system-ui',
  textColor: '#ffffff',
  backgroundColor: 'rgba(0,0,0,0.5)',
  barColor: '#ffd700',
  miniMapScale: 0.25,   // minimap scale factor
  miniMapOffsetX: 20,    // minimap X position
  miniMapOffsetY: 20,    // minimap Y position,
  lapColor: '#00ff00',
  speedColor: '#ffd700',
  timeColor: '#ffffff',
};

// Audio
export const AUDIO = {
  sampleRate: 44100,
  channelCount: 2,
};

// Game flow
export const GAME = {
  lapsRequired: 3,
  startCountdown: true,
  raceDuration: 120,   // maximum race time in seconds
  finishLineX: 640,    // finish line X position
  finishLineY: 30,     // finish line Y position (near start)
  itemDuration: 5.0,   // seconds before item auto-uses
};