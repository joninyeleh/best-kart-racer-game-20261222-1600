// The eight karts: grid placement, player physics (accelerate, steer,
// drift into a mini-turbo, off-road ash, the hairpin shortcut), rival AI
// (racing line, rubber-banding, avoidance, item timing), kart-to-kart
// bumps and live race positions.
import {
  RACERS, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_LIMIT, OFFROAD_DECEL,
  REVERSE_MAX, CENTRIFUGAL, BOOST_SPEED, DRIFT_MIN_TIME, DRIFT_ORANGE_TIME,
  SEG_LEN,
} from './config.js';
import { clamp } from './random.js';
import { segmentAt, curveAhead } from './track.js';
import { spawnBurst } from './fx.js';

export function makeRacers(rng) {
  return RACERS.map((def, i) => ({
    idx: i, ...def, isPlayer: i === 0,
    dist: 0, prevDist: 0, x: 0, speed: 0, steerVis: 0,
    drift: { active: false, dir: 0, time: 0 },
    boostTimer: 0, boostPower: 1, shield: false, item: null,
    spinTimer: 0, invulnTimer: 0, position: i + 1,
    finished: false, finishTime: 0, offroad: false, shortcutting: false,
    wantItem: false, bumpCooldown: 0,
    ai: {
      laneOffset: (rng() - 0.5) * 0.7,
      wobblePhase: rng() * Math.PI * 2,
      itemTimer: 2 + rng() * 4,
      launchDelay: 0.08 + rng() * 0.35,
      shortcutTaste: rng(),
    },
  }));
}

// Two-column grid behind the finish line; the player starts 8th and earns
// every place, which is also what makes the comeback items matter.
export function placeOnGrid(state) {
  const order = [...state.racers].sort((a, b) => (a.isPlayer ? 1 : b.isPlayer ? -1 : a.idx - b.idx));
  order.forEach((r, slot) => {
    const row = Math.floor(slot / 2);
    r.dist = -900 - row * 1180 - (r.isPlayer ? 220 : 0);
    r.prevDist = r.dist;
    r.x = slot % 2 === 0 ? -0.45 : 0.45;
    r.speed = 0; r.item = null; r.shield = false;
    r.boostTimer = 0; r.spinTimer = 0; r.invulnTimer = 0;
    r.drift.active = false; r.drift.time = 0;
    r.finished = false; r.finishTime = 0; r.wantItem = false;
  });
  updatePositions(state);
}

export function updatePositions(state) {
  [...state.racers].sort((a, b) => b.dist - a.dist)
    .forEach((r, i) => { r.position = i + 1; });
}

function topSpeedFor(state, r) {
  let top = r.boostTimer > 0 ? BOOST_SPEED * r.boostPower : MAX_SPEED;
  if (r.shortcutting) top *= 0.84;               // dirt is slower, distance is shorter
  else if (r.offroad) top = Math.min(top, OFFROAD_LIMIT);
  return top;
}

function integrate(state, r, dt) {
  const seg = segmentAt(state.track, r.dist);
  r.shortcutting = seg.shortcut && r.x > 1.0 && r.x < 2.0;
  r.offroad = Math.abs(r.x) > 1.02 && !r.shortcutting;
  r.prevDist = r.dist;
  const progress = r.shortcutting && r.speed > 0 ? 1.34 : 1;
  r.dist += r.speed * dt * progress;
  if (r.boostTimer > 0) r.boostTimer -= dt;
  if (r.invulnTimer > 0) r.invulnTimer -= dt;
  if (r.bumpCooldown > 0) r.bumpCooldown -= dt;
  if (r.shortcutting && r.speed > 2500 && state.rng() < 0.5) {
    spawnBurst(state, r.dist - 200, r.x, '#c98a4b', 2, 'dust');
  }
  if (r.offroad && r.speed > 1800 && state.rng() < 0.35) {
    spawnBurst(state, r.dist - 200, r.x, '#8a7a5f', 2, 'dust');
  }
}

export function stepPlayer(state, dt, input) {
  const r = state.racers[0];
  const seg = segmentAt(state.track, r.dist);
  const speedPct = clamp(Math.abs(r.speed) / MAX_SPEED, 0, 1.4);

  if (r.spinTimer > 0) {
    r.spinTimer -= dt;
    r.speed = Math.max(0, r.speed - 5200 * dt);
    r.steerVis = Math.sin(state.time * 22) * 1.4;
    integrate(state, r, dt);
    return;
  }

  // Drift: hold Shift while steering at speed; release for a mini-turbo.
  const wantDrift = input.drifting && input.steer !== 0 && r.speed > MAX_SPEED * 0.42;
  if (wantDrift && !r.drift.active) { r.drift.active = true; r.drift.dir = input.steer; r.drift.time = 0; }
  if (r.drift.active) {
    if (!input.drifting || r.speed < MAX_SPEED * 0.3) {
      if (r.drift.time >= DRIFT_MIN_TIME) {
        const orange = r.drift.time >= DRIFT_ORANGE_TIME;
        r.boostTimer = Math.max(r.boostTimer, orange ? 1.5 : 0.9);
        r.boostPower = orange ? 1.06 : 1.0;
        state.events.push({ type: 'mini-turbo', orange });
        spawnBurst(state, r.dist - 250, r.x, orange ? '#ff8c42' : '#4dd8ff', 16, 'flame');
      }
      r.drift.active = false; r.drift.time = 0;
    } else {
      r.drift.time += dt;
      if (input.steer !== 0) r.drift.dir = input.steer;
      const spark = r.drift.time >= DRIFT_ORANGE_TIME ? '#ff8c42'
        : r.drift.time >= DRIFT_MIN_TIME ? '#4dd8ff' : '#ffe9a3';
      spawnBurst(state, r.dist - 260, r.x - r.drift.dir * 0.3, spark, 3, 'spark');
    }
  }

  const steerRate = (r.drift.active ? 3.1 : 2.05) * clamp(speedPct, 0.25, 1);
  r.x += input.steer * steerRate * dt * (r.speed < 0 ? -1 : 1);
  r.x -= speedPct * seg.curve * CENTRIFUGAL * dt * (r.drift.active ? 0.55 : 1);
  r.steerVis += ((r.drift.active ? r.drift.dir * 1.15 : input.steer) - r.steerVis) * Math.min(1, dt * 10);

  const top = topSpeedFor(state, r);
  if (input.throttle) r.speed += (r.boostTimer > 0 ? ACCEL * 1.9 : ACCEL) * dt;
  else if (input.brake) r.speed -= (r.speed > 60 ? BRAKE : ACCEL * 0.55) * dt;
  else r.speed -= DECEL * dt * Math.sign(r.speed);
  if (r.offroad && r.speed > OFFROAD_LIMIT) r.speed -= OFFROAD_DECEL * dt;
  if (r.drift.active) r.speed -= 260 * dt;
  r.speed = clamp(r.speed, REVERSE_MAX, Math.max(top, r.speed - 4200 * dt));
  if (!input.throttle && !input.brake && Math.abs(r.speed) < 90) r.speed = 0;

  if (Math.abs(r.x) > 2.15) {           // obsidian edge: scrape, don't vanish
    r.x = clamp(r.x, -2.15, 2.15);
    if (r.speed > 2000) { r.speed *= 0.94; state.events.push({ type: 'scrape' }); }
  }
  integrate(state, r, dt);
}

export function stepAI(state, r, dt) {
  const diff = state.difficulty;
  if (state.raceTime < r.ai.launchDelay) { integrate(state, r, dt); return; }
  if (r.spinTimer > 0) {
    r.spinTimer -= dt;
    r.speed = Math.max(0, r.speed - 5200 * dt);
    r.steerVis = Math.sin(state.time * 20 + r.idx) * 1.4;
    integrate(state, r, dt);
    return;
  }
  const curve = curveAhead(state.track, r.dist, 16);
  const seg = segmentAt(state.track, r.dist);

  // Racing line: apex the inside, plus a personal wobble so rivals differ.
  let lane = clamp(-curve * 0.17, -0.72, 0.72)
    + r.ai.laneOffset * 0.45
    + Math.sin(state.time * 0.7 + r.ai.wobblePhase) * 0.12;
  if (seg.shortcut && r.ai.shortcutTaste > 0.62) lane = 1.5;   // some rivals cut the hairpin
  for (const other of state.racers) {                          // don't rear-end anyone
    if (other === r) continue;
    const gap = other.dist - r.dist;
    if (gap > 0 && gap < 1100 && Math.abs(other.x - r.x) < 0.55) {
      lane = clamp(r.x + (r.x <= other.x ? -0.85 : 0.85), -0.9, 0.9);
    }
  }
  for (const slick of state.slicks) {                          // steer around oil
    const gap = slick.dist - r.dist;
    if (gap > 0 && gap < 1500 && Math.abs(slick.x - r.x) < 0.6) {
      lane = clamp(slick.x + (r.x <= slick.x ? -0.95 : 0.95), -0.95, 0.95);
    }
  }
  const steer = clamp((lane - r.x) * 1.6, -1, 1);
  r.x += steer * 1.9 * dt * clamp(Math.abs(r.speed) / MAX_SPEED, 0.2, 1);
  r.x -= clamp(Math.abs(r.speed) / MAX_SPEED, 0, 1.2) * seg.curve * CENTRIFUGAL * dt * 0.82;
  r.x = clamp(r.x, -1.95, 1.95);
  r.steerVis += (steer - r.steerVis) * Math.min(1, dt * 8);
  r.drift.active = Math.abs(seg.curve) > 3.1 && r.speed > MAX_SPEED * 0.55;
  if (r.drift.active && state.rng() < 0.6) spawnBurst(state, r.dist - 260, r.x, '#4dd8ff', 2, 'spark');

  // Pace: skill x difficulty, eased for sharp corners, gentle rubber-band.
  const player = state.racers[0];
  const gapToPlayer = player.dist - r.dist;
  const rubber = 1 + clamp(gapToPlayer / 42000, -1, 1) * diff.rubber;
  let target = MAX_SPEED * r.skill * diff.aiSpeed * rubber;
  if (Math.abs(curve) > 2.6) target *= 0.86;
  else if (Math.abs(curve) > 1.6) target *= 0.94;
  if (r.boostTimer > 0) target = BOOST_SPEED * r.boostPower;
  if (r.offroad) target = Math.min(target, OFFROAD_LIMIT);
  const rate = r.speed < target ? ACCEL * 0.92 : BRAKE * 0.8;
  r.speed += clamp(target - r.speed, -rate * dt, rate * dt);
  r.speed = clamp(r.speed, 0, BOOST_SPEED * 1.1);

  // Item timing: hold briefly, then use it where it makes sense.
  if (r.item) {
    r.ai.itemTimer -= dt;
    if (r.ai.itemTimer <= 0) {
      const ahead = state.racers.some((o) => o !== r && o.dist > r.dist && o.dist - r.dist < 7000);
      const behind = state.racers.some((o) => o !== r && o.dist < r.dist && r.dist - o.dist < 2600);
      const sensible = r.item === 'shield' || r.item === 'boost'
        || (r.item === 'seeker' && ahead) || (r.item === 'oil' && behind);
      if (sensible && state.rng() < diff.itemRate + 0.25) r.wantItem = true;
      else r.ai.itemTimer = 0.8 + state.rng() * 1.6;
    }
  }
  integrate(state, r, dt);
}

// Kart-to-kart contact: shove apart, trade a little speed, never overlap.
export function resolveKartCollisions(state) {
  const racers = state.racers;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i], b = racers[j];
      const dz = Math.abs(a.dist - b.dist);
      const dx = b.x - a.x;
      if (dz < SEG_LEN * 1.15 && Math.abs(dx) < 0.46) {
        const push = (0.46 - Math.abs(dx)) / 2 + 0.01;
        const dir = dx >= 0 ? 1 : -1;
        a.x = clamp(a.x - dir * push, -2.1, 2.1);
        b.x = clamp(b.x + dir * push, -2.1, 2.1);
        const faster = a.speed > b.speed ? a : b;
        const slower = faster === a ? b : a;
        if (faster.speed - slower.speed > 500) {
          slower.speed += (faster.speed - slower.speed) * 0.25;
          faster.speed *= 0.93;
        }
        if ((a.isPlayer || b.isPlayer) && state.racers[0].bumpCooldown <= 0) {
          state.racers[0].bumpCooldown = 0.35;
          state.events.push({ type: 'bump' });
          spawnBurst(state, state.racers[0].dist, state.racers[0].x, '#ffffff', 6, 'spark');
        }
      }
    }
  }
}
