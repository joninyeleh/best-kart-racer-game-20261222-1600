// Screenshot staging (?shot=cover|grid|item|finish&seed=1): each shot
// arranges the real race state — real karts, items, HUD and track — at a
// readable moment, then main.js freezes it for the camera. Normal play
// never touches this file's paths.
import { SEG_LEN, TOTAL_LAPS } from './config.js';
import { placeOnGrid, updatePositions } from './karts.js';
import { spawnBurst } from './fx.js';

function setRacer(state, idx, dist, x, speed, extra = {}) {
  const r = state.racers[idx];
  r.dist = dist; r.prevDist = dist; r.x = x; r.speed = speed;
  Object.assign(r, extra);
  return r;
}

export function stageShot(state, name) {
  const lap = state.track.lapLength;
  placeOnGrid(state);
  state.particles = [];
  state.projectiles = [];
  state.slicks = [];
  state.message = null;
  state.subMessage = null;

  if (name === 'grid') {
    state.mode = 'countdown';
    state.countdown = 1.2;               // two red lights, "1" showing
    state.raceTime = 0;
    state.bestLap = 0;
    return;
  }
  if (name === 'cover') {
    // Mid-race on lap 2: three rivals ahead, item boxes coming up,
    // a Pepper Boost in hand and the minimap telling the story.
    state.mode = 'race';
    const base = lap + 324 * SEG_LEN;
    setRacer(state, 0, base, -0.18, 5650, { item: 'boost' });
    setRacer(state, 2, base + 2150, 0.42, 5750, { shield: true });       // Mira, shield up
    setRacer(state, 1, base + 3450, -0.5, 5900, { boostTimer: 1.4 });    // Vesk boosting
    setRacer(state, 3, base + 5100, 0.15, 5600, {});                     // Talo leads
    setRacer(state, 4, base - 1250, 0.55, 5500, {});
    setRacer(state, 5, base - 2600, -0.6, 5350, {});
    setRacer(state, 6, base - 4100, 0.1, 5200, {});
    setRacer(state, 7, base - 5800, -0.3, 5050, {});
    state.slicks.push({ dist: base + 3400, x: 0.62, owner: 3, age: 3 });
    state.raceTime = 38.4;
    state.bestLap = 24.6;
    state.message = 'LAP 2';
    state.subMessage = 'Item boxes ahead — Pepper Boost ready!';
    state.messageUntil = state.time + 999;
    updatePositions(state);
    return;
  }
  if (name === 'item') {
    // The comeback moment: orange drift boost lit, an Ember Seeker away,
    // and the kart ahead spinning out from the last hit.
    state.mode = 'race';
    const base = lap * 2 + 252 * SEG_LEN;
    const player = setRacer(state, 0, base, 0.34, 8150, { item: 'seeker', boostTimer: 1.7, boostPower: 1.08 });
    player.drift.active = true; player.drift.dir = 1; player.drift.time = 1.7;
    player.steerVis = 1.1;
    setRacer(state, 1, base + 4300, -0.55, 2600, { spinTimer: 0.85 });   // Vesk spun out
    setRacer(state, 2, base + 6600, 0.5, 5800, { shield: true });        // Mira leads
    setRacer(state, 3, base - 1500, -0.55, 5600, {});
    setRacer(state, 4, base - 3000, 0.2, 5450, {});
    setRacer(state, 5, base - 4600, -0.15, 5300, {});
    setRacer(state, 6, base - 6200, 0.6, 5150, {});
    setRacer(state, 7, base - 7900, -0.45, 5000, {});
    state.projectiles.push({ dist: base + 3450, x: 0.30, speed: 10200, owner: 0, life: 4, wobble: 1.2 });
    spawnBurst(state, base - 300, 0.1, '#ff8c42', 22, 'flame');
    spawnBurst(state, base + 4300, -0.55, '#ffe45e', 14, 'star');
    state.raceTime = 64.2;
    state.bestLap = 23.9;
    state.message = 'PEPPER BOOST!';
    state.subMessage = 'Ember Seeker away — Vesk is spinning!';
    state.messageUntil = state.time + 999;
    updatePositions(state);
    return;
  }
  if (name === 'finish') {
    state.mode = 'finish';
    const line = lap * TOTAL_LAPS;
    setRacer(state, 0, line + 2500, 0, 5400, { finishTime: 76.4 });
    setRacer(state, 2, line - 900, 0.45, 5600, {});
    setRacer(state, 1, line - 2100, -0.5, 5500, {});
    setRacer(state, 3, line - 3600, 0.2, 5400, {});
    setRacer(state, 4, line - 5400, -0.35, 5300, {});
    setRacer(state, 5, line - 7300, 0.55, 5200, {});
    setRacer(state, 6, line - 9500, -0.2, 5100, {});
    setRacer(state, 7, line - 11900, 0.3, 5000, {});
    state.raceTime = 76.4;
    state.bestLap = 23.9;
    state.finishDist = line;
    updatePositions(state);
  }
}
