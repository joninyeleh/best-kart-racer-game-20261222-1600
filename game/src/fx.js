// Particles in track space (dist + lateral x), projected by render.js
// exactly like karts, so drift sparks, boost flames, dust and hit stars
// sit on the road instead of floating in screen space.

export function spawnBurst(state, dist, x, color, count, kind = 'spark') {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      dist: dist + (state.rng() - 0.5) * 160,
      x: x + (state.rng() - 0.5) * 0.5,
      vx: (state.rng() - 0.5) * 1.6,
      vDist: -state.rng() * 900,
      life: 0.35 + state.rng() * 0.45,
      age: 0,
      color,
      kind,
      size: 0.5 + state.rng() * 0.9,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.dist += p.vDist * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
}
