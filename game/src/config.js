// Cinder Circuit tuning: track geometry, kart physics, the eight racers,
// the four items and the three difficulties. Everything the other modules
// need to agree on lives here so balance changes stay in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per track segment
export const RUMBLE = 3;             // segments per red/white rumble band
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // focal depth of the projection
export const DRAW_DIST = 150;        // segments drawn ahead of the player
export const FOG_DENSITY = 4.2;
export const TOTAL_LAPS = 3;

export const MAX_SPEED = 6200;       // world units per second, flat out
export const ACCEL = 2600;
export const BRAKE = 5200;
export const DECEL = 1300;           // coasting drag
export const OFFROAD_LIMIT = 2100;   // ash and grass cap your speed here
export const OFFROAD_DECEL = 3400;
export const REVERSE_MAX = -1400;
export const CENTRIFUGAL = 0.30;     // how hard corners throw you wide
export const BOOST_SPEED = 8600;     // pepper / mini-turbo top speed
export const DRIFT_MIN_TIME = 0.65;  // drift this long for a blue mini-turbo
export const DRIFT_ORANGE_TIME = 1.5;

export const RACERS = [
  { name: 'YOU',    driver: 'Ember',  body: '#ffcf3f', trim: '#22242e', helmet: '#ff5a3c', skill: 1.00 },
  { name: 'VESK',   driver: 'Vesk',   body: '#e63b4e', trim: '#2b0f16', helmet: '#ffd9de', skill: 0.995 },
  { name: 'MIRA',   driver: 'Mira',   body: '#2ec4b6', trim: '#07332f', helmet: '#eafffb', skill: 0.985 },
  { name: 'TALO',   driver: 'Talo',   body: '#7c5cff', trim: '#1d1440', helmet: '#ffe45e', skill: 0.975 },
  { name: 'BRIX',   driver: 'Brix',   body: '#ff8c42', trim: '#3a1c05', helmet: '#263238', skill: 0.965 },
  { name: 'SORA',   driver: 'Sora',   body: '#4da3ff', trim: '#0a2547', helmet: '#ffffff', skill: 0.955 },
  { name: 'PIKA-9', driver: 'Pika-9', body: '#9be15d', trim: '#22380f', helmet: '#ffcf3f', skill: 0.945 },
  { name: 'NOCT',   driver: 'Noct',   body: '#3a4157', trim: '#0d0f16', helmet: '#ff5a3c', skill: 0.935 },
];

export const ITEMS = {
  boost:  { label: 'PEPPER BOOST', short: 'BOOST',  color: '#ff5a3c', icon: 'pepper' },
  shield: { label: 'BUBBLE SHIELD', short: 'SHIELD', color: '#4dd8ff', icon: 'bubble' },
  seeker: { label: 'EMBER SEEKER', short: 'SEEKER', color: '#ffb03a', icon: 'ember' },
  oil:    { label: 'OIL SLICK',    short: 'OIL',    color: '#8d7bff', icon: 'oil' },
};

// Comeback weighting: the further back you are, the stronger the roll.
export const ITEM_WEIGHTS = [
  { boost: 2, shield: 5, seeker: 1, oil: 5 },   // 1st: defend, don't run away
  { boost: 3, shield: 4, seeker: 2, oil: 4 },
  { boost: 4, shield: 3, seeker: 3, oil: 3 },
  { boost: 5, shield: 2, seeker: 4, oil: 2 },
  { boost: 6, shield: 2, seeker: 4, oil: 1 },
  { boost: 7, shield: 1, seeker: 5, oil: 1 },
  { boost: 8, shield: 1, seeker: 5, oil: 1 },
  { boost: 9, shield: 1, seeker: 6, oil: 1 },   // 8th: a real way back
];

export const DIFFICULTIES = {
  rookie: { label: 'ROOKIE', aiSpeed: 0.90, rubber: 0.05, itemRate: 0.5 },
  pro:    { label: 'PRO',    aiSpeed: 0.965, rubber: 0.07, itemRate: 0.8 },
  legend: { label: 'LEGEND', aiSpeed: 1.005, rubber: 0.09, itemRate: 1.0 },
};

export const KEYS_HELP = [
  ['W / ↑', 'accelerate'], ['S / ↓', 'brake · reverse'],
  ['A D / ← →', 'steer'], ['SHIFT', 'drift (hold, release = mini-turbo)'],
  ['SPACE / E', 'use item'], ['P / ESC', 'pause'],
  ['M', 'mute'], ['R', 'restart race'],
];
