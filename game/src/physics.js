// Kampung Derby — physics: ball and player movement, collisions, goal checks.
// Pure functions over plain state objects; no DOM here, so Node can test it.

import {
  BALL_FRICTION,
  BALL_MAX_SPEED,
  BALL_R,
  DRIBBLE_OFFSET,
  GOAL_DEPTH,
  GOAL_HALF,
  PITCH,
  PLAYER_ACCEL,
  PLAYER_R,
  PLAYER_SPEED,
} from './config.js';

export function makePlayer(team, index, x, y, name, role) {
  return {
    team, index, name, role,
    x, y, vx: 0, vy: 0,
    faceX: team.attackDir, faceY: 0, // direction the player last ran / looks
    hasBall: false,
    kickCooldown: 0,
  };
}

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null,
    grace: 0, // seconds after a kick during which the kicker's own team cannot touch it
    spin: 0,
  };
}

export function clampSpeed(body, max) {
  const s = Math.hypot(body.vx, body.vy);
  if (s > max) {
    body.vx = (body.vx / s) * max;
    body.vy = (body.vy / s) * max;
  }
}

// Move a player toward an input direction (dx, dy in -1..1) for dt seconds.
export function stepPlayer(p, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    p.vx += (dx / len) * PLAYER_ACCEL * dt;
    p.vy += (dy / len) * PLAYER_ACCEL * dt;
    p.faceX = dx / len;
    p.faceY = dy / len;
  } else {
    // No input: strong decel so players stop crisply.
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
  }
  clampSpeed(p, PLAYER_SPEED);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  keepPlayerInField(p);
}

function keepPlayerInField(p) {
  // Players stay inside the pitch plus a small margin behind their own goal
  // line so the keeper can stand in the mouth; nobody runs through the net.
  const m = PLAYER_R;
  const top = PITCH.y + m;
  const bottom = PITCH.y + PITCH.h - m;
  const left = PITCH.x - GOAL_DEPTH - 4;
  const right = PITCH.x + PITCH.w + GOAL_DEPTH + 4;
  p.x = Math.min(Math.max(p.x, left), right);
  p.y = Math.min(Math.max(p.y, top), bottom);
  // Keep outfield players out of the net box unless they are the keeper.
  if (p.role !== 'GK') {
    const cy = PITCH.y + PITCH.h / 2;
    if (p.x < PITCH.x - 2 && Math.abs(p.y - cy) < GOAL_HALF) p.x = PITCH.x - 2;
    if (p.x > PITCH.x + PITCH.w + 2 && Math.abs(p.y - cy) < GOAL_HALF) p.x = PITCH.x + PITCH.w + 2;
  }
}

// Push two overlapping players apart so they cannot stand inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Step the ball for dt seconds. Returns 'home' | 'away' | 'post' | null:
// which goal was scored (the team that attacked that goal), a post hit, or
// nothing notable. Goal lines are the pitch edges; the mouth is GOAL_HALF
// tall around the centre; anything outside the mouth bounces off the wall.
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its carrier.
    const o = ball.owner;
    ball.x = o.x + o.faceX * DRIBBLE_OFFSET;
    ball.y = o.y + o.faceY * DRIBBLE_OFFSET;
    ball.vx = o.vx;
    ball.vy = o.vy;
    return null;
  }
  ball.vx *= Math.pow(BALL_FRICTION, dt);
  ball.vy *= Math.pow(BALL_FRICTION, dt);
  if (ball.grace > 0) ball.grace -= dt;
  clampSpeed(ball, BALL_MAX_SPEED);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const cy = PITCH.y + PITCH.h / 2;
  const top = PITCH.y + BALL_R;
  const bottom = PITCH.y + PITCH.h - BALL_R;
  const left = PITCH.x + BALL_R;
  const right = PITCH.x + PITCH.w - BALL_R;

  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.7; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.7; }

  // Goal mouths: the left goal is attacked by AWAY, the right by HOME.
  let event = null;
  if (ball.x < left) {
    if (Math.abs(ball.y - cy) < GOAL_HALF - BALL_R * 0.4) {
      if (ball.x < PITCH.x - GOAL_DEPTH) {
        ball.x = PITCH.x - GOAL_DEPTH;
        return 'away'; // into the left goal: a goal for AWAY.
      }
    } else if (ball.x < PITCH.x - BALL_R) {
      ball.x = PITCH.x - BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.65;
      event = postNear(ball, cy);
    } else {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.65;
    }
  }
  if (ball.x > right) {
    if (Math.abs(ball.y - cy) < GOAL_HALF - BALL_R * 0.4) {
      if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
        ball.x = PITCH.x + PITCH.w + GOAL_DEPTH;
        return 'home'; // right goal is attacked by HOME.
      }
    } else if (ball.x > PITCH.x + PITCH.w + BALL_R) {
      ball.x = PITCH.x + PITCH.w + BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.65;
      event = postNear(ball, cy);
    } else {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.65;
    }
  }
  return event;
}

function postNear(ball, cy) {
  // A bounce close to a post rings it; a bounce far from the mouth is a wall.
  return Math.abs(ball.y - cy) < GOAL_HALF + 26 ? 'post' : null;
}

// When the ball is loose, the first player close enough to touch it takes it.
// A player who just kicked it cannot instantly re-take it, and the kicker's
// own team cannot touch it during the post-kick grace window, so a shot
// leaves cleanly instead of deflecting off a teammate standing behind it.
export function tryTakeBall(ball, players) {
  if (ball.owner) return null;
  for (const p of players) {
    if (p.kickCooldown > 0) continue;
    if (ball.grace > 0 && ball.lastTouch && p.team === ball.lastTouch.team) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < PLAYER_R + BALL_R + 6) {
      ball.owner = p;
      p.hasBall = true;
      ball.lastTouch = p;
      ball.vx = 0;
      ball.vy = 0;
      return p;
    }
  }
  return null;
}

// A loose ball rolling into a player is trapped; a fast ball is deflected.
export function collideBallWithPlayers(ball, players) {
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of players) {
    if (ball.grace > 0 && ball.lastTouch && p.team === ball.lastTouch.team) continue;
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER_R + BALL_R;
    if (d < min && d > 0.001) {
      if (speed < 320) {
        ball.owner = p;
        p.hasBall = true;
        ball.lastTouch = p;
        ball.vx = 0;
        ball.vy = 0;
      } else {
        // Deflect: push the ball out and damp it, as a block or a save.
        const nx = dx / d;
        const ny = dy / d;
        ball.x = p.x + nx * (min + 1);
        ball.y = p.y + ny * (min + 1);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx -= 1.6 * dot * nx;
        ball.vy -= 1.6 * dot * ny;
        ball.vx *= 0.55;
        ball.vy *= 0.55;
      }
      return;
    }
  }
}

export function releaseBall(ball) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
}

// Kick the ball from its owner in direction (dx, dy) with the given power.
export function kickBall(ball, dx, dy, power) {
  const len = Math.hypot(dx, dy) || 1;
  const owner = ball.owner;
  releaseBall(ball);
  ball.vx = (dx / len) * power;
  ball.vy = (dy / len) * power;
  ball.lastTouch = owner;
  ball.grace = 0.25; // let the shot clear the kicker's own team
  if (owner) owner.kickCooldown = 0.35;
  return owner;
}
