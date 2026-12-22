/**
 * Track rendering - pseudo-3D road using classic perspective projection.
 * Renders the road segments with proper depth scaling to create depth illusion.
 */

import { TRACK, PALETTE, GAME, HUD } from './config.js';

/**
 * Camera constants for pseudo-3D projection
 */
const CAMERA = {
  height: 1000,        // Camera height above road
  distance: 100,       // Camera distance behind player
  fov: 100,           // Field of view factor
  horizonY: 360,      // Horizon line Y position (middle of screen)
};

/**
 * Road constants
 */
const ROAD = {
  width: 800,         // Road width at camera (bottom of screen)
  segmentLength: 200, // Length of each segment in world units
  rumbleWidth: 0.05,  // Rumble strip width as fraction of road
  laneWidth: 0.1,     // Lane marking width
  numLanes: 3,        // Number of lanes
};

/**
 * Project a 3D world point to 2D screen coordinates using perspective projection.
 * @param {number} worldX - World X position
 * @param {number} worldY - World Y position (depth, 0 = camera)
 * @param {number} worldZ - World Z height
 * @param {number} cameraX - Camera X position
 * @param {number} cameraY - Camera Y position (depth)
 * @param {number} cameraZ - Camera Z height
 * @param {number} cameraAngle - Camera rotation angle
 * @returns {{screenX: number, screenY: number, scale: number, worldY: number}} Projected coordinates
 */
function project(worldX, worldY, worldZ, cameraX, cameraY, cameraZ, cameraAngle) {
  // Translate to camera space
  let x = worldX - cameraX;
  let y = worldY - cameraY;
  let z = worldZ - cameraZ;

  // Rotate by camera angle
  const cosA = Math.cos(cameraAngle);
  const sinA = Math.sin(cameraAngle);
  const rotatedX = x * cosA - y * sinA;
  const rotatedY = x * sinA + y * cosA;

  x = rotatedX;
  y = rotatedY;

  // Perspective projection
  const scale = CAMERA.fov / (y + CAMERA.fov);
  const screenX = CAMERA.distance + x * scale * 1280 / CAMERA.distance;
  const screenY = CAMERA.horizonY - z * scale;

  return { screenX, screenY, scale, worldY: y };
}

/**
 * Interpolate between two colors
 */
function lerpColor(c1, c2, t) {
  const r1 = parseInt(c1.slice(1, 3), 16);
  const g1 = parseInt(c1.slice(3, 5), 16);
  const b1 = parseInt(c1.slice(5, 7), 16);
  const r2 = parseInt(c2.slice(1, 3), 16);
  const g2 = parseInt(c2.slice(3, 5), 16);
  const b2 = parseInt(c2.slice(5, 7), 16);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Draw a filled polygon with gradient
 */
function drawGradientPolygon(ctx, points, color1, color2, vertical = true) {
  if (points.length < 3) return;

  // Create gradient
  const minY = Math.min(...points.map(p => p.screenY));
  const maxY = Math.max(...points.map(p => p.screenY));
  const minX = Math.min(...points.map(p => p.screenX));
  const maxX = Math.max(...points.map(p => p.screenX));

  let gradient;
  if (vertical) {
    gradient = ctx.createLinearGradient(0, minY, 0, maxY);
  } else {
    gradient = ctx.createLinearGradient(minX, 0, maxX, 0);
  }
  gradient.addColorStop(0, color1);
  gradient.addColorStop(1, color2);

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(points[0].screenX, points[0].screenY);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].screenX, points[i].screenY);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Draw the sky background with sunset gradient, sun, volcano, hills, palms
 */
function drawSky(ctx, cameraAngle, gameState) {
  const width = 1280;
  const height = 720;

  // Sunset gradient sky (deep purple to orange)
  const skyGradient = ctx.createLinearGradient(0, 0, 0, CAMERA.horizonY);
  skyGradient.addColorStop(0, '#1a0a2e');      // Deep purple top
  skyGradient.addColorStop(0.3, '#3d1a4e');    // Purple
  skyGradient.addColorStop(0.5, '#6b2d5e');    // Magenta
  skyGradient.addColorStop(0.7, '#c44a2a');    // Orange-red
  skyGradient.addColorStop(1, '#ff8c42');      // Bright orange horizon
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, width, CAMERA.horizonY);

  // Sun disc
  const sunX = width * 0.85;
  const sunY = CAMERA.horizonY * 0.3;
  const sunRadius = 60;
  const sunGradient = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunRadius);
  sunGradient.addColorStop(0, '#fff8e7');
  sunGradient.addColorStop(0.3, '#ffcc00');
  sunGradient.addColorStop(0.6, '#ff8800');
  sunGradient.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = sunGradient;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  // Sun glow
  ctx.shadowColor = '#ffcc00';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#fff8e7';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Volcano silhouette with lava glow
  const volcanoX = width * 0.15;
  const volcanoBaseY = CAMERA.horizonY;
  const volcanoHeight = 200;
  const volcanoWidth = 180;

  // Volcano body
  ctx.fillStyle = '#150a1a';
  ctx.beginPath();
  ctx.moveTo(volcanoX - volcanoWidth/2, volcanoBaseY);
  ctx.lineTo(volcanoX, volcanoBaseY - volcanoHeight);
  ctx.lineTo(volcanoX + volcanoWidth/2, volcanoBaseY);
  ctx.closePath();
  ctx.fill();

  // Lava glow at crater
  const lavaGradient = ctx.createRadialGradient(volcanoX, volcanoBaseY - volcanoHeight + 10, 0, volcanoX, volcanoBaseY - volcanoHeight + 10, 30);
  lavaGradient.addColorStop(0, '#ff3300');
  lavaGradient.addColorStop(0.5, '#ff6600');
  lavaGradient.addColorStop(1, 'rgba(255, 100, 0, 0)');
  ctx.fillStyle = lavaGradient;
  ctx.beginPath();
  ctx.arc(volcanoX, volcanoBaseY - volcanoHeight + 10, 30, 0, Math.PI * 2);
  ctx.fill();

  // Lava streaks down side
  ctx.strokeStyle = '#ff4400';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const startX = volcanoX - 20 + i * 10;
    ctx.beginPath();
    ctx.moveTo(startX, volcanoBaseY - volcanoHeight + 20);
    ctx.lineTo(startX + (Math.random() - 0.5) * 20, volcanoBaseY - 20);
    ctx.stroke();
  }

  // Distant hills
  ctx.fillStyle = '#2a1a3a';
  ctx.beginPath();
  ctx.moveTo(0, CAMERA.horizonY);
  for (let x = 0; x <= width; x += 50) {
    const hillHeight = 30 + Math.sin(x * 0.01) * 20 + Math.sin(x * 0.03) * 15;
    ctx.lineTo(x, CAMERA.horizonY - hillHeight);
  }
  ctx.lineTo(width, CAMERA.horizonY);
  ctx.closePath();
  ctx.fill();

  // Palm silhouettes on hills
  ctx.fillStyle = '#1a0a1a';
  for (let i = 0; i < 8; i++) {
    const palmX = i * 160 + (cameraAngle * 100) % 160 + 80;
    const palmBaseY = CAMERA.horizonY - 30 - Math.sin(palmX * 0.01) * 20;
    const palmHeight = 60 + Math.random() * 20;

    // Trunk
    ctx.fillRect(palmX - 3, palmBaseY, 6, -palmHeight * 0.6);

    // Fronds
    ctx.save();
    ctx.translate(palmX, palmBaseY - palmHeight * 0.6);
    for (let f = 0; f < 6; f++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-15, -20);
      ctx.lineTo(15, -20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Draw the grass/ground with striped bands
 */
function drawGround(ctx, cameraAngle, cameraY) {
  const width = 1280;
  const height = 720;

  // Ground gradient (green/teal striped bands)
  const groundGradient = ctx.createLinearGradient(0, CAMERA.horizonY, 0, height);
  groundGradient.addColorStop(0, '#2a4b3c');
  groundGradient.addColorStop(0.2, '#1e3a2e');
  groundGradient.addColorStop(0.4, '#2a4b3c');
  groundGradient.addColorStop(0.6, '#1e3a2e');
  groundGradient.addColorStop(0.8, '#2a4b3c');
  groundGradient.addColorStop(1, '#15251a');
  ctx.fillStyle = groundGradient;
  ctx.fillRect(0, CAMERA.horizonY, width, height - CAMERA.horizonY);

  // Add some texture lines for grass bands
  ctx.strokeStyle = 'rgba(46, 80, 55, 0.3)';
  ctx.lineWidth = 1;
  for (let y = CAMERA.horizonY + 50; y < height; y += 40) {
    const perspective = (y - CAMERA.horizonY) / (height - CAMERA.horizonY);
    const lineWidth = 2 + perspective * 100;
    ctx.beginPath();
    ctx.moveTo(width/2 - lineWidth/2, y);
    ctx.lineTo(width/2 + lineWidth/2, y);
    ctx.stroke();
  }
}

/**
 * Render a single road segment with full pseudo-3D detail
 */
function renderRoadSegment(ctx, segIndex, cameraX, cameraY, cameraZ, cameraAngle, playerSegment, playerProgress, isStaging) {
  const seg = TRACK.segments[segIndex];
  if (!seg) return;

  const [segX, segY, segWidth, segHeight, segAngle, segData = {}] = seg;

  // World positions for segment start and end
  const segStartY = segIndex * ROAD.segmentLength;
  const segEndY = (segIndex + 1) * ROAD.segmentLength;

  // Project segment corners
  const roadWidth = ROAD.width;
  const halfWidth = roadWidth / 2;

  // Start of segment (farther)
  const p1 = project(-halfWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const p2 = project(halfWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  // End of segment (closer)
  const p3 = project(halfWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const p4 = project(-halfWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);

  // Clip if behind camera
  if (p1.worldY < 1 && p2.worldY < 1 && p3.worldY < 1 && p4.worldY < 1) return;

  // Alternating asphalt colors
  const isEven = segIndex % 2 === 0;
  const asphaltDark = isEven ? '#1a1a2e' : '#252545';
  const asphaltLight = isEven ? '#2a2a4e' : '#353555';

  // Draw road surface (trapezoid)
  drawGradientPolygon(ctx, [p1, p2, p3, p4], asphaltDark, asphaltLight);

  // Rumble strips (red/white)
  const rumbleWidth = roadWidth * ROAD.rumbleWidth;

  // Left rumble
  const rl1 = project(-halfWidth - rumbleWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const rl2 = project(-halfWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const rl3 = project(-halfWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const rl4 = project(-halfWidth - rumbleWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);

  const rumbleColor = segIndex % 4 < 2 ? '#ff0000' : '#ffffff';
  drawGradientPolygon(ctx, [rl1, rl2, rl3, rl4], rumbleColor, rumbleColor);

  // Right rumble
  const rr1 = project(halfWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const rr2 = project(halfWidth + rumbleWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const rr3 = project(halfWidth + rumbleWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);
  const rr4 = project(halfWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);

  drawGradientPolygon(ctx, [rr1, rr2, rr3, rr4], rumbleColor, rumbleColor);

  // Lane markings (yellow/white dashed)
  const numLanes = ROAD.numLanes;
  for (let lane = 1; lane < numLanes; lane++) {
    const laneX = -halfWidth + (roadWidth / numLanes) * lane;
    const lp1 = project(laneX, segStartY, 0.1, cameraX, cameraY, cameraZ, cameraAngle);
    const lp2 = project(laneX, segEndY, 0.1, cameraX, cameraY, cameraZ, cameraAngle);

    // Dashed lines - only draw if segment aligns with dash pattern
    const dashLength = 40 * lp1.scale;
    const gapLength = 40 * lp1.scale;
    const totalDash = dashLength + gapLength;
    const segmentScreenLength = Math.abs(lp2.screenY - lp1.screenY);

    if (segmentScreenLength > 1) {
      ctx.strokeStyle = lane === 1 || lane === numLanes - 1 ? '#ffff00' : '#ffffff';
      ctx.lineWidth = Math.max(1, 3 * lp1.scale);
      ctx.setLineDash([dashLength, gapLength]);

      // Draw multiple dashes along the segment
      const numDashes = Math.ceil(segmentScreenLength / totalDash);
      for (let d = 0; d < numDashes; d++) {
        const t1 = d / numDashes;
        const t2 = Math.min(1, (d * totalDash + dashLength) / (numDashes * totalDash));
        const y1 = lp1.screenY + (lp2.screenY - lp1.screenY) * t1;
        const y2 = lp1.screenY + (lp2.screenY - lp1.screenY) * t2;
        const x1 = lp1.screenX + (lp2.screenX - lp1.screenX) * t1;
        const x2 = lp1.screenX + (lp2.screenX - lp1.screenX) * t2;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }

  // Checkered start/finish line at segment 0
  if (segIndex === 0 && !isStaging) {
    drawCheckeredLine(ctx, p1, p2, roadWidth);
  }

  // Dirt shortcut lane (orange) - on specific segments
  if (segData.shortcut) {
    const shortcutWidth = roadWidth * 0.3;
    const shortcutX = segData.shortcutSide === 'left' ? -halfWidth - rumbleWidth - shortcutWidth : halfWidth + rumbleWidth;

    const sp1 = project(shortcutX, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
    const sp2 = project(shortcutX + shortcutWidth, segStartY, 0, cameraX, cameraY, cameraZ, cameraAngle);
    const sp3 = project(shortcutX + shortcutWidth, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);
    const sp4 = project(shortcutX, segEndY, 0, cameraX, cameraY, cameraZ, cameraAngle);

    drawGradientPolygon(ctx, [sp1, sp2, sp3, sp4], '#cc5500', '#ff8800');
  }

  // Boost pads (chevrons)
  if (segData.boostPad) {
    drawBoostPad(ctx, segStartY, segEndY, cameraX, cameraY, cameraZ, cameraAngle, roadWidth);
  }

  // Item boxes
  if (segData.itemBox) {
    drawItemBox(ctx, segStartY, segEndY, cameraX, cameraY, cameraZ, cameraAngle, roadWidth, gameState);
  }
}

/**
 * Draw checkered start/finish line
 */
function drawCheckeredLine(ctx, p1, p2, roadWidth) {
  const squares = 16;
  const squareWidth = roadWidth / squares * p1.scale;

  for (let i = 0; i < squares; i++) {
    const x = p1.screenX + (p2.screenX - p1.screenX) * (i / squares);
    const nextX = p1.screenX + (p2.screenX - p1.screenX) * ((i + 1) / squares);
    const y = p1.screenY;
    const h = Math.abs(p2.screenY - p1.screenY) || 5;

    ctx.fillStyle = (i % 2 === 0) ? '#ffffff' : '#000000';
    ctx.fillRect(x, y - h/2, nextX - x, h);
  }
}

/**
 * Draw boost pad chevrons
 */
function drawBoostPad(ctx, segStartY, segEndY, cameraX, cameraY, cameraZ, cameraAngle, roadWidth) {
  const chevronCount = 3;
  const chevronWidth = roadWidth * 0.6;
  const chevronHeight = 20;

  for (let c = 0; c < chevronCount; c++) {
    const t = (c + 0.5) / chevronCount;
    const y = segStartY + (segEndY - segStartY) * t;

    const center = project(0, y, 0.5, cameraX, cameraY, cameraZ, cameraAngle);
    const left = project(-chevronWidth/2, y, 0.5, cameraX, cameraY, cameraZ, cameraAngle);
    const right = project(chevronWidth/2, y, 0.5, cameraX, cameraY, cameraZ, cameraAngle);
    const tip = project(0, y - chevronHeight, 0.5, cameraX, cameraY, cameraZ, cameraAngle);

    // Glowing chevron
    const gradient = ctx.createLinearGradient(0, center.screenY, 0, tip.screenY);
    gradient.addColorStop(0, '#ff6b6b');
    gradient.addColorStop(0.5, '#ffcc00');
    gradient.addColorStop(1, '#ff6b6b');

    ctx.fillStyle = gradient;
    ctx.shadowColor = '#ff6b6b';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(left.screenX, left.screenY);
    ctx.lineTo(tip.screenX, tip.screenY);
    ctx.lineTo(right.screenX, right.screenY);
    ctx.lineTo(center.screenX, center.screenY);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

/**
 * Draw item box as glowing green cube with ?
 */
function drawItemBox(ctx, segStartY, segEndY, cameraX, cameraY, cameraZ, cameraAngle, roadWidth, gameState) {
  const boxY = (segStartY + segEndY) / 2;
  const boxX = roadWidth * 0.35; // Slightly off-center
  const boxSize = 20;

  // Animated rotation
  const time = gameState ? gameState.timer * 2 : Date.now() / 500;
  const rot = Math.sin(time) * 0.3;

  const center = project(boxX, boxY, boxSize, cameraX, cameraY, cameraZ, cameraAngle);
  const scale = center.scale;

  if (scale < 0.01) return;

  // Cube faces (isometric-ish)
  const halfSize = boxSize * scale;

  // Top face (bright green glow)
  const topGradient = ctx.createRadialGradient(center.screenX, center.screenY - halfSize, 0, center.screenX, center.screenY - halfSize, halfSize * 1.5);
  topGradient.addColorStop(0, '#00ff88');
  topGradient.addColorStop(0.5, '#00cc66');
  topGradient.addColorStop(1, 'rgba(0, 204, 102, 0)');

  ctx.fillStyle = topGradient;
  ctx.shadowColor = '#00ff88';
  ctx.shadowBlur = 20 * scale;
  ctx.beginPath();
  ctx.ellipse(center.screenX, center.screenY - halfSize, halfSize, halfSize * 0.5, rot, 0, Math.PI * 2);
  ctx.fill();

  // Side faces
  ctx.fillStyle = '#00aa55';
  ctx.beginPath();
  ctx.moveTo(center.screenX - halfSize, center.screenY - halfSize);
  ctx.lineTo(center.screenX, center.screenY);
  ctx.lineTo(center.screenX + halfSize, center.screenY);
  ctx.lineTo(center.screenX, center.screenY - halfSize);
  ctx.closePath();
  ctx.fill();

  // Question mark
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(10, 24 * scale)}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4 * scale;
  ctx.fillText('?', center.screenX, center.screenY - halfSize * 0.3);
  ctx.shadowBlur = 0;
}

/**
 * Render the complete track
 * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
 * @param {number} cameraAngle - Current camera rotation angle
 * @param {number} depth - Scroll position (camera Y)
 * @param {Object} gameState - Current game state for staging
 */
export function renderTrack(ctx, cameraAngle, depth, gameState = null) {
  const isStaging = gameState && (window.location.search.includes('shot='));

  // Camera follows player
  const cameraX = 0;
  const cameraY = depth;
  const cameraZ = CAMERA.height;

  // Draw sky (back to front)
  drawSky(ctx, cameraAngle, gameState);

  // Draw ground
  drawGround(ctx, cameraAngle, cameraY);

  // Render road segments from far to near (back to front for proper overlap)
  const numSegments = TRACK.segments.length;
  const visibleSegments = 100; // Number of segments to render ahead
  const startSeg = Math.floor(depth / ROAD.segmentLength);

  for (let i = startSeg + visibleSegments - 1; i >= startSeg; i--) {
    const segIndex = ((i % numSegments) + numSegments) % numSegments;
    renderRoadSegment(ctx, segIndex, cameraX, cameraY, cameraZ, cameraAngle, startSeg, depth / ROAD.segmentLength - startSeg, isStaging);
  }
}