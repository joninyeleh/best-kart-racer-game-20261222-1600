/**
 * Rendering system for the kart racer.
 * Full pseudo-3D rendering with detailed track, karts, items, HUD.
 */

import { TRACK, PLAYER, AI, ITEMS, PHYSICS, PALETTE, GAME, HUD, COUNTDOWN } from './config.js';
import { getInputState } from './input.js';
import { renderTrack } from './track.js';

/**
 * Canvas and rendering context.
 */
let canvas = null;
let ctx = null;
let width = 1280;
let height = 720;

/**
 * Game state - use shared state from main.js
 */
function getGameState() {
  return window.gameState || {
    raceStarted: false,
    raceOver: false,
    lap: 1,
    lapsRequired: GAME.lapsRequired,
    timer: 0,
    startTime: 0,
    countdown: 0,
    countdownTimer: 0,
    countdownNumbers: COUNTDOWN.steps,
    countdownStepDelay: COUNTDOWN.stepDelay,
    finishedLaps: 0,
    playerPosition: 1,
  };
}

/**
 * Initialize canvas and rendering context.
 * @param {HTMLElement} canvasEl - Canvas element to use
 */
export function initRendering(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext('2d');

  // Set canvas size
  resizeCanvas();

  // Handle resize
  window.addEventListener('resize', resizeCanvas);

  console.log('Rendering system initialized');
}

/**
 * Resize canvas to match window size.
 * In staging mode, force 1280x720 for consistent screenshots.
 */
function resizeCanvas() {
  // Check if we're in staging mode (via URL query params)
  const params = new URLSearchParams(window.location.search);
  const isStaging = !!params.get('shot');

  if (isStaging) {
    // Force 1280x720 for staging screenshots
    canvas.width = 1280;
    canvas.height = 720;
    width = 1280;
    height = 720;
    return;
  }

  const maxWidth = 1600;
  const maxHeight = 900;

  // Calculate aspect ratio preserving scale
  const canvasRatio = 1280 / 720;
  const windowRatio = window.innerWidth / window.innerHeight;

  let cw, ch;
  if (windowRatio > canvasRatio) {
    cw = maxWidth;
    ch = maxWidth / canvasRatio;
  } else {
    ch = maxHeight;
    cw = maxHeight * canvasRatio;
  }

  canvas.width = cw;
  canvas.height = ch;

  // Center the logical 1280x720 area
  canvas.style.width = '100%';
  canvas.style.height = '100%';

  width = cw;
  height = ch;
}

/**
 * Draw the countdown lights before race start.
 * @param {number} dt - Delta time in seconds
 */
function drawCountdown(dt) {
  const gs = getGameState();
  if (gs.countdown <= 0) return;

  gs.countdownTimer -= dt;
  if (gs.countdownTimer <= 0) {
    gs.countdown--;
    gs.countdownTimer = gs.countdownNumbers.includes(gs.countdown + 1)
      ? gs.countdownStepDelay
      : gs.countdownStepDelay;
  }

  if (gs.countdown > 0) {
    // Draw countdown number with glow
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 30;
    ctx.fillText(String(gs.countdown), width / 2, height / 2 - 20);
    ctx.shadowBlur = 0;

    // Draw "GET READY" below
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 4;
    ctx.fillText('GET READY', width / 2, height / 2 + 60);
    ctx.shadowBlur = 0;
  } else if (gs.countdown === 0) {
    // GO!
    ctx.fillStyle = '#00ff44';
    ctx.font = 'bold 140px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#00ff44';
    ctx.shadowBlur = 40;
    ctx.fillText('GO!', width / 2, height / 2);
    ctx.shadowBlur = 0;
  }
}

/**
 * Render a detailed kart sprite (rear-view) with all visual details.
 * @param {Object} kart - Kart object with x, y, angle, speed, color, item, etc.
 * @param {number} cameraAngle - Current camera angle
 * @param {number} scale - Perspective scale factor
 * @param {number} screenX - Screen X position
 * @param {number} screenY - Screen Y position
 * @param {boolean} isPlayer - Whether this is the player kart
 */
function renderKartSprite(kart, cameraAngle, scale, screenX, screenY, isPlayer) {
  const { color, angle, speed, item, shield, boost, isDrifting, driftTime, spinOut } = kart;

  // Base dimensions at scale 1.0
  const baseWidth = 64;
  const baseHeight = 48;
  const w = baseWidth * scale;
  const h = baseHeight * scale;

  // Kart body colors
  const bodyColor = color;
  const bodyDark = shadeColor(color, -30);
  const bodyLight = shadeColor(color, 20);
  const accentColor = isPlayer ? '#ffd700' : '#ff4444';

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(angle);

  // Spin out rotation
  if (spinOut && spinOut > 0) {
    ctx.rotate(spinOut * Math.PI * 2);
  }

  // Drift angle offset
  if (isDrifting && driftTime > 0) {
    const driftAngle = (isDrifting > 0 ? 1 : -1) * 0.3 * Math.min(1, driftTime / 0.5);
    ctx.rotate(driftAngle);
  }

  // ========== KART BODY ==========
  // Main body (rounded rectangle shape)
  const bodyGradient = ctx.createLinearGradient(-w/2, -h/2, -w/2, h/2);
  bodyGradient.addColorStop(0, bodyLight);
  bodyGradient.addColorStop(0.5, bodyColor);
  bodyGradient.addColorStop(1, bodyDark);

  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  // Rounded rect for kart body
  const radius = 8 * scale;
  ctx.moveTo(-w/2 + radius, -h/2);
  ctx.lineTo(w/2 - radius, -h/2);
  ctx.quadraticCurveTo(w/2, -h/2, w/2, -h/2 + radius);
  ctx.lineTo(w/2, h/2 - radius);
  ctx.quadraticCurveTo(w/2, h/2, w/2 - radius, h/2);
  ctx.lineTo(-w/2 + radius, h/2);
  ctx.quadraticCurveTo(-w/2, h/2, -w/2, h/2 - radius);
  ctx.lineTo(-w/2, -h/2 + radius);
  ctx.quadraticCurveTo(-w/2, -h/2, -w/2 + radius, -h/2);
  ctx.closePath();
  ctx.fill();

  // Body highlight
  ctx.strokeStyle = shadeColor(bodyLight, 40);
  ctx.lineWidth = 2 * scale;
  ctx.stroke();

  // ========== COCKPIT / SEAT AREA ==========
  const cockpitGradient = ctx.createLinearGradient(0, -h/3, 0, h/3);
  cockpitGradient.addColorStop(0, '#1a1a2e');
  cockpitGradient.addColorStop(1, '#0a0a1a');
  ctx.fillStyle = cockpitGradient;
  ctx.beginPath();
  ctx.roundRect(-w * 0.25, -h * 0.35, w * 0.5, h * 0.7, 4 * scale);
  ctx.fill();

  // Cockpit edge
  ctx.strokeStyle = '#333344';
  ctx.lineWidth = 1 * scale;
  ctx.stroke();

  // ========== DRIVER HELMET ==========
  const helmetX = 0;
  const helmetY = -h * 0.25;
  const helmetR = 14 * scale;

  // Helmet body
  const helmetGradient = ctx.createRadialGradient(helmetX - 3 * scale, helmetY - 3 * scale, 0, helmetX, helmetY, helmetR);
  helmetGradient.addColorStop(0, isPlayer ? '#ffd700' : '#ff6666');
  helmetGradient.addColorStop(1, isPlayer ? '#cc9900' : '#aa3333');
  ctx.fillStyle = helmetGradient;
  ctx.beginPath();
  ctx.arc(helmetX, helmetY, helmetR, 0, Math.PI * 2);
  ctx.fill();

  // Helmet visor
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.beginPath();
  ctx.ellipse(helmetX, helmetY - 2 * scale, helmetR * 0.7, helmetR * 0.4, 0, 0, Math.PI);
  ctx.fill();

  // Visor reflection
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.ellipse(helmetX - 2 * scale, helmetY - 4 * scale, helmetR * 0.3, helmetR * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  // ========== REAR WHEELS ==========
  const wheelR = 16 * scale;
  const wheelY = h * 0.28;
  const wheelOffsetX = w * 0.38;

  for (let side = -1; side <= 1; side += 2) {
    const wx = side * wheelOffsetX;

    // Wheel tire
    const tireGradient = ctx.createRadialGradient(wx - 2 * scale, wheelY - 2 * scale, 0, wx, wheelY, wheelR);
    tireGradient.addColorStop(0, '#2a2a2a');
    tireGradient.addColorStop(1, '#0a0a0a');
    ctx.fillStyle = tireGradient;
    ctx.beginPath();
    ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
    ctx.fill();

    // Wheel rim
    const rimGradient = ctx.createRadialGradient(wx, wheelY, 0, wx, wheelY, wheelR * 0.6);
    rimGradient.addColorStop(0, '#aaaaaa');
    rimGradient.addColorStop(1, '#666666');
    ctx.fillStyle = rimGradient;
    ctx.beginPath();
    ctx.arc(wx, wheelY, wheelR * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Rim spokes
    ctx.strokeStyle = '#888888';
    ctx.lineWidth = 1.5 * scale;
    for (let s = 0; s < 5; s++) {
      const spokeAngle = (s / 5) * Math.PI * 2 + (speed * 0.01 % (Math.PI * 2));
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(spokeAngle) * wheelR * 0.2, wheelY + Math.sin(spokeAngle) * wheelR * 0.2);
      ctx.lineTo(wx + Math.cos(spokeAngle) * wheelR * 0.55, wheelY + Math.sin(spokeAngle) * wheelR * 0.55);
      ctx.stroke();
    }

    // Wheel highlight
    ctx.strokeStyle = '#444444';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(wx, wheelY, wheelR * 0.95, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ========== EXHAUST PIPE ==========
  const exhaustX = w * 0.3;
  const exhaustY = h * 0.15;
  const exhaustGradient = ctx.createLinearGradient(-w/2, 0, -w/2 - 15 * scale, 0);
  exhaustGradient.addColorStop(0, '#555555');
  exhaustGradient.addColorStop(1, '#222222');
  ctx.fillStyle = exhaustGradient;
  ctx.beginPath();
  ctx.roundRect(-w/2 - 15 * scale, exhaustY - 4 * scale, 15 * scale, 8 * scale, 4 * scale);
  ctx.fill();

  // Exhaust glow when boosting
  if (boost && boost > 0) {
    ctx.shadowColor = '#ff8800';
    ctx.shadowBlur = 15 * scale;
    ctx.fillStyle = 'rgba(255, 140, 0, 0.6)';
    ctx.beginPath();
    ctx.arc(-w/2 - 18 * scale, exhaustY, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // ========== ITEM BOX ON KART ==========
  if (item) {
    const itemBoxSize = 18 * scale;
    const itemBoxX = -w/2 - itemBoxSize - 5 * scale;
    const itemBoxY = -h/2 - 5 * scale;

    // Rotating cube
    const rot = Date.now() / 300 % (Math.PI * 2);
    ctx.save();
    ctx.translate(itemBoxX + itemBoxSize/2, itemBoxY + itemBoxSize/2);
    ctx.rotate(rot);

    // Cube faces
    const cubeGradient = ctx.createLinearGradient(-itemBoxSize/2, -itemBoxSize/2, itemBoxSize/2, itemBoxSize/2);
    cubeGradient.addColorStop(0, '#00ff88');
    cubeGradient.addColorStop(0.5, '#00cc66');
    cubeGradient.addColorStop(1, '#008844');
    ctx.fillStyle = cubeGradient;
    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = 10 * scale;
    ctx.fillRect(-itemBoxSize/2, -itemBoxSize/2, itemBoxSize, itemBoxSize);
    ctx.shadowBlur = 0;

    // Question mark
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${14 * scale}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 2 * scale;
    ctx.fillText('?', 0, 0);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  // ========== SHIELD BUBBLE ==========
  if (shield && shield > 0) {
    const shieldR = Math.max(w, h) * 0.7;
    const pulse = 1 + Math.sin(Date.now() / 200) * 0.1;

    ctx.shadowColor = '#00aaff';
    ctx.shadowBlur = 20 * scale;

    const shieldGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, shieldR * pulse);
    shieldGradient.addColorStop(0, 'rgba(0, 170, 255, 0.1)');
    shieldGradient.addColorStop(0.5, 'rgba(0, 170, 255, 0.05)');
    shieldGradient.addColorStop(1, 'rgba(0, 170, 255, 0)');
    ctx.fillStyle = shieldGradient;
    ctx.beginPath();
    ctx.arc(0, 0, shieldR * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Shield hexagon pattern
    ctx.strokeStyle = 'rgba(0, 200, 255, 0.4)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Date.now() / 1000;
      const x = Math.cos(angle) * shieldR * 0.9;
      const y = Math.sin(angle) * shieldR * 0.9;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.shadowBlur = 0;
  }

  // ========== BOOST FLAMES ==========
  if (boost && boost > 0) {
    const flameIntensity = Math.min(1, boost / 2);
    const numFlames = 3 + Math.floor(flameIntensity * 5);

    for (let f = 0; f < numFlames; f++) {
      const flameX = -w/2 - 20 * scale + (Math.random() - 0.5) * 10 * scale;
      const flameY = exhaustY + (Math.random() - 0.5) * 8 * scale;
      const flameSize = (8 + Math.random() * 12) * scale * flameIntensity;
      const flameLength = (15 + Math.random() * 25) * scale * flameIntensity;

      const flameGradient = ctx.createLinearGradient(flameX, flameY, flameX - flameLength, flameY);
      flameGradient.addColorStop(0, '#ffffff');
      flameGradient.addColorStop(0.2, '#ffff00');
      flameGradient.addColorStop(0.5, '#ff8800');
      flameGradient.addColorStop(0.8, '#ff3300');
      flameGradient.addColorStop(1, 'rgba(255, 50, 0, 0)');

      ctx.fillStyle = flameGradient;
      ctx.shadowColor = '#ff8800';
      ctx.shadowBlur = 10 * scale;
      ctx.beginPath();
      ctx.moveTo(flameX, flameY);
      ctx.lineTo(flameX - flameLength, flameY - flameSize/2);
      ctx.lineTo(flameX - flameLength * 0.5, flameY);
      ctx.lineTo(flameX - flameLength, flameY + flameSize/2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // ========== DRIFT SPARKS ==========
  if (isDrifting && driftTime > 0 && speed > PHYSICS.minDriftSpeed) {
    const sparkCount = Math.min(5, Math.floor(driftTime / 0.2));
    const driftDir = isDrifting > 0 ? 1 : -1;

    for (let s = 0; s < sparkCount; s++) {
      const sparkOffset = (s / sparkCount) * 20 * scale;
      const sparkX = -w/2 + driftDir * (w/2 + 5 * scale) + driftDir * sparkOffset;
      const sparkY = wheelY + (Math.random() - 0.5) * 10 * scale;
      const sparkSize = (2 + Math.random() * 3) * scale;

      ctx.fillStyle = '#ffff00';
      ctx.shadowColor = '#ffff00';
      ctx.shadowBlur = 6 * scale;
      ctx.globalAlpha = 0.8 - s * 0.15;
      ctx.beginPath();
      ctx.arc(sparkX, sparkY, sparkSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
  }

  // ========== SPIN OUT EFFECT ==========
  if (spinOut && spinOut > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.font = `bold ${20 * scale}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('💫', 0, -h/2 - 20 * scale);
  }

  // ========== PLAYER LABEL ==========
  if (isPlayer) {
    ctx.fillStyle = '#ffd700';
    ctx.font = `bold ${12 * scale}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 3 * scale;
    ctx.fillText('YOU', 0, -h/2 - 18 * scale);
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

/**
 * Shade a hex color by percentage
 */
function shadeColor(color, percent) {
  const num = parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.max(0, Math.min(255, (num >> 16) + amt));
  const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt));
  const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
  return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
}

/**
 * Render all karts on the track with proper pseudo-3D positioning.
 * @param {number} cameraAngle - Current camera angle
 * @param {number} depth - Track scroll depth (camera Y position)
 */
function renderKarts(cameraAngle, depth) {
  const gs = getGameState();
  const playerKart = window.playerKart;

  // Calculate camera position
  const CAMERA = {
    height: 1000,
    distance: 100,
    fov: 100,
    horizonY: 360,
  };

  // Render AI karts first (back to front based on Y position)
  if (window.aiKarts) {
    // Sort AI karts by Y position (farther first)
    const sortedAI = [...window.aiKarts].filter(k => k).sort((a, b) => b.y - a.y);

    for (const aiKart of sortedAI) {
      // Project kart to screen
      const relY = aiKart.y - depth;
      if (relY < -100 || relY > 2000) continue; // Off screen

      const scale = CAMERA.fov / (relY + CAMERA.fov);
      const screenX = width / 2 + aiKart.x * scale * 1280 / CAMERA.distance;
      const screenY = CAMERA.horizonY + relY * scale * 0.5;

      if (scale < 0.02) continue; // Too small

      renderKartSprite(aiKart, cameraAngle, scale, screenX, screenY, false);
    }
  }

  // Render player kart last (on top)
  if (playerKart) {
    const relY = playerKart.y - depth;
    // Player is always near camera in rear view
    const scale = 1.0; // Player kart at fixed size (rear view)
    const screenX = width / 2 + playerKart.x * 0.5; // Small lateral offset
    const screenY = height - 100; // Near bottom

    renderKartSprite(playerKart, cameraAngle, scale, screenX, screenY, true);
  }
}

/**
 * Render the HUD with rich panels.
 * @param {number} dt - Delta time in seconds
 */
function renderHUD(dt) {
  const gs = getGameState();
  const playerKart = window.playerKart;
  const input = getInputState();

  // ========== TOP LEFT: LAP & POSITION PANEL ==========
  const panelX = 20;
  const panelY = 20;
  const panelW = 220;
  const panelH = 110;

  // Panel background
  const panelGradient = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
  panelGradient.addColorStop(0, 'rgba(10, 10, 30, 0.9)');
  panelGradient.addColorStop(1, 'rgba(5, 5, 15, 0.95)');
  ctx.fillStyle = panelGradient;
  ctx.shadowColor = '#00aaff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Panel border
  ctx.strokeStyle = 'rgba(0, 170, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 12);
  ctx.stroke();

  // Lap text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('LAP', panelX + 15, panelY + 12);

  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = '#ffd700';
  ctx.fillText(`${gs.lap} / ${gs.lapsRequired}`, panelX + 15, panelY + 32);

  // Position
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#aaaaaa';
  ctx.fillText('POSITION', panelX + 15, panelY + 68);

  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#00ff88';
  const posSuffix = gs.playerPosition === 1 ? 'ST' : gs.playerPosition === 2 ? 'ND' : gs.playerPosition === 3 ? 'RD' : 'TH';
  ctx.fillText(`${gs.playerPosition}${posSuffix}`, panelX + 15, panelY + 82);

  // ========== TOP RIGHT: TIMER PANEL ==========
  const timerPanelW = 180;
  const timerPanelH = 70;
  const timerPanelX = width - timerPanelW - 20;
  const timerPanelY = 20;

  const timerGradient = ctx.createLinearGradient(timerPanelX, timerPanelY, timerPanelX, timerPanelY + timerPanelH);
  timerGradient.addColorStop(0, 'rgba(10, 10, 30, 0.9)');
  timerGradient.addColorStop(1, 'rgba(5, 5, 15, 0.95)');
  ctx.fillStyle = timerGradient;
  ctx.shadowColor = '#ff8800';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(timerPanelX, timerPanelY, timerPanelW, timerPanelH, 12);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(255, 140, 0, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(timerPanelX, timerPanelY, timerPanelW, timerPanelH, 12);
  ctx.stroke();

  const raceTime = Math.max(0, gs.timer);
  const minutes = Math.floor(raceTime / 60);
  const seconds = Math.floor(raceTime % 60);
  const millis = Math.floor((raceTime % 1) * 1000);

  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE TIME', timerPanelX + timerPanelW/2, timerPanelY + 10);

  ctx.font = 'bold 28px monospace';
  ctx.fillStyle = '#ffcc00';
  ctx.shadowColor = '#ff8800';
  ctx.shadowBlur = 8;
  ctx.fillText(`${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`, timerPanelX + timerPanelW/2, timerPanelY + 38);
  ctx.shadowBlur = 0;

  // ========== BOTTOM LEFT: SPEED & ITEM PANEL ==========
  const speedPanelW = 220;
  const speedPanelH = 120;
  const speedPanelX = 20;
  const speedPanelY = height - speedPanelH - 20;

  const speedGradient = ctx.createLinearGradient(speedPanelX, speedPanelY, speedPanelX, speedPanelY + speedPanelH);
  speedGradient.addColorStop(0, 'rgba(10, 10, 30, 0.9)');
  speedGradient.addColorStop(1, 'rgba(5, 5, 15, 0.95)');
  ctx.fillStyle = speedGradient;
  ctx.shadowColor = '#00ff88';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(speedPanelX, speedPanelY, speedPanelW, speedPanelH, 12);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(0, 255, 136, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(speedPanelX, speedPanelY, speedPanelW, speedPanelH, 12);
  ctx.stroke();

  // Speed
  const speedPXperSec = playerKart ? Math.abs(playerKart.speed) : 0;
  const speedKPH = Math.round(speedPXperSec * 0.15); // Convert to km/h

  ctx.fillStyle = '#ffffff';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SPEED', speedPanelX + 15, speedPanelY + 12);

  ctx.font = 'bold 36px monospace';
  ctx.fillStyle = speedKPH > 200 ? '#ff4444' : speedKPH > 100 ? '#ffcc00' : '#00ff88';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 10;
  ctx.fillText(`${speedKPH}`, speedPanelX + 15, speedPanelY + 34);
  ctx.shadowBlur = 0;

  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#aaaaaa';
  ctx.fillText('KM/H', speedPanelX + 80, speedPanelY + 50);

  // Speed bar
  const barW = speedPanelW - 30;
  const barH = 10;
  const barX = speedPanelX + 15;
  const barY = speedPanelY + 60;
  const speedRatio = Math.min(1, speedKPH / 300);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 5);
  ctx.fill();

  const fillGradient = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  fillGradient.addColorStop(0, '#00ff88');
  fillGradient.addColorStop(0.5, '#ffcc00');
  fillGradient.addColorStop(1, '#ff4444');
  ctx.fillStyle = fillGradient;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * speedRatio, barH, 5);
  ctx.fill();

  // Item display
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('ITEM', speedPanelX + 15, speedPanelY + 80);

  if (playerKart && playerKart.item) {
    // Draw item icon
    const itemX = speedPanelX + 15;
    const itemY = speedPanelY + 90;
    const itemSize = 24;

    // Item box
    const itemGradient = ctx.createRadialGradient(itemX, itemY, 0, itemX, itemY, itemSize);
    itemGradient.addColorStop(0, '#00ff88');
    itemGradient.addColorStop(1, '#008844');
    ctx.fillStyle = itemGradient;
    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.roundRect(itemX, itemY, itemSize, itemSize, 4);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Item symbol
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 2;

    const itemSymbols = { 'missile': '🚀', 'shield': '🛡', 'boost': '⚡', 'mine': '💣' };
    ctx.fillText(itemSymbols[playerKart.item] || '?', itemX + itemSize/2, itemY + itemSize/2);
    ctx.shadowBlur = 0;
  } else {
    ctx.font = 'bold 18px system-ui';
    ctx.fillStyle = '#666666';
    ctx.fillText('---', speedPanelX + 15, speedPanelY + 105);
  }

  // ========== BOTTOM RIGHT: MINIMAP ==========
  renderMiniMap(gs, playerKart);

  // ========== BOOST INDICATOR (when active) ==========
  if (playerKart && playerKart.boost && playerKart.boost > 0) {
    const boostX = width / 2;
    const boostY = height - 180;
    const boostW = 200;
    const boostH = 30;

    const boostGradient = ctx.createLinearGradient(boostX - boostW/2, boostY, boostX + boostW/2, boostY);
    boostGradient.addColorStop(0, '#ff8800');
    boostGradient.addColorStop(0.5, '#ffcc00');
    boostGradient.addColorStop(1, '#ff8800');

    ctx.fillStyle = boostGradient;
    ctx.shadowColor = '#ff8800';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.roundRect(boostX - boostW/2, boostY, boostW, boostH, 15);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#000000';
    ctx.font = 'bold 18px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOOST ACTIVE!', boostX, boostY + boostH/2);
  }
}

/**
 * Render the minimap with track outline, finish marker, and kart dots.
 * @param {Object} gs - Game state
 * @param {Object} playerKart - Player kart object
 */
function renderMiniMap(gs, playerKart) {
  const mapSize = 160;
  const mapX = width - mapSize - 20;
  const mapY = height - mapSize - 20;
  const mapCenterX = mapX + mapSize / 2;
  const mapCenterY = mapY + mapSize / 2;
  const trackRadius = 60;

  // Minimap background
  const mapGradient = ctx.createRadialGradient(mapCenterX, mapCenterY, 0, mapCenterX, mapCenterY, mapSize/2);
  mapGradient.addColorStop(0, 'rgba(10, 10, 30, 0.95)');
  mapGradient.addColorStop(1, 'rgba(0, 0, 0, 0.98)');
  ctx.fillStyle = mapGradient;
  ctx.shadowColor = '#00aaff';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapSize, mapSize, 12);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Border
  ctx.strokeStyle = 'rgba(0, 170, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapSize, mapSize, 12);
  ctx.stroke();

  // Track outline (oval)
  ctx.strokeStyle = 'rgba(100, 100, 150, 0.5)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(mapCenterX, mapCenterY, trackRadius, trackRadius * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Track inner edge
  ctx.strokeStyle = 'rgba(60, 60, 100, 0.3)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(mapCenterX, mapCenterY, trackRadius - 12, (trackRadius - 12) * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Finish line marker on minimap
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(mapCenterX, mapCenterY - trackRadius - 2);
  ctx.lineTo(mapCenterX, mapCenterY - trackRadius + 10);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Finish line text
  ctx.fillStyle = '#ffd700';
  ctx.font = 'bold 10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('START/FINISH', mapCenterX, mapCenterY - trackRadius - 8);

  // AI karts on minimap
  if (window.aiKarts) {
    for (let i = 0; i < window.aiKarts.length; i++) {
      const aiKart = window.aiKarts[i];
      if (!aiKart) continue;

      // Convert world position to minimap position
      const angle = Math.atan2(aiKart.x, aiKart.y % (TRACK.totalLength || 5000));
      const dist = trackRadius * 0.7;
      const miniX = mapCenterX + Math.sin(angle) * dist;
      const miniY = mapCenterY - Math.cos(angle) * dist * 0.6;

      ctx.fillStyle = PALETTE.ai[i] || '#ff4444';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(miniX, miniY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Player kart on minimap
  if (playerKart) {
    const angle = Math.atan2(playerKart.x, playerKart.y % (TRACK.totalLength || 5000));
    const dist = trackRadius * 0.7;
    const miniX = mapCenterX + Math.sin(angle) * dist;
    const miniY = mapCenterY - Math.cos(angle) * dist * 0.6;

    ctx.fillStyle = '#ffd700';
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(miniX, miniY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Player direction indicator
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(miniX, miniY);
    ctx.lineTo(miniX + Math.sin(playerKart.angle) * 12, miniY - Math.cos(playerKart.angle) * 12);
    ctx.stroke();
  }

  // Minimap label
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('MINIMAP', mapCenterX, mapY + mapSize - 8);
}

/**
 * Render the complete game frame.
 * @param {number} dt - Delta time in seconds
 * @param {number} cameraAngle - Current camera angle
 */
export function renderGame(dt, cameraAngle) {
  const gs = getGameState();

  // Check if we're in staging mode
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = parseInt(params.get('seed') || '1', 10);
  const isStaging = !!shot;

  // Clear canvas
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  if (isStaging) {
    // Apply seed for deterministic staging
    Math.seedrandom = Math.seedrandom || function(s) { Math.random = () => { s = Math.sin(s) * 10000; return s - Math.floor(s); }; return Math.random; };
    if (typeof Math.seedrandom === 'function') Math.seedrandom(seed);

    // Set up staging-specific state
    setupStagingState(shot, seed, gs);

    // Render track with staging depth
    const stagingDepth = getStagingDepth(shot, gs);
    renderTrack(ctx, cameraAngle, stagingDepth, gs);

    // Render karts
    renderKarts(cameraAngle, stagingDepth);

    // Render HUD
    renderHUD(dt);

    // Draw countdown for cover/grid shots
    if (shot === 'cover' || shot === 'grid') {
      drawCountdown(dt);
    }
    return;
  }

  // Normal game mode

  // Draw countdown if race hasn't started
  if (!gs.raceStarted && gs.countdown > 0) {
    // Still render track in background
    renderTrack(ctx, cameraAngle, gs.timer);
    renderKarts(cameraAngle, gs.timer);
    drawCountdown(dt);
    renderHUD(dt);
    return;
  }

  // Race is in progress or finished
  renderTrack(ctx, cameraAngle, gs.timer);
  renderKarts(cameraAngle, gs.timer);
  renderHUD(dt);
}

/**
 * Set up game state for specific staging shots.
 */
function setupStagingState(shot, seed, gs) {
  // Reset random for deterministic results
  let randSeed = seed;
  const rand = () => { randSeed = (randSeed * 16807) % 2147483647; return (randSeed - 1) / 2147483646; };

  switch (shot) {
    case 'cover':
      // Cover: 3-2-1 countdown, player centered, 2 AI visible alongside
      gs.countdown = 3;
      gs.countdownTimer = 1;
      gs.lap = 1;
      gs.timer = 0;
      gs.raceStarted = false;
      gs.raceOver = false;

      // Position player in center
      if (window.playerKart) {
        window.playerKart.x = 0;
        window.playerKart.y = 0;
        window.playerKart.angle = 0;
        window.playerKart.speed = 0;
        window.playerKart.item = 'missile';
        window.playerKart.shield = 0;
        window.playerKart.boost = 0;
        window.playerKart.isDrifting = 0;
        window.playerKart.spinOut = 0;
      }

      // Position 2 AI karts alongside
      if (window.aiKarts) {
        window.aiKarts[0] = { ...window.aiKarts[0], x: -80, y: 20, angle: 0, speed: 0, item: 'shield', shield: 0, boost: 0 };
        window.aiKarts[1] = { ...window.aiKarts[1], x: 80, y: 20, angle: 0, speed: 0, item: 'boost', shield: 0, boost: 0 };
        // Hide other AI
        for (let i = 2; i < window.aiKarts.length; i++) {
          window.aiKarts[i] = null;
        }
      }
      break;

    case 'grid':
      // Grid: Player in pole position, 7 AI behind in grid formation, red lights
      gs.countdown = 1; // Red lights phase
      gs.countdownTimer = 0.5;
      gs.lap = 1;
      gs.timer = 0;
      gs.raceStarted = false;
      gs.raceOver = false;

      if (window.playerKart) {
        window.playerKart.x = 0;
        window.playerKart.y = 0;
        window.playerKart.angle = 0;
        window.playerKart.speed = 0;
        window.playerKart.item = null;
        window.playerKart.shield = 0;
        window.playerKart.boost = 0;
      }

      if (window.aiKarts) {
        const gridPositions = [
          { x: -100, y: 60 }, { x: 100, y: 60 },
          { x: -100, y: 120 }, { x: 100, y: 120 },
          { x: -100, y: 180 }, { x: 100, y: 180 },
          { x: 0, y: 240 }
        ];
        for (let i = 0; i < Math.min(7, window.aiKarts.length); i++) {
          const pos = gridPositions[i];
          window.aiKarts[i] = {
            ...window.aiKarts[i],
            x: pos.x,
            y: pos.y,
            angle: 0,
            speed: 0,
            item: null,
            shield: 0,
            boost: 0
          };
        }
      }
      break;

    case 'item':
      // Item: Player mid-race with item box visible ahead, HUD shows item
      gs.countdown = 0;
      gs.lap = 2;
      gs.timer = 45.5;
      gs.raceStarted = true;
      gs.raceOver = false;
      gs.playerPosition = 2;

      if (window.playerKart) {
        window.playerKart.x = 0;
        window.playerKart.y = 1000;
        window.playerKart.angle = 0;
        window.playerKart.speed = 1500;
        window.playerKart.item = 'missile';
        window.playerKart.shield = 0;
        window.playerKart.boost = 0;
        window.playerKart.isDrifting = 0;
      }

      if (window.aiKarts) {
        window.aiKarts[0] = { ...window.aiKarts[0], x: 50, y: 1100, angle: 0.05, speed: 1550, item: 'shield' };
        window.aiKarts[1] = { ...window.aiKarts[1], x: -50, y: 1050, angle: -0.03, speed: 1480, item: 'mine' };
        window.aiKarts[2] = { ...window.aiKarts[2], x: 0, y: 900, angle: 0, speed: 1400, item: null };
        for (let i = 3; i < window.aiKarts.length; i++) {
          window.aiKarts[i] = null;
        }
      }
      break;

    case 'finish':
      // Finish: Player crossing checkered line in 1st, confetti, final time
      gs.countdown = 0;
      gs.lap = 3;
      gs.lapsRequired = 3;
      gs.timer = 87.234;
      gs.raceStarted = true;
      gs.raceOver = true;
      gs.playerPosition = 1;

      if (window.playerKart) {
        window.playerKart.x = 0;
        window.playerKart.y = 0; // At finish line
        window.playerKart.angle = 0;
        window.playerKart.speed = 2000;
        window.playerKart.item = null;
        window.playerKart.shield = 0;
        window.playerKart.boost = 3; // Boost flames!
        window.playerKart.isDrifting = 0;
      }

      if (window.aiKarts) {
        window.aiKarts[0] = { ...window.aiKarts[0], x: -60, y: 50, angle: 0.1, speed: 1900 };
        window.aiKarts[1] = { ...window.aiKarts[1], x: 60, y: 80, angle: -0.1, speed: 1850 };
        for (let i = 2; i < window.aiKarts.length; i++) {
          window.aiKarts[i] = null;
        }
      }
      break;
  }
}

/**
 * Get the track depth for staging shots.
 */
function getStagingDepth(shot, gs) {
  switch (shot) {
    case 'cover': return 0;
    case 'grid': return 0;
    case 'item': return 1000;
    case 'finish': return 0;
    default: return gs.timer || 0;
  }
}