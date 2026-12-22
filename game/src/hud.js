// Everything drawn over the road: race HUD (position, lap, speed, item
// slot, minimap, center messages), the title screen with difficulty
// buttons, countdown lights, pause card and the finish standings.
import { VIEW_W, VIEW_H, ITEMS, DIFFICULTIES, KEYS_HELP, TOTAL_LAPS, MAX_SPEED } from './config.js';
import { clamp, ordinal, formatTime } from './random.js';
import { lapOf, segmentIndexAt } from './track.js';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(18,10,36,${alpha})`;
  ctx.strokeStyle = 'rgba(255,207,63,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size * 0.11);
  ctx.strokeStyle = color === '#241243' ? 'rgba(255,255,255,0.30)' : 'rgba(16,8,32,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawItemIcon(ctx, item, cx, cy, s) {
  const def = ITEMS[item];
  if (def.icon === 'pepper') {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.6);
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.42, -s * 0.1, s * 0.1, s * 0.5);
    ctx.quadraticCurveTo(-s * 0.05, s * 0.2, -s * 0.3, -s * 0.28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2ee66b';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.44, s * 0.22, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (def.icon === 'bubble') {
    ctx.fillStyle = 'rgba(110,220,255,0.35)';
    ctx.strokeStyle = '#aee9ff'; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(cx - s * 0.18, cy - s * 0.2, s * 0.13, s * 0.08, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (def.icon === 'ember') {
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, s * 0.55);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.55, '#ff8c42'); grad.addColorStop(1, 'rgba(230,59,78,0.15)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a1f10';
    ctx.beginPath(); ctx.arc(cx - s * 0.14, cy - s * 0.06, s * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + s * 0.14, cy - s * 0.06, s * 0.07, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#241b4d';
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.12, s * 0.5, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(150,130,255,0.75)';
    ctx.beginPath(); ctx.ellipse(cx - s * 0.18, cy, s * 0.2, s * 0.09, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241b4d';
    ctx.beginPath(); ctx.arc(cx + s * 0.3, cy - s * 0.34, s * 0.11, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMinimap(ctx, state) {
  const x = VIEW_W - 196, y = 18, w = 178, h = 150;
  panel(ctx, x, y, w, h, 0.55);
  const pts = state.track.minimap;
  const px = (p) => x + 16 + p.x * (w - 32);
  const py = (p) => y + 14 + p.y * (h - 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i % 4 === 0) { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); } });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#f4f1e8'; ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((p, i) => { if (i % 4 === 0) { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); } });
  ctx.closePath(); ctx.stroke();
  // Shortcut stretch in ember orange.
  ctx.strokeStyle = '#ff8c42'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = state.track.shortcutStart; i <= state.track.shortcutEnd; i += 2) {
    const p = pts[i % pts.length];
    if (i === state.track.shortcutStart) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p));
  }
  ctx.stroke();
  for (const r of state.racers) {
    const p = pts[segmentIndexAt(state.track, r.dist)];
    ctx.fillStyle = r.body;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(16,8,32,0.8)';
    ctx.lineWidth = r.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px(p), py(p), r.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  text(ctx, 'CINDER CIRCUIT', x + w / 2, y + h - 12, 12, '#ffd166', 'center', 800);
}

export function drawHUD(ctx, state) {
  const player = state.racers[0];
  const lap = clamp(lapOf(state.track, player.dist), 1, TOTAL_LAPS);
  panel(ctx, 18, 18, 232, 104);
  text(ctx, ordinal(player.position), 38, 58, 58, player.position === 1 ? '#ffcf3f' : '#ffffff');
  text(ctx, `/ 8`, 150, 72, 26, '#cfc8e8');
  text(ctx, `LAP ${lap}/${TOTAL_LAPS}`, 38, 102, 27, '#7CFC9B');
  text(ctx, formatTime(state.raceTime), 262, 44, 30, '#ffffff', 'left', 800);
  if (state.bestLap) text(ctx, `BEST ${formatTime(state.bestLap)}`, 262, 76, 19, '#ffd166', 'left', 700);

  drawMinimap(ctx, state);

  // Item slot, bottom-left.
  panel(ctx, 18, VIEW_H - 138, 150, 120, 0.66);
  if (player.item) {
    const def = ITEMS[player.item];
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.roundRect(30, VIEW_H - 126, 126, 72, 10); ctx.fill();
    drawItemIcon(ctx, player.item, 93, VIEW_H - 90, 62);
    text(ctx, def.label, 93, VIEW_H - 38, 16, def.color, 'center');
    text(ctx, 'SPACE', 93, VIEW_H - 132 + 6, 12, '#cfc8e8', 'center', 700);
  } else {
    text(ctx, 'ITEM', 93, VIEW_H - 108, 17, '#8f87b8', 'center', 800);
    text(ctx, '— empty —', 93, VIEW_H - 72, 18, '#8f87b8', 'center', 700);
    text(ctx, 'hit a ? box', 93, VIEW_H - 42, 15, '#6f679c', 'center', 700);
  }
  if (player.shield) text(ctx, 'SHIELD UP', 93, VIEW_H - 152, 17, '#4dd8ff', 'center');

  // Speedometer, bottom-right.
  const kmh = Math.round(Math.abs(player.speed) / MAX_SPEED * 132);
  panel(ctx, VIEW_W - 208, VIEW_H - 128, 190, 110, 0.66);
  text(ctx, String(kmh), VIEW_W - 196, VIEW_H - 82, 56, player.boostTimer > 0 ? '#ff8c42' : '#ffffff');
  text(ctx, 'km/h', VIEW_W - 76, VIEW_H - 64, 20, '#cfc8e8');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 192, VIEW_H - 42, 158, 12, 6); ctx.fill();
  ctx.fillStyle = player.boostTimer > 0 ? '#ff5a3c' : '#ffcf3f';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 192, VIEW_H - 42, 158 * clamp(Math.abs(player.speed) / (MAX_SPEED * 1.4), 0, 1), 12, 6);
  ctx.fill();
  if (player.drift.active) {
    const ready = player.drift.time >= 0.65;
    text(ctx, ready ? 'DRIFT BOOST READY!' : 'DRIFTING…', VIEW_W - 113, VIEW_H - 146, 19,
      player.drift.time >= 1.5 ? '#ff8c42' : ready ? '#4dd8ff' : '#ffe9a3', 'center');
  }
  if (state.muted) text(ctx, 'MUTED (M)', VIEW_W - 113, 190, 16, '#cfc8e8', 'center', 700);

  if (state.message && state.time < state.messageUntil) {
    const scale = 1 + Math.max(0, state.messageUntil - state.time - 1.55) * 0.6;
    text(ctx, state.message, VIEW_W / 2, 128, Math.round(54 * clamp(scale, 1, 1.35)), '#ffcf3f', 'center');
    if (state.subMessage) text(ctx, state.subMessage, VIEW_W / 2, 172, 24, '#ffffff', 'center', 800);
  }
  if (player.speed < -150) text(ctx, 'WRONG WAY!', VIEW_W / 2, 220, 40, '#ff5a3c', 'center');
  if (player.shortcutting) text(ctx, 'EMBER SHORTCUT!', VIEW_W / 2, 220, 34, '#ff8c42', 'center');
}

export const TITLE_BUTTONS = {
  rookie: { x: 96, y: 470, w: 150, h: 52 },
  pro: { x: 262, y: 470, w: 150, h: 52 },
  legend: { x: 428, y: 470, w: 150, h: 52 },
  start: { x: 96, y: 540, w: 482, h: 66 },
};
export const AGAIN_BUTTON = { x: VIEW_W / 2 - 205, y: 622, w: 410, h: 58 };

function drawButton(ctx, rect, label, active, big = false) {
  ctx.fillStyle = active ? '#ffcf3f' : 'rgba(24,14,48,0.82)';
  ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,207,63,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14); ctx.fill(); ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, big ? 32 : 24,
    active ? '#241243' : '#ffffff', 'center');
}

export function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, VIEW_W * 0.62, 0);
  grad.addColorStop(0, 'rgba(14,6,32,0.88)');
  grad.addColorStop(0.75, 'rgba(14,6,32,0.55)');
  grad.addColorStop(1, 'rgba(14,6,32,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'CINDER', 92, 108, 92, '#ffcf3f');
  text(ctx, 'CIRCUIT', 92, 188, 92, '#ff5a3c');
  text(ctx, 'EMBER KART GRAND PRIX', 96, 248, 27, '#ffffff', 'left', 800);
  text(ctx, '8 karts · 3 laps · items, drifts and one ash shortcut', 96, 288, 21, '#e8e2ff', 'left', 700);
  text(ctx, 'around a sunset volcano. Cross the finish first!', 96, 318, 21, '#e8e2ff', 'left', 700);
  KEYS_HELP.forEach(([key, what], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 96 + col * 300, y = 356 + row * 27;
    text(ctx, key, x, y, 17, '#7CFC9B', 'left', 800);
    text(ctx, what, x + 92, y, 16, '#cfc8e8', 'left', 600);
  });
  for (const key of Object.keys(DIFFICULTIES)) {
    drawButton(ctx, TITLE_BUTTONS[key], DIFFICULTIES[key].label, state.difficultyKey === key);
  }
  drawButton(ctx, TITLE_BUTTONS.start, '▶  START RACE  (ENTER)', true, true);
  text(ctx, 'Drift through corners and release for a mini-turbo. Behind? Item boxes know.', 96, 640, 18, '#ffd166', 'left', 700);
  text(ctx, 'The orange dirt lane at the hairpin cuts the corner — if you dare.', 96, 668, 18, '#ffd166', 'left', 700);
}

export function drawCountdown(ctx, state) {
  drawHUD(ctx, state);
  const t = state.countdown;
  const stage = t > 2.4 ? 0 : t > 1.6 ? 1 : t > 0.8 ? 2 : 3;
  panel(ctx, VIEW_W / 2 - 150, 74, 300, 118, 0.72);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = stage === 3 ? '#2ee66b' : i < stage ? '#e63b4e' : 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 78 + i * 78, 118, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  text(ctx, stage === 3 ? 'GO!' : String(3 - stage), VIEW_W / 2, 168, 34, stage === 3 ? '#2ee66b' : '#ffffff', 'center');
  text(ctx, 'ON THE GRID — 8 KARTS', VIEW_W / 2, 52, 24, '#ffffff', 'center', 800);
}

export function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(10,5,26,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 250, 210, 500, 300, 0.9);
  text(ctx, 'PAUSED', VIEW_W / 2, 282, 58, '#ffcf3f', 'center');
  text(ctx, 'P / ESC — resume', VIEW_W / 2, 348, 24, '#ffffff', 'center', 700);
  text(ctx, 'R — restart race', VIEW_W / 2, 388, 24, '#ffffff', 'center', 700);
  text(ctx, 'M — mute · SPACE — use item · SHIFT — drift', VIEW_W / 2, 428, 21, '#cfc8e8', 'center', 700);
}

export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(10,5,26,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = state.racers[0];
  const standings = [...state.racers].sort((a, b) => a.position - b.position);
  panel(ctx, VIEW_W / 2 - 330, 56, 660, 548, 0.92);
  const headline = player.position === 1 ? '🏆 YOU WIN THE GRAND PRIX!'
    : player.position <= 3 ? '🏁 PODIUM FINISH!' : '🏁 RACE COMPLETE';
  text(ctx, headline, VIEW_W / 2, 104, 40, '#ffcf3f', 'center');
  const stars = player.position === 1 ? '★★★' : player.position <= 3 ? '★★☆' : player.position <= 5 ? '★☆☆' : '☆☆☆';
  text(ctx, `${ordinal(player.position)} of 8   ${stars}   best lap ${formatTime(state.bestLap)}`,
    VIEW_W / 2, 148, 25, '#ffffff', 'center', 800);
  standings.forEach((r, i) => {
    const y = 196 + i * 46;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 300, y - 20, 600, 40, 10); ctx.fill();
    }
    text(ctx, ordinal(r.position), VIEW_W / 2 - 272, y, 26, r.position === 1 ? '#ffcf3f' : '#ffffff');
    ctx.fillStyle = r.body;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 196, y - 14, 40, 28, 7); ctx.fill(); ctx.stroke();
    text(ctx, r.isPlayer ? 'YOU (Ember)' : r.driver, VIEW_W / 2 - 140, y, 25, r.isPlayer ? '#ffcf3f' : '#ffffff', 'left', 800);
    const timeStr = r.finishTime ? formatTime(r.finishTime) : `+${formatTime(Math.max(0, (state.finishDist - r.dist) / 4800))}`;
    text(ctx, timeStr, VIEW_W / 2 + 272, y, 24, '#cfc8e8', 'right', 700);
  });
  drawButton(ctx, AGAIN_BUTTON, '↻  RACE AGAIN  (ENTER)', true, true);
}
