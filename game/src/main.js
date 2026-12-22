// Cinder Circuit — Ember Kart Grand Prix.
// Entry point and race director: owns the game state, runs the frame
// loop, moves between title / countdown / race / pause / finish, tracks
// laps and best lap, and turns gameplay events into sound and messages.
// Track, karts, items, rendering, HUD, audio and input live in their
// own modules; this file only coordinates them.
import { VIEW_W, VIEW_H, DIFFICULTIES, ITEMS, TOTAL_LAPS, MAX_SPEED } from './config.js';
import { makeRng, ordinal, formatTime } from './random.js';
import { buildTrack, segmentAt } from './track.js';
import { makeRacers, placeOnGrid, stepPlayer, stepAI, resolveKartCollisions, updatePositions } from './karts.js';
import { makeItemBoxes, makeBoostPads, useItem, updateItems } from './items.js';
import { updateParticles, spawnBurst } from './fx.js';
import { drawScene } from './render.js';
import { drawHUD, drawTitle, drawCountdown, drawPause, drawFinish, TITLE_BUTTONS, AGAIN_BUTTON } from './hud.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261222;
const shotName = params.get('shot');

const state = {
  mode: 'title',
  time: 0,
  raceTime: 0,
  countdown: 0,
  countdownStage: -1,
  difficultyKey: 'pro',
  difficulty: DIFFICULTIES.pro,
  track: buildTrack(),
  racers: null,
  itemBoxes: null,
  boostPads: null,
  projectiles: [],
  slicks: [],
  particles: [],
  events: [],
  rng: makeRng(seed),
  message: null,
  subMessage: null,
  messageUntil: 0,
  bestLap: 0,
  lapStartTime: 0,
  lastLapIndex: -1,
  finishDist: 0,
  skyX: 0,
  shake: 0,
  muted: false,
};
state.racers = makeRacers(state.rng);
state.itemBoxes = makeItemBoxes(state.track);
state.boostPads = makeBoostPads(state.track);
state.finishDist = state.track.lapLength * TOTAL_LAPS;
placeOnGrid(state);

const audio = new AudioEngine();
const input = new Input(canvas);

function showMessage(message, sub = null, seconds = 2.1) {
  state.message = message;
  state.subMessage = sub;
  state.messageUntil = state.time + seconds;
}

function resetRace() {
  state.rng = makeRng(seed + Math.floor(state.time * 10));
  state.itemBoxes = makeItemBoxes(state.track);
  state.projectiles = [];
  state.slicks = [];
  state.particles = [];
  state.events = [];
  state.raceTime = 0;
  state.bestLap = 0;
  state.lapStartTime = 0;
  state.lastLapIndex = -1;
  state.message = null;
  placeOnGrid(state);
}

function startCountdown() {
  audio.ensureStarted();
  resetRace();
  state.mode = 'countdown';
  state.countdown = 3.2;
  state.countdownStage = -1;
  statusEl.textContent = 'On the grid. Countdown started.';
}

function finishRace() {
  const player = state.racers[0];
  state.mode = 'finish';
  player.finishTime = state.raceTime;
  updatePositions(state);
  audio.fanfare();
  spawnBurst(state, player.dist + 600, player.x, '#ffcf3f', 30, 'star');
  statusEl.textContent = `Finished ${ordinal(player.position)} of 8 in ${formatTime(state.raceTime)}.`;
}

function trackLaps() {
  const player = state.racers[0];
  const lapIndex = Math.floor(player.dist / state.track.lapLength);
  if (lapIndex === state.lastLapIndex) return;
  const previous = state.lastLapIndex;
  state.lastLapIndex = lapIndex;
  if (lapIndex === 0) { state.lapStartTime = state.raceTime; return; }
  if (lapIndex > previous && lapIndex >= 1) {
    const lapTime = state.raceTime - state.lapStartTime;
    state.lapStartTime = state.raceTime;
    if (lapIndex >= 1 && lapIndex <= TOTAL_LAPS && lapTime > 5) {
      if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
    }
    if (lapIndex === 1) { showMessage('LAP 2', `Lap 1: ${formatTime(lapTime)} — ${ordinal(player.position)} of 8`); audio.lapJingle(false); }
    else if (lapIndex === 2) { showMessage('FINAL LAP!', `Best ${formatTime(state.bestLap)} — bring it home!`); audio.lapJingle(true); }
    else if (lapIndex >= TOTAL_LAPS) finishRace();
  }
  for (const r of state.racers) {
    if (!r.isPlayer && !r.finished && r.dist >= state.finishDist) {
      r.finished = true;
      r.finishTime = state.raceTime;
    }
  }
}

function drainEvents() {
  const player = state.racers[0];
  for (const event of state.events) {
    const mine = event.racer === player;
    switch (event.type) {
      case 'pickup':
        if (mine) { audio.pickup(); showMessage(ITEMS[event.item].label, 'SPACE to use it', 1.5); }
        break;
      case 'boost': if (mine) { audio.boost(); showMessage('PEPPER BOOST!', null, 1.3); } break;
      case 'mini-turbo': audio.boost(); showMessage(event.orange ? 'ORANGE MINI-TURBO!' : 'MINI-TURBO!', null, 1.1); break;
      case 'pad': if (mine) audio.pad(); break;
      case 'shield': if (mine) { audio.shieldUp(); showMessage('BUBBLE SHIELD UP', 'It eats one hit', 1.4); } break;
      case 'launch': if (mine) { audio.launch(); showMessage('EMBER SEEKER AWAY!', null, 1.3); } break;
      case 'oil': if (mine) { audio.splat(); showMessage('OIL SLICK DROPPED', null, 1.3); } break;
      case 'hit':
        if (mine) { audio.hit(); state.shake = 1; showMessage('SPUN OUT!', 'Shake it off — go!', 1.6); }
        else if (Math.abs(event.racer.dist - player.dist) < 9000) audio.hit();
        break;
      case 'shield-block':
        if (mine) { audio.shieldUp(); showMessage('SHIELD SAVED YOU!', null, 1.5); }
        break;
      case 'bump': audio.bump(); state.shake = Math.max(state.shake, 0.45); break;
      case 'scrape': state.shake = Math.max(state.shake, 0.3); break;
      default: break;
    }
  }
  state.events = [];
}

function hitButton(click, rect) {
  return click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h;
}

function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 2.4);
  const player = state.racers[0];
  const clicks = input.drainClicks();
  if (input.anyGesture) audio.ensureStarted();

  if (input.wasPressed('m')) {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  }

  if (state.mode === 'title') {
    state.skyX += dt * 14;
    for (const click of clicks) {
      for (const key of Object.keys(DIFFICULTIES)) {
        if (hitButton(click, TITLE_BUTTONS[key])) {
          state.difficultyKey = key;
          state.difficulty = DIFFICULTIES[key];
          audio.beep(false);
        }
      }
      if (hitButton(click, TITLE_BUTTONS.start)) startCountdown();
    }
    if (input.wasPressed('enter', ' ')) startCountdown();
    if (input.wasPressed('1')) { state.difficultyKey = 'rookie'; state.difficulty = DIFFICULTIES.rookie; }
    if (input.wasPressed('2')) { state.difficultyKey = 'pro'; state.difficulty = DIFFICULTIES.pro; }
    if (input.wasPressed('3')) { state.difficultyKey = 'legend'; state.difficulty = DIFFICULTIES.legend; }
  } else if (state.mode === 'countdown') {
    state.countdown -= dt;
    const stage = state.countdown > 2.4 ? 0 : state.countdown > 1.6 ? 1 : state.countdown > 0.8 ? 2 : 3;
    if (stage !== state.countdownStage) {
      state.countdownStage = stage;
      audio.beep(stage === 3);
      if (stage === 3) {
        state.mode = 'race';
        state.raceTime = 0;
        showMessage('GO!', '3 laps — cross the finish first!', 1.6);
      }
    }
    if (input.wasPressed('r')) startCountdown();
  } else if (state.mode === 'race') {
    state.raceTime += dt;
    if (input.wasPressed('p', 'escape')) state.mode = 'pause';
    else if (input.wasPressed('r')) startCountdown();
    else {
      if (input.wasPressed(' ', 'e')) useItem(state, player);
      stepPlayer(state, dt, input);
      for (const r of state.racers) if (!r.isPlayer) stepAI(state, r, dt);
      for (const r of state.racers) if (r.wantItem) { r.wantItem = false; useItem(state, r); }
      resolveKartCollisions(state);
      updateItems(state, dt);
      updatePositions(state);
      trackLaps();
      const seg = segmentAt(state.track, player.dist);
      state.skyX += seg.curve * player.speed * dt * 0.004 + player.steerVis * dt * 26;
    }
  } else if (state.mode === 'pause') {
    if (input.wasPressed('p', 'escape', 'enter')) state.mode = 'race';
    if (input.wasPressed('r')) startCountdown();
  } else if (state.mode === 'finish') {
    for (const r of state.racers) {
      if (!r.isPlayer && r.speed > 0) { r.dist += r.speed * dt; r.speed = Math.max(0, r.speed - 900 * dt); }
    }
    player.dist += player.speed * dt;
    player.speed = Math.max(0, player.speed - 900 * dt);
    if (input.wasPressed('enter', 'r', ' ')) startCountdown();
    for (const click of clicks) if (hitButton(click, AGAIN_BUTTON)) startCountdown();
  }

  updateParticles(state, dt);
  drainEvents();
  const racing = state.mode === 'race' || state.mode === 'countdown';
  const revving = state.mode === 'countdown' && input.throttle ? 0.55 : Math.abs(player.speed) / MAX_SPEED;
  audio.updateEngine(revving, player.drift.active && state.mode === 'race', racing);
  audio.updateMusic(dt, state.mode === 'race');
  input.endFrame();
}

function draw() {
  drawScene(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'countdown') drawCountdown(ctx, state);
  else if (state.mode === 'race' || state.mode === 'pause') {
    drawHUD(ctx, state);
    if (state.mode === 'pause') drawPause(ctx, state);
  } else if (state.mode === 'finish') drawFinish(ctx, state);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotName) {
  state.time = 12.5;
  stageShot(state, shotName);
  draw();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    if (dt > 0) update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Playtest handle, only with ?test=1 or a screenshot staging: lets the
// maker verify driving, items, laps and finish without cheat keys in play.
if (params.has('test') || shotName) {
  window.__kart = {
    state,
    start: startCountdown,
    give: (item) => { state.racers[0].item = item; },
    useItem: () => useItem(state, state.racers[0]),
    setPlayerDist: (dist) => { state.racers[0].dist = dist; state.racers[0].prevDist = dist; },
    snapshot: () => {
      const p = state.racers[0];
      return {
        mode: state.mode, dist: Math.round(p.dist), x: +p.x.toFixed(2),
        speed: Math.round(p.speed), position: p.position, item: p.item,
        lap: Math.min(TOTAL_LAPS, Math.floor(p.dist / state.track.lapLength) + 1),
        raceTime: +state.raceTime.toFixed(1), bestLap: state.bestLap,
        racers: state.racers.map((r) => ({ name: r.name, dist: Math.round(r.dist), pos: r.position })),
      };
    },
  };
}
