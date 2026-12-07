// Kampung Derby — deterministic screenshot states for ?shot=<name>.
// Each state is built from the real match objects (players, ball, score,
// clock) so a screenshot is a genuine render of the game's own code, never
// a mock. Only the opening state differs from a live match; the game
// itself is untouched.

import { GOAL_HALF, PITCH } from './config.js';
import { newMatch, startKickoff } from './game.js';

// Centre of the pitch, used as the anchor for every placement below.
function centre() {
  return { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
}

// A fresh match already kicked off and playing, with the countdown cleared
// so the render shows open play rather than the kickoff pause.
function fresh(kickoffTeam = 'home') {
  const state = newMatch();
  startKickoff(state, kickoffTeam);
  state.phase = 'play';
  state.countdown = 0;
  return state;
}

// Move one player to an exact spot and stop them there.
function put(state, team, index, x, y) {
  const p = state.players.find((q) => q.team === team && q.index === index);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  return p;
}

// Set the scoreboard and the clock together.
function setScore(state, home, away, clock) {
  state.score = { home, away };
  state.clock = clock;
}

// Kickoff: both teams in formation, ball on the centre spot, 0-0, 2:00.
export function shotCover() {
  return fresh('home');
}

// Open play: Merah pressing high, ball with the home forward near the box,
// 1-0 to Merah, 1:23 left on the clock.
export function shotPlay() {
  const state = fresh('home');
  setScore(state, 1, 0, 83);
  const { x: cx, y: cy } = centre();
  put(state, 'home', 4, cx - 260, cy - 60);
  put(state, 'home', 3, cx - 330, cy + 70);
  put(state, 'home', 1, cx - 520, cy - 110);
  put(state, 'home', 2, cx - 540, cy + 120);
  put(state, 'home', 0, PITCH.x + 52, cy);
  put(state, 'away', 1, cx - 210, cy - 10);
  put(state, 'away', 2, cx - 300, cy + 110);
  put(state, 'away', 3, cx - 430, cy - 40);
  put(state, 'away', 4, cx - 620, cy + 30);
  put(state, 'away', 0, cx - 48, cy + 30);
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
  const state = fresh('home');
  state.phase = 'goal';
  state.goalTimer = 2.4;
  setScore(state, 2, 1, 41);
  const { x: cx, y: cy } = centre();
  state.ball.owner = null;
  state.ball.x = cx + 4;
  state.ball.y = cy - 40;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.goalText = 'Fajar (MERAH) scores!  2 — 1';
  put(state, 'home', 4, cx - 120, cy - 60);
  put(state, 'home', 3, cx - 200, cy + 80);
  put(state, 'home', 1, cx - 420, cy - 100);
  put(state, 'away', 0, cx - 40, cy + 46);
  put(state, 'away', 1, cx - 260, cy + 20);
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
  const { x: cx, y: cy } = centre();
  put(state, 'home', 4, cx - 300, cy - 80);
  put(state, 'home', 3, cx - 380, cy + 60);
  put(state, 'away', 0, cx - 52, cy);
  put(state, 'away', 4, cx - 520, cy - 40);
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
