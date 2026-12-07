// Kampung Derby — deterministic screenshot states for ?shot=<name>.
// Each state is built by placing the real match objects (players, ball,
// score, clock) so a screenshot is a genuine render of the game's own code,
// never a mock. The game itself is unchanged; only the opening state differs.

import { GOAL_HALF, PITCH } from './config.js';
import { newMatch, startKickoff } from './game.js';

function place(state, team, index, x, y) {
  const p = state.players.find((q) => q.team === team && q.index === index);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  return p;
}

function midfield(state, scoreHome, scoreAway, clock) {
  state.score = { home: scoreHome, away: scoreAway };
  state.clock = clock;
}

// Kickoff: both teams in formation, ball on the centre spot, 0-0, 2:00.
export function shotCover() {
  const state = newMatch();
  startKickoff(state, 'home');
  state.phase = 'play';
  state.countdown = 0;
  return state;
}

// Open play: Merah pressing high, ball with the home forward near the box,
// 1-0 to Merah, 1:23 left of the first half's clock.
export function shotPlay() {
  const state = newMatch();
  startKickoff(state, 'home');
  state.phase = 'play';
  midfield(state, 1, 0, 83);
  const cx = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  place(state, 'home', 4, cx - 260, cy - 60);
  place(state, 'home', 3, cx - 330, cy + 70);
  place(state, 'home', 1, cx - 520, cy - 110);
  place(state, 'home', 2, cx - 540, cy + 120);
  place(state, 'home', 0, PITCH.x + 52, cy);
  place(state, 'away', 1, cx - 210, cy - 10);
  place(state, 'away', 2, cx - 300, cy + 110);
  place(state, 'away', 3, cx - 430, cy - 40);
  place(state, 'away', 4, cx - 620, cy + 30);
  place(state, 'away', 0, cx - 48, cy + 30);
  const carrier = state.players.find((q) => q.team === 'home' && q.index === 4);
  state.ball.owner = carrier;
  carrier.hasBall = true;
  carrier.faceX = 1;
  carrier.faceY = -0.2;
  state.ball.x = carrier.x + 20;
  state.ball.y = carrier.y - 4;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.active = carrier;
  state.aim = { x: cx - 30, y: cy - 40 };
  return state;
}

// Just scored: the ball is in the right-hand net, the GOOOL! banner is up,
// Merah lead 2-1, 41 seconds left.
export function shotGoal() {
  const state = newMatch();
  startKickoff(state, 'home');
  state.phase = 'goal';
  state.goalTimer = 2.4;
  midfield(state, 2, 1, 41);
  const cx = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  state.ball.owner = null;
  state.ball.x = cx + 4;
  state.ball.y = cy - 40;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.goalText = 'Fajar (MERAH) scores!  2 — 1';
  place(state, 'home', 4, cx - 120, cy - 60);
  place(state, 'home', 3, cx - 200, cy + 80);
  place(state, 'home', 1, cx - 420, cy - 100);
  place(state, 'away', 0, cx - 40, cy + 46);
  place(state, 'away', 1, cx - 260, cy + 20);
  state.active = state.players.find((q) => q.team === 'home' && q.index === 4);
  return state;
}

// Full time: the final whistle has gone, Merah win 3-2, scorers listed.
export function shotEnd() {
  const state = newMatch();
  state.phase = 'fulltime';
  state.clock = 0;
  state.score = { home: 3, away: 2 };
  state.stats = {
    shots: { home: 11, away: 8 },
    scorers: ['Rian (MERAH) 0:34', 'Joko (BIRU) 0:58', 'Fajar (MERAH) 1:12', 'Tono (BIRU) 1:31', 'Dedi (MERAH) 1:52'],
  };
  const cx = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  place(state, 'home', 4, cx - 300, cy - 80);
  place(state, 'home', 3, cx - 380, cy + 60);
  place(state, 'away', 0, cx - 52, cy);
  place(state, 'away', 4, cx - 520, cy - 40);
  state.ball.x = PITCH.x + PITCH.w / 2 + 60;
  state.ball.y = cy + 90;
  state.ball.owner = null;
  state.active = state.players.find((q) => q.team === 'home' && q.index === 4);
  return state;
}

export const SHOTS = { cover: shotCover, play: shotPlay, goal: shotGoal, end: shotEnd };

export function shotState(name) {
  const fn = SHOTS[name];
  return fn ? fn() : null;
}
