// Item boxes, the comeback-weighted item roll, and the four items:
// Pepper Boost, Bubble Shield, Ember Seeker (homes to the kart ahead)
// and Oil Slick (dropped behind). Hits spin a kart exactly once; a
// shield eats one hit instead. Boost pads live here too.
import { ITEM_WEIGHTS, SEG_LEN } from './config.js';
import { clamp } from './random.js';
import { spawnBurst } from './fx.js';

export function makeItemBoxes(track) {
  const boxes = [];
  for (const seg of track.segments) {
    if (!seg.itemRow) continue;
    for (const x of [-0.62, 0, 0.62]) boxes.push({ seg: seg.index, x, active: true, respawn: 0 });
  }
  return boxes;
}

export function makeBoostPads(track) {
  return track.segments
    .filter((s) => s.boostPad !== null)
    .map((s) => ({ seg: s.index, x: s.boostPad }));
}

export function rollItem(state, position) {
  const weights = ITEM_WEIGHTS[clamp(position - 1, 0, 7)];
  let total = 0;
  for (const k in weights) total += weights[k];
  let roll = state.rng() * total;
  for (const k in weights) { roll -= weights[k]; if (roll <= 0) return k; }
  return 'boost';
}

// Did this kart cross the given in-lap distance during this step?
function crossed(state, r, inLapDist) {
  const lap = state.track.lapLength;
  const base = Math.floor(r.prevDist / lap) * lap;
  for (const candidate of [base + inLapDist, base + inLapDist + lap]) {
    if (r.prevDist < candidate && r.dist >= candidate) return true;
  }
  return false;
}

export function hitKart(state, r, source) {
  if (r.invulnTimer > 0 || r.spinTimer > 0) return false;
  if (r.shield) {
    r.shield = false;
    r.invulnTimer = 1.2;
    spawnBurst(state, r.dist, r.x, '#4dd8ff', 14, 'ring');
    state.events.push({ type: 'shield-block', racer: r, source });
    return true;
  }
  r.spinTimer = 1.15;
  r.invulnTimer = 2.2;
  r.speed *= 0.32;
  r.drift.active = false;
  spawnBurst(state, r.dist, r.x, '#ffe45e', 16, 'star');
  state.events.push({ type: 'hit', racer: r, source });
  return true;
}

export function useItem(state, r) {
  if (!r.item || r.spinTimer > 0) return false;
  const item = r.item;
  r.item = null;
  r.ai.itemTimer = 2 + state.rng() * 4;
  if (item === 'boost') {
    r.boostTimer = Math.max(r.boostTimer, 2.1);
    r.boostPower = 1.08;
    spawnBurst(state, r.dist - 280, r.x, '#ff5a3c', 18, 'flame');
    state.events.push({ type: 'boost', racer: r });
  } else if (item === 'shield') {
    r.shield = true;
    state.events.push({ type: 'shield', racer: r });
  } else if (item === 'seeker') {
    state.projectiles.push({
      dist: r.dist + 420, x: r.x, speed: 10200,
      owner: r.idx, life: 4.5, wobble: state.rng() * 6.28,
    });
    state.events.push({ type: 'launch', racer: r });
  } else if (item === 'oil') {
    state.slicks.push({ dist: r.dist - 520, x: r.x, owner: r.idx, age: 0 });
    state.events.push({ type: 'oil', racer: r });
  }
  return true;
}

export function updateItems(state, dt) {
  for (const box of state.itemBoxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
    }
  }
  for (const r of state.racers) {
    if (r.speed <= 0) continue;
    for (const box of state.itemBoxes) {
      if (!box.active || r.item) continue;
      if (Math.abs(r.x - box.x) < 0.4 && crossed(state, r, box.seg * SEG_LEN)) {
        box.active = false;
        box.respawn = 7;
        r.item = rollItem(state, r.position);
        r.ai.itemTimer = 1.6 + state.rng() * 3.5;
        spawnBurst(state, r.dist, r.x, '#7CFC9B', 10, 'spark');
        state.events.push({ type: 'pickup', racer: r, item: r.item });
      }
    }
    for (const pad of state.boostPads) {
      if (Math.abs(r.x - pad.x) < 0.44 && crossed(state, r, pad.seg * SEG_LEN)) {
        if (r.boostTimer < 0.9) {
          r.boostTimer = 1.1; r.boostPower = 1.02;
          spawnBurst(state, r.dist - 240, r.x, '#4dd8ff', 10, 'flame');
          state.events.push({ type: 'pad', racer: r });
        }
      }
    }
  }

  // Ember seekers: chase the nearest kart ahead, steering into its lane.
  for (const p of state.projectiles) {
    p.life -= dt;
    let target = null, bestGap = Infinity;
    for (const r of state.racers) {
      if (r.idx === p.owner) continue;
      const gap = r.dist - p.dist;
      if (gap > -300 && gap < bestGap) { bestGap = gap; target = r; }
    }
    if (target) p.x += clamp(target.x - p.x, -1, 1) * 2.6 * dt;
    p.dist += p.speed * dt;
    if (state.rng() < 0.8) spawnBurst(state, p.dist - 160, p.x, '#ffb03a', 2, 'flame');
    if (target && Math.abs(target.dist - p.dist) < 300 && Math.abs(target.x - p.x) < 0.5) {
      if (hitKart(state, target, 'seeker')) p.life = 0;
    }
    if (Math.abs(p.x) > 2.2) p.life = 0;
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);

  // Oil slicks: spin whoever crosses them (the dropper is safe at first).
  for (const slick of state.slicks) {
    slick.age += dt;
    for (const r of state.racers) {
      if (r.speed <= 400) continue;
      if (r.idx === slick.owner && slick.age < 2.5) continue;
      if (Math.abs(r.dist - slick.dist) < 230 && Math.abs(r.x - slick.x) < 0.42) {
        if (hitKart(state, r, 'oil')) slick.age = 999;
      }
    }
  }
  state.slicks = state.slicks.filter((s) => s.age < 26);
}
