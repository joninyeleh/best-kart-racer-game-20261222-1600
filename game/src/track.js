// The Cinder Circuit itself: a closed volcanic-island loop built from
// eased road sections (straights, sweepers, a hairpin with an ash shortcut,
// climbs and drops). Each segment knows its curve, height, roadside
// dressing, item row, boost pad and checkpoint arch; render.js projects
// them, karts.js and items.js race over them.
import { SEG_LEN, RUMBLE } from './config.js';
import { makeRng, easeIn, easeInOut, clamp } from './random.js';

// [enter, hold, leave, curve, height, tag] — curve > 0 bends right.
const SECTIONS = [
  [30, 0, 0, 0, 0, 'start-straight'],
  [25, 25, 25, 2, 1300, 'ember-rise'],
  [10, 12, 10, 0, -700, 'crest-drop'],
  [25, 25, 25, -3, 700, 'palm-sweeper'],
  [20, 30, 20, 4.2, -1000, 'hairpin'],
  [25, 0, 0, 0, -300, 'ash-flats'],
  [20, 20, 20, -2, 1600, 'caldera-climb'],
  [20, 20, 20, 3, -1600, 'lava-falls'],
  [22, 0, 0, 0, 0, 'boost-straight'],
  [20, 25, 20, -4, 900, 'obsidian-left'],
  [20, 20, 20, 2, -900, 'sunset-right'],
  [34, 0, 0, 0, 0, 'finish-straight'],
];

const ITEM_ROWS = [72, 140, 208, 276, 344, 412, 480, 545];
const BOOST_PADS = [
  { seg: 108, x: -0.45 }, { seg: 258, x: 0.45 },
  { seg: 392, x: 0 }, { seg: 508, x: -0.45 },
];

export function buildTrack() {
  const segments = [];
  const rng = makeRng(20261222);
  let y = 0;
  const lastY = () => (segments.length ? segments[segments.length - 1].p2.y : 0);

  function addSegment(curve, y1, y2, tag) {
    const n = segments.length;
    segments.push({
      index: n, curve, tag,
      p1: { x: 0, y: y1, z: n * SEG_LEN },
      p2: { x: 0, y: y2, z: (n + 1) * SEG_LEN },
      band: Math.floor(n / RUMBLE) % 2,
      sprite: null, itemRow: false, boostPad: null,
      shortcut: false, checkpoint: false, finish: n === 0,
    });
  }
  function addRoad(enter, hold, leave, curve, height, tag) {
    const startY = lastY();
    const endY = startY + height;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total), easeInOut(startY, endY, (n + 1) / total), tag);
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total), easeInOut(startY, endY, (enter + n + 1) / total), tag);
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total), easeInOut(startY, endY, (enter + hold + n + 1) / total), tag);
    y = endY;
  }
  for (const [enter, hold, leave, curve, height, tag] of SECTIONS) addRoad(enter, hold, leave, curve, height, tag);

  const count = segments.length;
  const lapLength = count * SEG_LEN;

  // The ash shortcut cuts the hairpin: a dirt lane outside the rumble that
  // trades grip for distance (progress runs faster while you hold it).
  let shortcutStart = -1, shortcutEnd = -1;
  segments.forEach((s) => {
    if (s.tag === 'hairpin') { if (shortcutStart < 0) shortcutStart = s.index; shortcutEnd = s.index; }
  });
  for (let i = shortcutStart + 8; i <= shortcutEnd - 4; i++) segments[i].shortcut = true;

  for (const row of ITEM_ROWS) if (segments[row]) segments[row].itemRow = true;
  for (const pad of BOOST_PADS) if (segments[pad.seg]) segments[pad.seg].boostPad = pad.x;
  segments[Math.floor(count / 3)].checkpoint = true;
  segments[Math.floor((count * 2) / 3)].checkpoint = true;

  // Roadside dressing: palms, obsidian rocks, ember torches, warning signs.
  const kinds = ['palm', 'rock', 'torch', 'palm', 'rock', 'sign'];
  for (let i = 4; i < count; i += 5) {
    const side = i % 10 === 4 ? -1 : 1;
    segments[i].sprite = {
      kind: kinds[Math.floor(rng() * kinds.length)],
      offset: side * (2.55 + rng() * 1.5),
      scale: 0.8 + rng() * 0.7,
    };
  }
  if (segments[shortcutStart + 4]) segments[shortcutStart + 4].sprite = { kind: 'shortcut-sign', offset: 2.3, scale: 1.15 };
  if (segments[14]) segments[14].sprite = { kind: 'gantry', offset: 0, scale: 1 };

  return {
    segments, count, lapLength, shortcutStart, shortcutEnd,
    minimap: buildMinimap(segments),
  };
}

// The minimap outline: a clean closed loop sampled once per segment, so
// kart dots travel it at true race progress and the orange stretch is
// exactly the hairpin shortcut. (The pseudo-3D road itself is built from
// curves above; this is its map, drawn to be read at a glance.)
const MINIMAP_LOOP = [
  [0.50, 0.93], [0.76, 0.88], [0.93, 0.64], [0.85, 0.38], [0.63, 0.31],
  [0.67, 0.12], [0.45, 0.05], [0.29, 0.19], [0.37, 0.38], [0.17, 0.47],
  [0.09, 0.71], [0.25, 0.90],
];
function buildMinimap(segments) {
  const pts = [];
  const n = MINIMAP_LOOP.length;
  for (let i = 0; i < segments.length; i++) {
    const t = (i / segments.length) * n;
    const k = Math.floor(t) % n, f = t - Math.floor(t);
    const p0 = MINIMAP_LOOP[(k + n - 1) % n], p1 = MINIMAP_LOOP[k];
    const p2 = MINIMAP_LOOP[(k + 1) % n], p3 = MINIMAP_LOOP[(k + 2) % n];
    const cat = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * f
      + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    pts.push({ x: cat(p0[0], p1[0], p2[0], p3[0]), y: cat(p0[1], p1[1], p2[1], p3[1]) });
  }
  return pts;
}

export function segmentAt(track, dist) {
  const idx = Math.floor(dist / SEG_LEN);
  return track.segments[((idx % track.count) + track.count) % track.count];
}

export function segmentIndexAt(track, dist) {
  const idx = Math.floor(dist / SEG_LEN);
  return ((idx % track.count) + track.count) % track.count;
}

// Average curve a little ahead, for AI racing lines and camera lean.
export function curveAhead(track, dist, segmentsAhead = 14) {
  let sum = 0;
  const base = Math.floor(dist / SEG_LEN);
  for (let i = 4; i < 4 + segmentsAhead; i++) {
    sum += track.segments[(((base + i) % track.count) + track.count) % track.count].curve;
  }
  return clamp(sum / segmentsAhead, -4.5, 4.5);
}

export function lapOf(track, dist) {
  return clamp(Math.floor(dist / track.lapLength) + 1, 1, 99);
}
