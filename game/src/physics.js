// Kampung Derby — the world step: players run, the ball rolls and slows,
// bounces off the walls and the posts, gets trapped or deflects off a
// player, and a goal is spotted the moment the ball crosses a line
// inside the mouth.

import {
  BALL_FRICTION,
  BALL_R,
  GOAL_HALF,
  KICK_GRACE,
  PITCH,
  PLAYER_R,
  PLAYER_SPEED,
  clampNum,
  distBetween,
  pitchMidY,
} from './config.js';
import { sfx } from './audio.js';

// Strike the ball along (dx, dy) at `speed` pixels per second. The kicker
// may be null (a test kick, say); the grace window only applies when a
// player kicked it, so their own team cannot deflect it straight away.
export function kickBall(ball, dx, dy, speed, kicker = null) {
  const len = Math.sqrt(dx * dx + dy * dy);
  const nx = len > 0.001 ? dx / len : 1;
  const ny = len > 0.001 ? dy / len : 0;
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
  ball.vx = nx * speed;
  ball.vy = ny * speed;
  ball.lastTouch = kicker;
  if (kicker) {
    ball.grace = KICK_GRACE;
    ball.graceTeam = kicker.team;
  } else {
    ball.grace = 0;
    ball.graceTeam = null;
  }
}

// One world step: players move, bodies separate, the ball moves. Returns
// the key of the team that scored ('home' or 'away'), or null.
export function stepPhysics(state, dt) {
  movePlayers(state, dt);
  separatePlayers(state.players);
  return moveBall(state, dt);
}

// Run every player along the input vector the match or the AI set for them
// (p.ix, p.iy), keep them inside the pitch, and turn their facing with them.
function movePlayers(state, dt) {
  for (const p of state.players) {
    const ix = p.ix || 0;
    const iy = p.iy || 0;
    p.vx = ix * PLAYER_SPEED;
    p.vy = iy * PLAYER_SPEED;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const mag = Math.sqrt(ix * ix + iy * iy);
    if (mag > 0.05) {
      p.faceX = ix / mag;
      p.faceY = iy / mag;
    }
    p.x = clampNum(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
    p.y = clampNum(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  }
}

// Push overlapping players apart so they cannot stand inside each other.
function separatePlayers(players) {
  const minGap = PLAYER_R * 2 - 1;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.01 || d >= minGap) continue;
      const push = (minGap - d) / 2;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}

// Move the ball and answer whether it scored. A held ball rides its carrier.
function moveBall(state, dt) {
  const ball = state.ball;
  if (ball.grace > 0) ball.grace -= dt;
  const carrier = ball.owner;
  if (carrier) {
    ball.x = carrier.x + carrier.faceX * 20;
    ball.y = carrier.y + carrier.faceY * 20;
    ball.vx = 0;
    ball.vy = 0;
    return null;
  }
  const drag = Math.pow(BALL_FRICTION, dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const midY = pitchMidY();
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.w;
  const inMouth = Math.abs(ball.y - midY) < GOAL_HALF - 2;
  // A goal: the ball's centre past the line, inside the mouth.
  if (ball.x > rightLine && inMouth) return 'home';
  if (ball.x < leftLine && inMouth) return 'away';
  // The walls behind the goals: only where there is no mouth to enter.
  if (!inMouth) {
    if (ball.x + BALL_R > rightLine) {
      ball.x = rightLine - BALL_R;
      if (ball.vx > 0) {
        ball.vx = -ball.vx * 0.55;
        postOrWall(ball, midY);
      }
    } else if (ball.x - BALL_R < leftLine) {
      ball.x = leftLine + BALL_R;
      if (ball.vx < 0) {
        ball.vx = -ball.vx * 0.55;
        postOrWall(ball, midY);
      }
    }
  }
  // The touchlines.
  if (ball.y + BALL_R > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    if (ball.vy > 0) ball.vy = -ball.vy * 0.55;
  } else if (ball.y - BALL_R < PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    if (ball.vy < 0) ball.vy = -ball.vy * 0.55;
  }
  touchPlayers(state);
  return null;
}

// A ball hitting the wall near a post pings and kicks sideways off it.
function postOrWall(ball, midY) {
  const nearPost = Math.abs(ball.y - midY) < GOAL_HALF + 14;
  if (!nearPost) return;
  sfx.post();
  ball.vy += ball.y > midY ? 130 : -130;
}

// A loose ball meeting a player is trapped when it is slow (or a soft pass
// to a teammate), and bounces off them when it arrives hard.
function touchPlayers(state) {
  const ball = state.ball;
  if (ball.owner) return;
  for (const p of state.players) {
    const d = distBetween(ball.x, ball.y, p.x, p.y);
    const reach = PLAYER_R + BALL_R;
    if (d >= reach) continue;
    if (ball.grace > 0 && ball.graceTeam === p.team) continue;
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    const kickerMate = ball.lastTouch != null && ball.lastTouch.team === p.team;
    if (speed < 300 || (kickerMate && speed < 620)) {
      ball.owner = p;
      p.hasBall = true;
      ball.vx = 0;
      ball.vy = 0;
      ball.grace = 0;
      continue;
    }
    const nx = d > 0.01 ? (ball.x - p.x) / d : 1;
    const ny = d > 0.01 ? (ball.y - p.y) / d : 0;
    ball.x = p.x + nx * reach;
    ball.y = p.y + ny * reach;
    const along = ball.vx * nx + ball.vy * ny;
    if (along < 0) {
      ball.vx -= 2 * along * nx;
      ball.vy -= 2 * along * ny;
      ball.vx *= 0.6;
      ball.vy *= 0.6;
      if (speed > 320) sfx.kick(0.25);
    }
  }
}
