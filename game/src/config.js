// Kampung Derby — every number the match shares, kept in one place.
// Pitch geometry, the team sheets and the tuning values live here so the
// match logic, the physics step, the AI and the renderer all read the
// same values and a tweak here moves the whole game together.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The pitch, measured in the same 1280-by-800 logical space the canvas draws in.
export const PITCH = { x: 90, y: 130, w: 1100, h: 460 };

// Half the height of a goal mouth, so the mouth itself is 140 px tall.
export const GOAL_HALF = 70;

// Body and ball sizes.
export const PLAYER_R = 14;
export const BALL_R = 7;

// A match lasts two minutes.
export const MATCH_SECONDS = 120;

// Shot, pass and running speeds, in pixels per second.
export const SHOOT_POWER = 780;
export const PASS_POWER = 520;
export const PLAYER_SPEED = 175;

// A loose ball keeps this fraction of its speed after one second.
export const BALL_FRICTION = 0.55;

// After a kick, the kicker's own team cannot deflect the ball for this long.
export const KICK_GRACE = 0.25;

// The pause on the centre spot before play resumes, and the goal celebration.
export const KICKOFF_COUNTDOWN = 1.2;
export const GOAL_PAUSE = 2.4;

// Seconds of holding Space for a fully charged power shot.
export const CHARGE_TIME = 0.8;

// Where each shirt lines up, as fractions measured from its own goal line
// across the pitch (x) and down the pitch (y). Index 0 is the keeper.
export const FORMATION = [
  { x: 0.02, y: 0.5 },
  { x: 0.3, y: 0.22 },
  { x: 0.3, y: 0.78 },
  { x: 0.58, y: 0.3 },
  { x: 0.58, y: 0.7 },
];

export const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];

export const NAMES = {
  home: ['Agus', 'Rian', 'Dedi', 'Budi', 'Fajar'],
  away: ['Eko', 'Joko', 'Tono', 'Andi', 'Sigit'],
};

export const TEAMS = {
  home: {
    key: 'home',
    label: 'MERAH',
    attackDir: 1,
    shirt: '#e5383b',
    shirtDark: '#a11d20',
    trim: '#ffd166',
  },
  away: {
    key: 'away',
    label: 'BIRU',
    attackDir: -1,
    shirt: '#2f6fed',
    shirtDark: '#1c46a8',
    trim: '#bfe3ff',
  },
};

// The middle of the pitch on the vertical axis.
export function pitchMidY() {
  return PITCH.y + PITCH.h * 0.5;
}

// The centre spot.
export function pitchCentre() {
  return { x: PITCH.x + PITCH.w * 0.5, y: pitchMidY() };
}

// The goal a team attacks.
export function goalCenter(team) {
  const y = pitchMidY();
  if (team.attackDir > 0) return { x: PITCH.x + PITCH.w, y };
  return { x: PITCH.x, y };
}

// The goal a team defends.
export function ownGoalCenter(team) {
  const y = pitchMidY();
  if (team.attackDir > 0) return { x: PITCH.x, y };
  return { x: PITCH.x + PITCH.w, y };
}

// Keep a number inside a range.
export function clampNum(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

// Straight-line distance between two points.
export function distBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
