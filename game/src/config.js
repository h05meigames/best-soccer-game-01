// Kampung Derby — shared constants: pitch geometry, teams, tuning.
// The canvas is a fixed 1280x720 logical field; render.js scales it to the window.

// Logical canvas size.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Scoreboard strip at the top; the pitch lives below it.
export const HUD_H = 72;

// The pitch rectangle (inside the canvas).
export const PITCH = { x: 36, y: 92, w: 1208, h: 596 };
export const GOAL_HALF = 78; // half-height of a goal mouth, in pitch pixels
export const GOAL_DEPTH = 26; // how far the net sticks out past the pitch line

// Match length in seconds of game time.
export const MATCH_SECONDS = 120;

// Player / ball sizes and speeds (pixels, pixels per second).
export const PLAYER_R = 15;
export const BALL_R = 9;
export const PLAYER_SPEED = 265;
export const PLAYER_ACCEL = 2400;
export const BALL_FRICTION = 0.55; // per-second velocity retention (pow(f, dt))
export const BALL_MAX_SPEED = 900;
export const SHOOT_POWER = 780;
export const PASS_POWER = 460;
export const DRIBBLE_OFFSET = 20; // ball rests this far ahead of its carrier

// Team definitions. Home attacks the right-hand goal, away attacks the left.
export const HOME = {
  key: 'home',
  name: 'MERAH',
  fullName: 'Merah Kampung',
  color: '#e23b3b',
  dark: '#8f1d1d',
  trim: '#ffd23e',
  attackDir: 1, // +x
};
export const AWAY = {
  key: 'away',
  name: 'BIRU',
  fullName: 'Biru Pasar',
  color: '#2f6fe0',
  dark: '#173a7d',
  trim: '#ffffff',
  attackDir: -1, // -x
};

// Formation spots, as fractions of the pitch (x from own goal, y from top).
// 5-a-side: goalkeeper, two defenders, two forwards.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'FW', x: 0.52, y: 0.3 },
  { role: 'FW', x: 0.52, y: 0.7 },
];

export const PLAYER_NAMES = {
  home: ['Rian', 'Budi', 'Agus', 'Dedi', 'Fajar'],
  away: ['Tono', 'Slamet', 'Joko', 'Bambang', 'Andi'],
};

export function goalCenter(team) {
  // The centre of the goal the given team attacks.
  const x = team.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

export function ownGoalCenter(team) {
  const x = team.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}
