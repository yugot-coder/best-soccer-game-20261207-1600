// config.js — tuning, teams and pitch geometry for Ember Strikers.
// One clear job: every number the rest of the game reads lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch rectangle, in view coordinates. The stands sit outside it.
export const PITCH = { x: 80, y: 96, w: 1120, h: 528 };
export const GOAL = { half: 78, depth: 26 }; // goal-mouth half-height, net depth
export const MATCH_SECONDS = 120; // a full match lasts two minutes
export const GOAL_CELEBRATE_MS = 2600;
export const KICKOFF_MS = 1400;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Ember Foxes',
    short: 'EMB',
    kit: '#ff7a1a',
    kitDark: '#c85a00',
    trim: '#fff3e0',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'Harbor Blues',
    short: 'HAR',
    kit: '#2f7fe0',
    kitDark: '#1c56a8',
    trim: '#eaf3ff',
    attack: -1, // attacks the left-hand goal
  },
};

// Formation slots as fractions of the pitch (x along attack, y across).
// Each team fields a goalkeeper, two defenders, a midfielder and a striker.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const TUNE = {
  playerRadius: 13,
  ballRadius: 8,
  walkSpeed: 235, // px per second
  sprintSpeed: 325,
  accel: 1900,
  friction: 6.5, // player velocity damping per second
  ballFriction: 1.35, // ball rolling damping per second
  ballBounce: 0.62, // post / wall bounce keeping
  dribbleOffset: 20, // ball sits this far ahead of its owner
  passSpeed: 520,
  passLead: 0.45, // seconds of target motion to lead a pass by
  shootSpeed: 640,
  shotRise: 300, // vertical speed of a shot, px/s
  gravity: 900, // ball height falls back at this rate
  staminaMax: 100,
  sprintDrain: 34, // stamina per second while sprinting
  staminaRegen: 20, // stamina per second while not sprinting
  tackleRange: 30,
  tackleCooldown: 0.9, // seconds between tackle attempts
  tackleWin: 0.62, // chance a tackle wins the ball clean
  aiShootRange: 330,
  aiPassPressure: 150, // an opponent this close makes the AI pass
  gkDiveSpeed: 430,
  crowdCount: 420, // dots in the stands
};

// Deterministic random: mulberry32, so staged screenshots are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
