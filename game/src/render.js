// Pseudo-3D renderer: projects the segment loop into a sunset volcanic
// circuit (curves, climbs, rumble strips, ash shortcut lane, finish
// checkers, boost pads), then draws roadside dressing, item boxes, oil,
// seekers and karts far-to-near so everything occludes correctly.
// Every shape is canvas-drawn; there are no image assets at all.
import { VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, FOG_DENSITY } from './config.js';
import { clamp, lerp } from './random.js';
import { segmentAt, segmentIndexAt } from './track.js';

const PLAYER_Z = CAM_H * CAM_DEPTH;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, worldZ) {
  p.camera = { x: -cameraX, y: p.y - cameraY, z: worldZ - cameraZ };
  p.screen = { scale: CAM_DEPTH / Math.max(1, p.camera.z) };
  p.screen.x = Math.round(VIEW_W / 2 + (p.screen.scale * p.camera.x * VIEW_W) / 2);
  p.screen.y = Math.round(VIEW_H / 2 - (p.screen.scale * p.camera.y * VIEW_H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * VIEW_W) / 2);
}

function drawSky(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, '#241243');
  grad.addColorStop(0.45, '#7a2a5e');
  grad.addColorStop(0.78, '#e85d3d');
  grad.addColorStop(1, '#ffb03a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun with a halo, drifting against the steering.
  const sunX = VIEW_W * 0.68 - (state.skyX % 240);
  const halo = ctx.createRadialGradient(sunX, 300, 10, sunX, 300, 240);
  halo.addColorStop(0, 'rgba(255,214,120,0.95)');
  halo.addColorStop(0.25, 'rgba(255,150,80,0.55)');
  halo.addColorStop(1, 'rgba(255,120,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, 40, 520, 520);
  ctx.fillStyle = '#ffe3a3';
  ctx.beginPath(); ctx.arc(sunX, 300, 52, 0, Math.PI * 2); ctx.fill();
  // The volcano the circuit wraps around, plus a nearer obsidian ridge.
  const vx = VIEW_W * 0.24 - ((state.skyX * 0.4) % 160);
  ctx.fillStyle = '#3a1d4d';
  ctx.beginPath();
  ctx.moveTo(vx - 330, 372); ctx.lineTo(vx - 70, 150); ctx.lineTo(vx - 26, 128);
  ctx.lineTo(vx + 30, 128); ctx.lineTo(vx + 84, 158); ctx.lineTo(vx + 350, 372);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.moveTo(vx - 26, 128); ctx.lineTo(vx + 30, 128); ctx.lineTo(vx + 14, 146); ctx.lineTo(vx - 12, 146);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,60,0.8)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(vx + 4, 146); ctx.quadraticCurveTo(vx + 40, 230, vx + 96, 330); ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,200,0.35)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(vx + 6 + i * 16, 108 - i * 15, 20 + i * 9, 9 + i * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2c1838';
  ctx.beginPath();
  ctx.moveTo(0, 380);
  for (let x = 0; x <= VIEW_W; x += 90) ctx.lineTo(x, 356 + Math.sin(x * 0.011 + state.skyX * 0.002) * 22);
  ctx.lineTo(VIEW_W, 420); ctx.lineTo(0, 420);
  ctx.closePath(); ctx.fill();
}

function renderSegment(ctx, seg, x1, y1, w1, x2, y2, w2) {
  const band = seg.band;
  ctx.fillStyle = band ? '#1e5a48' : '#23755c';
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  // Ash shoulder inside the rumble.
  polygon(ctx, x1 - w1 * 1.22, y1, x1 + w1 * 1.22, y1, x2 + w2 * 1.22, y2, x2 - w2 * 1.22, y2, band ? '#6b4a3a' : '#75523f');
  if (seg.shortcut) {
    // Dirt shortcut lane outside the right rumble, edged with ember posts.
    polygon(ctx, x1 + w1 * 1.02, y1, x1 + w1 * 2.0, y1, x2 + w2 * 2.0, y2, x2 + w2 * 1.02, y2, band ? '#a9713f' : '#b57e47');
    polygon(ctx, x1 + w1 * 1.98, y1, x1 + w1 * 2.06, y1, x2 + w2 * 2.06, y2, x2 + w2 * 1.98, y2, '#ff8c42');
  }
  const r1 = w1 * 0.14, r2 = w2 * 0.14;
  const rumble = band ? '#e63b4e' : '#f4f1e8';
  polygon(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rumble);
  polygon(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rumble);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, band ? '#3d3d50' : '#46465c');
  if (seg.finish) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const fx1 = x1 - w1 + (2 * w1 * c) / cols, fx2 = x1 - w1 + (2 * w1 * (c + 1)) / cols;
      const gx1 = x2 - w2 + (2 * w2 * c) / cols, gx2 = x2 - w2 + (2 * w2 * (c + 1)) / cols;
      polygon(ctx, fx1, y1, fx2, y1, gx2, y2, gx1, y2, c % 2 ? '#14141c' : '#f7f4ea');
    }
  } else if (band) {
    for (const laneX of [-0.34, 0.34]) {
      const lw1 = w1 * 0.035, lw2 = w2 * 0.035;
      polygon(ctx, x1 + w1 * laneX - lw1, y1, x1 + w1 * laneX + lw1, y1,
        x2 + w2 * laneX + lw2, y2, x2 + w2 * laneX - lw2, y2, '#ffd166');
    }
  }
  if (seg.boostPad !== null) {
    const px1 = x1 + w1 * seg.boostPad, px2 = x2 + w2 * seg.boostPad;
    const pw1 = w1 * 0.34, pw2 = w2 * 0.34;
    polygon(ctx, px1 - pw1, y1, px1 + pw1, y1, px2 + pw2, y2, px2 - pw2, y2, 'rgba(30,160,220,0.85)');
    ctx.fillStyle = '#c9f4ff';
    ctx.beginPath();
    ctx.moveTo(px1 - pw1 * 0.6, y1); ctx.lineTo(px1, y1 - (y1 - y2) * 0.85); ctx.lineTo(px1 + pw1 * 0.6, y1);
    ctx.lineTo(px1 + pw1 * 0.6, y1 - (y1 - y2) * 0.3); ctx.lineTo(px1, y1 - (y1 - y2) * 1.0);
    ctx.lineTo(px1 - pw1 * 0.6, y1 - (y1 - y2) * 0.3);
    ctx.closePath(); ctx.fill();
  }
}

function drawPalm(ctx, x, y, s) {
  ctx.strokeStyle = '#5d4030'; ctx.lineWidth = Math.max(2, s * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.6, x + s * 0.3, y - s); ctx.stroke();
  ctx.strokeStyle = '#1f9d6b'; ctx.lineWidth = Math.max(2, s * 0.07);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.08 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.3, y - s);
    ctx.quadraticCurveTo(x + s * 0.3 + Math.cos(a) * s * 0.55, y - s - Math.sin(a) * s * 0.4,
      x + s * 0.3 + Math.cos(a) * s * 0.8, y - s - Math.sin(a) * s * 0.18 + s * 0.22);
    ctx.stroke();
  }
}

function drawRoadside(ctx, kind, x, y, s, time) {
  if (kind === 'palm') drawPalm(ctx, x, y, s);
  else if (kind === 'rock') {
    ctx.fillStyle = '#2e2a3d';
    ctx.beginPath();
    ctx.moveTo(x - s * 0.55, y); ctx.lineTo(x - s * 0.3, y - s * 0.75); ctx.lineTo(x + s * 0.08, y - s);
    ctx.lineTo(x + s * 0.5, y - s * 0.55); ctx.lineTo(x + s * 0.6, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,80,0.35)';
    ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.75); ctx.lineTo(x + s * 0.08, y - s); ctx.lineTo(x + s * 0.12, y - s * 0.5); ctx.closePath(); ctx.fill();
  } else if (kind === 'torch') {
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(x - s * 0.05, y - s * 0.85, s * 0.1, s * 0.85);
    const flick = 1 + Math.sin(time * 13 + x) * 0.16;
    const flame = ctx.createRadialGradient(x, y - s, 2, x, y - s, s * 0.42 * flick);
    flame.addColorStop(0, 'rgba(255,230,160,0.95)');
    flame.addColorStop(0.5, 'rgba(255,130,50,0.75)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.arc(x, y - s, s * 0.42 * flick, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'sign' || kind === 'shortcut-sign') {
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(x - s * 0.04, y - s * 0.7, s * 0.08, s * 0.7);
    const w = kind === 'shortcut-sign' ? s * 1.5 : s * 0.95;
    ctx.fillStyle = kind === 'shortcut-sign' ? '#ff8c42' : '#ffd166';
    ctx.strokeStyle = '#241243'; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - s * 1.25, w, s * 0.58, s * 0.08); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#241243';
    ctx.font = `900 ${Math.max(9, s * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(kind === 'shortcut-sign' ? 'SHORTCUT →' : '!', x, y - s * 0.95);
  }
}

function drawGantry(ctx, seg, label) {
  const { x, y, w } = seg.p1.screen;
  const h = w * 1.05;
  if (w < 26) return;
  ctx.fillStyle = '#241243';
  ctx.fillRect(x - w * 1.18, y - h, Math.max(3, w * 0.07), h);
  ctx.fillRect(x + w * 1.11, y - h, Math.max(3, w * 0.07), h);
  ctx.fillStyle = '#ffcf3f';
  ctx.strokeStyle = '#241243'; ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.beginPath(); ctx.roundRect(x - w * 1.2, y - h - w * 0.34, w * 2.4, w * 0.36, w * 0.06); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#241243';
  ctx.font = `900 ${Math.max(10, w * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - h - w * 0.15);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#14141c' : '#f7f4ea';
    ctx.fillRect(x - w * 1.2 + (w * 2.4 * i) / 10, y - h + w * 0.02, (w * 2.4) / 10, w * 0.09);
  }
}

export function drawItemBox(ctx, x, y, s, time) {
  const bob = Math.sin(time * 3.4 + x * 0.05) * s * 0.1;
  const cy = y - s * 0.75 + bob;
  const glow = ctx.createRadialGradient(x, cy, 2, x, cy, s * 1.15);
  glow.addColorStop(0, 'rgba(140,255,170,0.55)');
  glow.addColorStop(1, 'rgba(140,255,170,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, cy, s * 1.15, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(x - s / 2, cy - s / 2, x + s / 2, cy + s / 2);
  grad.addColorStop(0, '#b8ffd0'); grad.addColorStop(0.5, '#2ee66b'); grad.addColorStop(1, '#0d9d4e');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#063d22'; ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.beginPath(); ctx.roundRect(x - s / 2, cy - s / 2, s, s, s * 0.18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${s * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', x, cy + s * 0.04);
}

// Rear-view kart: wheels, body, spoiler, driver and helmet, all coloured
// per racer, with shield bubble, boost flames and spin stars when active.
export function drawKartShape(ctx, cx, baseY, w, racer, time, opts = {}) {
  const h = w * 0.74;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(clamp(racer.steerVis, -1.4, 1.4) * 0.055);
  ctx.fillStyle = 'rgba(10,6,20,0.4)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.56, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  if (racer.boostTimer > 0) {
    for (const side of [-1, 1]) {
      const fl = h * (0.5 + Math.sin(time * 42 + side * 2) * 0.16);
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff8c42'); grad.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * w * 0.2 - w * 0.07, -h * 0.16);
      ctx.lineTo(side * w * 0.2, -h * 0.16 + fl);
      ctx.lineTo(side * w * 0.2 + w * 0.07, -h * 0.16);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels with hubcaps.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#15151f';
    ctx.beginPath(); ctx.roundRect(side * w * 0.5 - w * 0.13, -h * 0.42, w * 0.26, h * 0.42, w * 0.08); ctx.fill();
    ctx.fillStyle = '#8b93a7';
    ctx.beginPath(); ctx.arc(side * w * 0.5, -h * 0.2, w * 0.07, 0, Math.PI * 2); ctx.fill();
  }
  // Body shell and rear wing.
  ctx.fillStyle = racer.body;
  ctx.strokeStyle = 'rgba(10,6,20,0.55)'; ctx.lineWidth = Math.max(1.5, w * 0.018);
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -h * 0.08); ctx.lineTo(-w * 0.38, -h * 0.52);
  ctx.quadraticCurveTo(0, -h * 0.66, w * 0.38, -h * 0.52);
  ctx.lineTo(w * 0.44, -h * 0.08);
  ctx.quadraticCurveTo(0, h * 0.02, -w * 0.44, -h * 0.08);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.roundRect(-w * 0.46, -h * 0.78, w * 0.92, h * 0.13, h * 0.05); ctx.fill();
  ctx.fillRect(-w * 0.3, -h * 0.66, w * 0.07, h * 0.16);
  ctx.fillRect(w * 0.23, -h * 0.66, w * 0.07, h * 0.16);
  ctx.fillStyle = '#f7f4ea';
  ctx.beginPath(); ctx.roundRect(-w * 0.13, -h * 0.42, w * 0.26, h * 0.24, w * 0.04); ctx.fill();
  ctx.fillStyle = '#241243';
  ctx.font = `900 ${Math.max(9, h * 0.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(racer.idx + 1), 0, -h * 0.29);
  // Exhausts.
  ctx.fillStyle = '#565d73';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * w * 0.2, -h * 0.16, w * 0.055, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Driver: suit, arms to the wheel, helmet with stripe.
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.roundRect(-w * 0.19, -h * 0.86, w * 0.38, h * 0.34, w * 0.1); ctx.fill();
  ctx.strokeStyle = racer.trim; ctx.lineWidth = Math.max(2, w * 0.07); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.17, -h * 0.78); ctx.lineTo(-w * 0.3, -h * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.17, -h * 0.78); ctx.lineTo(w * 0.3, -h * 0.6); ctx.stroke();
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,6,20,0.4)'; ctx.lineWidth = Math.max(1.5, w * 0.015); ctx.stroke();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.roundRect(-w * 0.045, -h * 1.15, w * 0.09, h * 0.3, w * 0.04); ctx.fill();
  if (racer.shield) {
    ctx.fillStyle = 'rgba(110,220,255,0.20)';
    ctx.strokeStyle = 'rgba(160,235,255,0.85)'; ctx.lineWidth = Math.max(2, w * 0.025);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.62, h * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 0.95, w * 0.13, h * 0.09, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  if (racer.spinTimer > 0) {
    ctx.fillStyle = '#ffe45e';
    ctx.font = `900 ${Math.max(11, w * 0.17)}px system-ui, sans-serif`;
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + (i * Math.PI * 2) / 3;
      ctx.fillText('★', Math.cos(a) * w * 0.3, -h * 1.28 + Math.sin(a) * h * 0.09);
    }
  }
  ctx.restore();
  if (opts.label && w > 40) {
    ctx.font = `800 ${clamp(w * 0.16, 11, 19)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,8,32,0.85)';
    const label = `${racer.position} ${racer.name}`;
    ctx.strokeText(label, cx, baseY - h * 1.32);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, cx, baseY - h * 1.32);
  }
}

export function drawScene(ctx, state) {
  const player = state.racers[0];
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((state.rng() - 0.5) * state.shake * 14, (state.rng() - 0.5) * state.shake * 10);
  }
  drawSky(ctx, state);
  const track = state.track;
  const camDist = player.dist - PLAYER_Z;
  const baseSeg = segmentAt(track, camDist);
  const basePct = (((camDist % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(track, player.dist);
  const playerPct = (((player.dist % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.y, playerSeg.p2.y, playerPct);
  let maxY = VIEW_H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.count];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2.2));
    seg.clip = maxY;
    const loopZ = Math.floor(camDist / track.lapLength) * track.lapLength + (seg.looped ? track.lapLength : 0);
    project(seg.p1, player.x * ROAD_W - x, CAM_H + playerY, camDist, seg.p1.z + loopZ);
    project(seg.p2, player.x * ROAD_W - x - dx, CAM_H + playerY, camDist, seg.p2.z + loopZ);
    x += dx; dx += seg.curve;
    seg.drawn = false;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, seg, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(232,110,80,${(seg.fog * 0.55).toFixed(3)})`;
      ctx.fillRect(0, seg.p2.screen.y, VIEW_W, seg.p1.screen.y - seg.p2.screen.y);
    }
    seg.drawn = true;
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }

  // Entities sorted far-to-near by track distance from the camera.
  const entities = [];
  const relDist = (dist) => {
    let d = dist - camDist;
    const lap = track.lapLength;
    d = ((d % lap) + lap) % lap;
    return d;
  };
  const screenFor = (dist, lateralX) => {
    const lapLen = track.lapLength;
    let delta = (((dist - player.dist) % lapLen) + lapLen) % lapLen;
    if (delta > lapLen / 2) delta -= lapLen;
    if (delta < -500 || delta > DRAW_DIST * SEG_LEN) return null;
    const seg = segmentAt(track, dist);
    if (!seg.drawn) return null;
    const pct = (((dist % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
    const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct);
    const roadX = lerp(seg.p1.screen.x, seg.p2.screen.x, pct);
    const roadY = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
    return {
      x: roadX + (scale * lateralX * ROAD_W * VIEW_W) / 2,
      y: roadY,
      scale,
      roadW: lerp(seg.p1.screen.w, seg.p2.screen.w, pct),
      clip: seg.clip,
    };
  };
  for (const seg of drawn) {
    if (seg.sprite && seg.sprite.kind !== 'gantry') {
      const pos = screenFor(seg.p1.z + (seg.looped ? track.lapLength : 0) - (seg.looped ? track.lapLength : 0), seg.sprite.offset);
      if (pos) entities.push({ d: relDist(seg.p1.z), draw: () => {
        const s = clamp(pos.roadW * 0.8 * seg.sprite.scale, 4, 295);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VIEW_W, pos.clip); ctx.clip();
        drawRoadside(ctx, seg.sprite.kind, pos.x, pos.y, seg.sprite.kind.includes('sign') ? s * 0.62 : s, state.time);
        ctx.restore();
      } });
    }
    if (seg.checkpoint || seg.index === 14) {
      entities.push({ d: relDist(seg.p1.z), draw: () => drawGantry(ctx, seg, seg.checkpoint ? 'CHECKPOINT' : 'CINDER CIRCUIT') });
    }
  }
  for (const box of state.itemBoxes) {
    if (!box.active) continue;
    const dist = box.seg * SEG_LEN;
    const pos = screenFor(dist, box.x);
    if (!pos) continue;
    entities.push({ d: relDist(dist), draw: () => {
      const s = clamp(pos.roadW * 0.27, 3, 130);
      drawItemBox(ctx, pos.x, pos.y, s, state.time);
    } });
  }
  for (const slick of state.slicks) {
    const pos = screenFor(slick.dist, slick.x);
    if (!pos) continue;
    entities.push({ d: relDist(slick.dist), draw: () => {
      const w = clamp(pos.roadW * 0.55, 3, 220);
      ctx.fillStyle = 'rgba(24,16,48,0.88)';
      ctx.beginPath(); ctx.ellipse(pos.x, pos.y, w * 0.55, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(150,130,255,0.5)';
      ctx.beginPath(); ctx.ellipse(pos.x - w * 0.16, pos.y - w * 0.03, w * 0.2, w * 0.05, -0.3, 0, Math.PI * 2); ctx.fill();
    } });
  }
  for (const p of state.projectiles) {
    const pos = screenFor(p.dist, p.x);
    if (!pos) continue;
    entities.push({ d: relDist(p.dist), draw: () => {
      const s = clamp(pos.roadW * 0.34, 4, 120);
      const cy = pos.y - s * 0.8 + Math.sin(state.time * 16 + p.wobble) * s * 0.08;
      const grad = ctx.createRadialGradient(pos.x, cy, 1, pos.x, cy, s);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.5, '#ff8c42'); grad.addColorStop(1, 'rgba(230,59,78,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(pos.x, cy, s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a1f10';
      ctx.beginPath(); ctx.arc(pos.x - s * 0.18, cy - s * 0.1, s * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(pos.x + s * 0.18, cy - s * 0.1, s * 0.09, 0, Math.PI * 2); ctx.fill();
    } });
  }
  for (const particle of state.particles) {
    const pos = screenFor(particle.dist, particle.x);
    if (!pos) continue;
    entities.push({ d: relDist(particle.dist), draw: () => {
      const s = clamp(pos.roadW * 0.09 * particle.size, 1.5, 46);
      const alpha = 1 - particle.age / particle.life;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      const rise = particle.kind === 'dust' ? particle.age * 26 : particle.age * 12;
      ctx.beginPath(); ctx.arc(pos.x, pos.y - s * 0.4 - rise, s * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } });
  }
  for (const racer of state.racers) {
    if (racer.isPlayer) continue;
    const pos = screenFor(racer.dist, racer.x);
    if (!pos) continue;
    entities.push({ d: relDist(racer.dist), draw: () => {
      const w = clamp(pos.roadW * 0.37, 6, 340);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VIEW_W, pos.clip + 4); ctx.clip();
      drawKartShape(ctx, pos.x, pos.y, w, racer, state.time, { label: w < 215 });
      ctx.restore();
    } });
  }
  entities.sort((a, b) => b.d - a.d);
  for (const e of entities) e.draw();

  // The player's kart, big at the bottom, leaning with steering and drift.
  const bounce = Math.abs(player.speed) > 300 ? Math.sin(state.time * 31) * 1.6 : 0;
  const playerScreenX = VIEW_W / 2 + clamp(player.steerVis, -1.3, 1.3) * 26;
  drawKartShape(ctx, playerScreenX, VIEW_H - 58 + bounce, 252, player, state.time, {});

  // Boost speed streaks at the edges.
  if (player.boostTimer > 0 && player.speed > 5000) {
    ctx.strokeStyle = 'rgba(255,240,200,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const y = 120 + ((i * 137 + state.time * 900) % 480);
      const len = 60 + (i % 4) * 26;
      ctx.beginPath();
      ctx.moveTo(side > 0 ? VIEW_W - 8 : 8, y);
      ctx.lineTo(side > 0 ? VIEW_W - 8 - len : 8 + len, y + 14);
      ctx.stroke();
    }
  }
  ctx.restore();
}

