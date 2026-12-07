// Kampung Derby — team AI: formation holding, pressing, dribbling and shooting.
// The human controls one home player; every other player is driven here.
// Decisions are cheap steering rules, re-evaluated every frame.

import { FORMATION, GOAL_HALF, PITCH, PLAYER_R, goalCenter, ownGoalCenter } from './config.js';

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

// Where a player should stand in formation, shifted toward the ball a little
// so the team stays compact instead of frozen on its spots.
export function formationSpot(player, ball, team) {
  const f = FORMATION[player.index];
  const home = team.attackDir > 0;
  // Formation x is measured from the team's own goal line.
  const fx = home ? f.x : 1 - f.x;
  const baseX = PITCH.x + fx * PITCH.w;
  const baseY = PITCH.y + f.y * PITCH.h;
  // Pull the spot a third of the way toward the ball.
  const pull = player.role === 'GK' ? 0.12 : 0.33;
  return {
    x: baseX + (ball.x - baseX) * pull,
    y: baseY + (ball.y - baseY) * pull,
  };
}

// Steer toward (tx, ty): a unit-ish input vector, scaled down near the target
// so the player settles instead of orbiting it.
function steer(player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { dx: 0, dy: 0 };
  const s = Math.min(1, d / 60) * speedScale;
  return { dx: (dx / d) * s, dy: (dy / d) * s };
}

// Drive one AI-controlled player for a frame. Returns the input vector
// (dx, dy) the physics step should apply. `decide` callbacks (shoot/pass)
// are invoked by the caller when the AI carrier is in range.
export function aiMove(player, ball, mates, foes, team, dt, decide) {
  const isCarrier = ball.owner === player;
  const myGoal = ownGoalCenter(team);
  const theirGoal = goalCenter(team);

  if (player.role === 'GK') return keeperMove(player, ball, myGoal, dt);

  if (isCarrier) {
    // Dribble at the goal; shoot when close, pass when crowded.
    const gx = theirGoal.x;
    const gy = theirGoal.y;
    const distGoal = Math.hypot(gx - player.x, gy - player.y);
    const nearestFoe = nearestOf(player, foes);
    const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) : 999;
    if (decide) {
      if (distGoal < 300 && Math.abs(player.y - (PITCH.y + PITCH.h / 2)) < 210) {
        decide.shoot(player, gx, gy);
        return { dx: 0, dy: 0 };
      }
      if (foeDist < 55 && Math.random() < dt * 2.2) {
        decide.pass(player);
        return { dx: 0, dy: 0 };
      }
    }
    // Dribble toward the goal, weaving away from the nearest defender.
    let tx = gx;
    let ty = gy + (player.y < PITCH.y + PITCH.h / 2 ? -40 : 40);
    if (nearestFoe && foeDist < 90) {
      const away = player.y < nearestFoe.y ? -1 : 1;
      ty = player.y + away * 90;
      tx = player.x + team.attackDir * 120;
    }
    return steer(player, tx, ty, dt, 0.92);
  }

  // Off the ball: the closest outfield player presses the ball carrier.
  const carrier = ball.owner;
  const iPress = carrier && carrier.team !== team.key
    ? closestOutfield(mates, ball) === player
    : false;
  if (iPress && carrier) {
    // Chase a point just past the ball so the presser meets the carrier.
    return steer(player, carrier.x + carrier.vx * 0.12, carrier.y + carrier.vy * 0.12, dt, 1);
  }
  if (!carrier) {
    // Loose ball: the closest player of the team goes to fetch it.
    if (closestOutfield(mates, ball) === player) {
      return steer(player, ball.x, ball.y, dt, 1);
    }
  }
  // Everyone else: hold formation, drifting goal-side when defending.
  const spot = formationSpot(player, ball, team);
  return steer(player, spot.x, spot.y, dt, 0.85);
}

// Is a loose ball actually travelling toward this goal line? A sideways pass
// across the box is fast but harmless — the keeper must not charge out at it.
function ballFlyingAtGoal(ball, goalX) {
  if (ball.owner != null) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 240) return false;
  const towardLeft = goalX < PITCH.x + PITCH.w / 2;
  return towardLeft ? ball.vx < -200 : ball.vx > 200;
}

function keeperMove(player, ball, myGoal, dt) {
  const cy = PITCH.y + PITCH.h / 2;
  const goalX = myGoal.x;
  const leftGoal = goalX < PITCH.x + PITCH.w / 2;
  // The line position: a step off the goal line, tracking the ball's height.
  const lineX = goalX + (leftGoal ? 16 : -16);
  const lineY = clamp(cy + (ball.y - cy) * 0.45, cy - GOAL_HALF + PLAYER_R, cy + GOAL_HALF - PLAYER_R);

  // A shot is flying in: cut its path at the goal line — stand where the
  // ball will cross this keeper's line, not where it is right now.
  const inRange = Math.abs(ball.x - goalX) < 330 && ball.owner?.team !== player.team;
  if (inRange && ballFlyingAtGoal(ball, goalX)) {
    const tHit = (lineX - ball.x) / ball.vx; // seconds until the ball reaches the line
    if (tHit > 0 && tHit < 1.2) {
      const py = clamp(ball.y + ball.vy * tHit, cy - GOAL_HALF + PLAYER_R, cy + GOAL_HALF - PLAYER_R);
      return steer(player, lineX, py, dt, 1.15);
    }
    return steer(player, ball.x, ball.y, dt, 1.15);
  }

  // An opposing carrier is closing in: step off the line to cut the angle,
  // further out the closer they get, tracking the ball-to-goal line.
  const foeCarrier = ball.owner && ball.owner.team !== player.team;
  if (foeCarrier) {
    const dist = Math.hypot(ball.x - goalX, ball.y - cy);
    if (dist < 300) {
      const t = (300 - dist) / 300; // 0 far away, 1 right on top of the keeper
      const out = leftGoal ? 1 : -1; // out of the keeper's own goal
      const ax = lineX + out * 64 * t;
      const ay = clamp(cy + (ball.y - cy) * (0.45 + 0.35 * t), cy - GOAL_HALF + PLAYER_R, cy + GOAL_HALF - PLAYER_R);
      return steer(player, ax, ay, dt, 1);
    }
  }

  return steer(player, lineX, lineY, dt, 0.9);
}

function nearestOf(player, others) {
  let best = null;
  let bestD = Infinity;
  for (const o of others) {
    const d = Math.hypot(o.x - player.x, o.y - player.y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

function closestOutfield(mates, ball) {
  let best = null;
  let bestD = Infinity;
  for (const m of mates) {
    if (m.role === 'GK') continue;
    const d = Math.hypot(m.x - ball.x, m.y - ball.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  return best;
}

// Pick the teammate best placed to receive a pass from the carrier: the one
// furthest upfield with a clear-ish lane, preferring forward progress.
export function bestPassTarget(carrier, mates, team) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === carrier || m.role === 'GK') continue;
    const forward = (m.x - carrier.x) * team.attackDir;
    const dist = Math.hypot(m.x - carrier.x, m.y - carrier.y);
    if (dist < 30) continue;
    const score = forward * 1.4 - dist * 0.4 + (m.role === 'FW' ? 25 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}
