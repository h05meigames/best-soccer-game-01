// Kampung Derby — match state machine: title, kickoff, play, goal, full time.
// Owns the score, the clock, player switching, shooting and passing, and the
// goal / full-time flow. Rendering lives in render.js, physics in physics.js.

import {
  AWAY,
  BALL_R,
  FORMATION,
  GOAL_HALF,
  HOME,
  MATCH_SECONDS,
  PASS_POWER,
  PITCH,
  PLAYER_NAMES,
  SHOOT_POWER,
  goalCenter,
} from './config.js';
import {
  bestPassTarget,
  aiMove,
  formationSpot,
} from './ai.js';
import {
  collideBallWithPlayers,
  kickBall,
  makeBall,
  makePlayer,
  releaseBall,
  separatePlayers,
  stepBall,
  stepPlayer,
  tryTakeBall,
} from './physics.js';
import { sfx, toggleMute } from './audio.js';

export function newMatch() {
  const players = [];
  for (const [team, names] of [[HOME, PLAYER_NAMES.home], [AWAY, PLAYER_NAMES.away]]) {
    FORMATION.forEach((f, i) => {
      const fx = team.attackDir > 0 ? f.x : 1 - f.x;
      players.push(makePlayer(
        team.key,
        i,
        PITCH.x + fx * PITCH.w,
        PITCH.y + f.y * PITCH.h,
        names[i],
        f.role,
      ));
    });
  }
  // Team colours are attached to each player for the renderer.
  for (const p of players) {
    const t = p.team === 'home' ? HOME : AWAY;
    p.teamColor = t.color;
    p.teamDark = t.dark;
  }
  return {
    phase: 'title', // title | kickoff | play | goal | fulltime
    time: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: makeBall(),
    active: null, // the home player the human controls
    aim: null, // mouse position on the canvas, in logical pixels
    charge: 0, // 0..1 shot charge while SPACE is held
    charging: false,
    countdown: 0,
    goalTimer: 0,
    goalText: '',
    muted: false,
    stats: { shots: { home: 0, away: 0 }, scorers: [] },
    home: HOME,
    away: AWAY,
  };
}

function resetPositions(state, kickoffTeam) {
  // Everyone back to formation; the kickoff team's forwards take the centre.
  for (const p of state.players) {
    const team = p.team === 'home' ? HOME : AWAY;
    const f = FORMATION[p.index];
    const fx = team.attackDir > 0 ? f.x : 1 - f.x;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + f.y * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.kickCooldown = 0;
    p.faceX = team.attackDir;
    p.faceY = 0;
  }
  const ball = state.ball;
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = null;
  // The kickoff team's nearest forward starts with the ball at the centre.
  const taker = state.players
    .filter((p) => p.team === kickoffTeam && p.role === 'FW')
    .sort((a, b) => Math.abs(a.y - (PITCH.y + PITCH.h / 2)) - Math.abs(b.y - (PITCH.y + PITCH.h / 2)))[0];
  taker.x = ball.x - 14;
  taker.y = ball.y;
  ball.owner = taker;
  taker.hasBall = true;
  ball.lastTouch = taker;
}

export function startKickoff(state, kickoffTeam = 'home') {
  resetPositions(state, kickoffTeam);
  state.phase = 'kickoff';
  state.countdown = 1.2;
  state.charge = 0;
  state.charging = false;
  pickActive(state);
}

export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.clock = MATCH_SECONDS;
  state.stats = { shots: { home: 0, away: 0 }, scorers: [] };
  startKickoff(state, 'home');
  sfx.whistle();
}

function pickActive(state) {
  // The human controls the home outfield player nearest the ball.
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  state.active = best;
}

function homeHasBall(state) {
  return state.ball.owner?.team === 'home';
}

function shootAt(state, tx, ty, power) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier) return;
  state.stats.shots[carrier.team === 'home' ? 'home' : 'away'] += 1;
  kickBall(ball, tx - carrier.x, ty - carrier.y, power);
  sfx.kick(Math.min(1, power / SHOOT_POWER));
}

function humanShoot(state, powerScale) {
  const carrier = state.ball.owner;
  if (!carrier || carrier !== state.active) return;
  const goal = goalCenter(HOME);
  // Aim at the goal mouth, biased toward the mouse height when the player
  // has moved the cursor — a far-post finish instead of straight at the keeper.
  let gy = goal.y;
  if (state.aim) gy = goal.y + (state.aim.y - goal.y) * 0.35;
  gy = Math.min(Math.max(gy, goal.y - GOAL_HALF + 18), goal.y + GOAL_HALF - 18);
  shootAt(state, goal.x, gy, SHOOT_POWER * (0.55 + 0.45 * powerScale));
}

function humanPass(state) {
  const carrier = state.ball.owner;
  if (!carrier || carrier !== state.active) return;
  const mates = state.players.filter((p) => p.team === 'home' && p !== carrier);
  const target = bestPassTarget(carrier, mates, HOME);
  if (!target) return;
  kickBall(state.ball, target.x - carrier.x, target.y - carrier.y, PASS_POWER);
  sfx.pass();
}

function aiDecide(state, player) {
  return {
    shoot(shooter, gx, gy) {
      // The AI shoots at the goal it attacks, with a little error so the
      // keeper sometimes saves it.
      const err = (Math.random() - 0.5) * 70;
      const goal = goalCenter(player.team === 'home' ? HOME : AWAY);
      shootAt(state, goal.x, goal.y + err, SHOOT_POWER * (0.8 + Math.random() * 0.25));
    },
    pass(passer) {
      const mates = state.players.filter((p) => p.team === passer.team && p !== passer);
      const target = bestPassTarget(passer, mates, passer.team === 'home' ? HOME : AWAY);
      if (!target) return;
      kickBall(state.ball, target.x - passer.x, target.y - passer.y, PASS_POWER);
      sfx.pass();
    },
  };
}

function onGoal(state, scoringTeam) {
  const scorer = state.ball.lastTouch;
  if (scoringTeam === 'home') state.score.home += 1;
  else state.score.away += 1;
  const elapsed = Math.floor(MATCH_SECONDS - state.clock);
  const stamp = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const scorerName = scorer ? `${scorer.name} (${scoringTeam === 'home' ? 'MERAH' : 'BIRU'})` : 'an own goal';
  state.stats.scorers.push(`${scorerName} ${stamp}`);
  state.goalText = `${scorerName} scores!  ${state.score.home} — ${state.score.away}`;
  // The team that conceded kicks off.
  state.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  state.phase = 'goal';
  state.goalTimer = 2.4;
  releaseBall(state.ball);
  // Park the ball just inside the net so the render shows it there.
  const cy = PITCH.y + PITCH.h / 2;
  state.ball.x = scoringTeam === 'home'
    ? PITCH.x + PITCH.w + 12
    : PITCH.x - 12;
  state.ball.y = cy + (scorer ? (scorer.y - cy) * 0.2 : 0);
  state.ball.vx = 0;
  state.ball.vy = 0;
  sfx.goalCheer();
  sfx.whistle();
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.charge = 0;
  state.charging = false;
  sfx.whistle(true);
}

// The per-frame update. `input` is { up, down, left, right, shootHeld,
// shootReleased, passPressed, mouseX, mouseY, mouseClicked } in logical
// canvas pixels for the mouse fields. Returns nothing; mutates state.
export function update(state, input, dt) {
  state.time += dt;
  dt = Math.min(dt, 1 / 20); // clamp tab-switch hitches

  if (state.phase === 'title') {
    // Idle drift: players shuffle on the spot behind the title card.
    for (const p of state.players) {
      const spot = formationSpot(p, state.ball, p.team === 'home' ? HOME : AWAY);
      const dx = spot.x - p.x;
      const dy = spot.y - p.y;
      p.x += dx * dt * 0.4;
      p.y += dy * dt * 0.4;
    }
    return;
  }

  if (state.phase === 'kickoff') {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = 'play';
      sfx.whistle();
    }
    return;
  }

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      startKickoff(state, state.kickoffTeam ?? 'away');
    }
    return;
  }

  if (state.phase === 'fulltime') return;

  // ---- play ----
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch(state);
    return;
  }

  // Mouse aim follows the cursor; a click shoots at it.
  if (input.mouseX != null && input.mouseY != null) {
    state.aim = { x: input.mouseX, y: input.mouseY };
  }
  if (input.mouseClicked && state.ball.owner === state.active) {
    shootAt(state, input.mouseX, input.mouseY, SHOOT_POWER * 0.85);
  }

  // Shot charging: hold SPACE to wind up, release to shoot at the goal.
  if (input.shootHeld && state.ball.owner === state.active) {
    state.charging = true;
    state.charge = Math.min(1, state.charge + dt * 1.4);
  } else if (state.charging) {
    state.charging = false;
    humanShoot(state, state.charge);
    state.charge = 0;
  } else {
    state.charge = 0;
  }
  if (input.passPressed) humanPass(state);

  // Human movement.
  if (state.active) {
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    stepPlayer(state.active, dx, dy, dt);
  }

  // AI for everyone else (and the away carrier).
  for (const p of state.players) {
    if (p === state.active) continue;
    const team = p.team === 'home' ? HOME : AWAY;
    const mates = state.players.filter((q) => q.team === p.team);
    const foes = state.players.filter((q) => q.team !== p.team);
    const mv = aiMove(p, state.ball, mates, foes, team, dt, aiDecide(state, p));
    stepPlayer(p, mv.dx, mv.dy, dt);
  }

  separatePlayers(state.players);
  collideBallWithPlayers(state.ball, state.players);
  const event = stepBall(state.ball, dt);
  if (event === 'home' || event === 'away') {
    onGoal(state, event);
  } else if (event === 'post') {
    sfx.post();
  }
  if (!state.ball.owner) tryTakeBall(state.ball, state.players);

  // Re-pick the controlled player when possession changes or the ball runs
  // far from the current one.
  if (state.active) {
    const d = Math.hypot(state.active.x - state.ball.x, state.active.y - state.ball.y);
    const carrierChanged = homeHasBall(state) && state.ball.owner !== state.active && state.ball.owner?.team === 'home';
    if (d > 320 || carrierChanged) pickActive(state);
  }
}

export function handleKey(state, key, down) {
  if (key === 'm' && down) {
    state.muted = toggleMute();
    return null;
  }
  if (state.phase === 'title' && (key === 'Enter' || key === ' ')) {
    startMatch(state);
    return 'start';
  }
  if (state.phase === 'fulltime' && (key === 'r' || key === 'R')) {
    startMatch(state);
    return 'restart';
  }
  return null;
}
