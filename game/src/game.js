// Kampung Derby — the match: its phases, the clock, goals and kick-offs,
// the human's controls, and the AI driving everyone else through ai.js.
//
// Phases: title -> kickoff -> play -> goal -> kickoff ... -> fulltime.
// The team that concedes kicks off again; the clock only runs in play.

import {
  CHARGE_TIME,
  FORMATION,
  GOAL_PAUSE,
  KICKOFF_COUNTDOWN,
  MATCH_SECONDS,
  NAMES,
  PASS_POWER,
  PITCH,
  ROLES,
  SHOOT_POWER,
  TEAMS,
  goalCenter,
  pitchCentre,
} from './config.js';
import { kickBall, stepPhysics } from './physics.js';
import { aiMove, bestPassTarget } from './ai.js';
import { sfx, toggleMute } from './audio.js';

function setPhase(s, phase) {
  s.phase = phase;
}

// A formation spot for one shirt: fractions measured from its own goal line.
function spotFor(teamKey, index) {
  const f = FORMATION[index];
  const frac = teamKey === 'home' ? f.x : 1 - f.x;
  return { x: PITCH.x + frac * PITCH.w, y: PITCH.y + f.y * PITCH.h };
}

function makePlayer(teamKey, index) {
  const spot = spotFor(teamKey, index);
  return {
    team: teamKey,
    index,
    role: ROLES[index],
    name: NAMES[teamKey][index],
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    ix: 0,
    iy: 0,
    faceX: TEAMS[teamKey].attackDir,
    faceY: 0,
    hasBall: false,
  };
}

// A fresh match on the title screen: both teams lined up, ball on the spot.
export function newMatch() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    for (let i = 0; i < 5; i++) players.push(makePlayer(teamKey, i));
  }
  const s = {
    phase: 'title',
    clock: MATCH_SECONDS,
    elapsed: 0,
    countdown: 0,
    goalTimer: 0,
    score: { home: 0, away: 0 },
    players,
    ball: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      owner: null,
      lastTouch: null,
      grace: 0,
      graceTeam: null,
    },
    active: null,
    aim: null,
    charge: 0,
    charging: false,
    kickoffTeam: 'home',
    stats: { shots: { home: 0, away: 0 }, scorers: [] },
    goalText: '',
  };
  placeKickoff(s, 'home');
  s.active = s.players.find((p) => p.team === 'home' && p.index === 4);
  return s;
}

// Line both teams up and put the ball on the centre spot with the
// kick-off taker beside it. The taker is the team's second forward.
function placeKickoff(s, teamKey) {
  for (const p of s.players) {
    const spot = spotFor(p.team, p.index);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.ix = 0;
    p.iy = 0;
    p.hasBall = false;
    p.faceX = TEAMS[p.team].attackDir;
    p.faceY = 0;
  }
  const centre = pitchCentre();
  const taker = s.players.find((p) => p.team === teamKey && p.index === 4);
  const dir = TEAMS[teamKey].attackDir;
  taker.x = centre.x - dir * 26;
  taker.y = centre.y;
  taker.hasBall = true;
  s.ball.owner = taker;
  s.ball.lastTouch = taker;
  s.ball.x = centre.x;
  s.ball.y = centre.y;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.grace = 0;
  s.ball.graceTeam = null;
  s.kickoffTeam = teamKey;
}

// Start the countdown to play with `teamKey` kicking off.
export function startKickoff(s, teamKey) {
  placeKickoff(s, teamKey);
  s.countdown = KICKOFF_COUNTDOWN;
  s.goalTimer = 0;
  s.goalText = '';
  setPhase(s, 'kickoff');
}

// Start (or restart) a match from scratch: scores, clock and stats reset,
// home kicks off.
export function startMatch(s) {
  s.score.home = 0;
  s.score.away = 0;
  s.clock = MATCH_SECONDS;
  s.elapsed = 0;
  s.charge = 0;
  s.charging = false;
  s.stats = { shots: { home: 0, away: 0 }, scorers: [] };
  startKickoff(s, 'home');
}

// One frame. `input` carries the keys, the mouse position and the edge
// flags (mouseClicked, passPressed) the frame should consume.
export function update(s, input, dt) {
  if (s.phase === 'kickoff') {
    s.countdown -= dt;
    if (s.countdown <= 0) {
      s.countdown = 0;
      setPhase(s, 'play');
    }
    return;
  }
  if (s.phase === 'goal') {
    s.goalTimer -= dt;
    if (s.goalTimer <= 0) startKickoff(s, s.kickoffTeam);
    return;
  }
  if (s.phase !== 'play') {
    input.mouseClicked = false;
    input.passPressed = false;
    return;
  }
  s.clock -= dt;
  s.elapsed += dt;
  if (s.clock <= 0) {
    s.clock = 0;
    setPhase(s, 'fulltime');
    sfx.whistle(true);
    input.mouseClicked = false;
    input.passPressed = false;
    return;
  }
  pickActive(s);
  driveHuman(s, input, dt);
  driveAi(s, dt);
  const scored = stepPhysics(s, dt);
  if (scored) onGoal(s, scored);
  if (input.mouseX != null && input.mouseY != null) {
    s.aim = { x: input.mouseX, y: input.mouseY };
  }
  input.mouseClicked = false;
  input.passPressed = false;
}

// The human plays the home shirt nearest the ball; when a home player has
// the ball, that player is the one. The keeper is never the active player.
function pickActive(s) {
  const ball = s.ball;
  if (ball.owner && ball.owner.team === 'home') {
    s.active = ball.owner;
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of s.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const dx = p.x - ball.x;
    const dy = p.y - ball.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) s.active = best;
}

// Move the active player from the keys; with the ball, charge a power shot
// while Space is held and strike when it is released, shoot at a click,
// pass on Shift.
function driveHuman(s, input, dt) {
  const me = s.active;
  if (!me) return;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.sqrt(mx * mx + my * my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  me.ix = mx;
  me.iy = my;
  if (s.ball.owner !== me) {
    s.charging = false;
    s.charge = 0;
    return;
  }
  if (input.shootHeld) {
    s.charging = true;
    s.charge = Math.min(1, s.charge + dt / CHARGE_TIME);
    return;
  }
  if (s.charging) {
    releaseCharged(s);
    s.charging = false;
    s.charge = 0;
    return;
  }
  if (input.mouseClicked && input.mouseX != null && input.mouseY != null) {
    shootAt(s, me, input.mouseX, input.mouseY);
  }
  if (input.passPressed) passBall(s, me);
}

// Everyone but the active player is driven by the AI: carriers dribble and
// shoot, the rest press, fetch or hold formation, keepers included.
function driveAi(s, dt) {
  for (const p of s.players) {
    if (p === s.active) continue;
    const team = TEAMS[p.team];
    const mates = s.players.filter((q) => q.team === p.team);
    const foes = s.players.filter((q) => q.team !== p.team);
    const decide = {
      shoot: (shooter, gx, gy) => aiShoot(s, shooter, gx, gy),
      pass: (passer) => passBall(s, passer),
    };
    const mv = aiMove(p, s.ball, mates, foes, team, dt, decide);
    p.ix = mv.dx;
    p.iy = mv.dy;
  }
}

// An AI carrier's shot: at the goal with a little error, harder when close.
function aiShoot(s, shooter, gx, gy) {
  const err = (Math.random() * 2 - 1) * 46;
  const speed = SHOOT_POWER * (0.9 + Math.random() * 0.15);
  kickBall(s.ball, gx - s.ball.x, gy + err - s.ball.y, speed, shooter);
  s.stats.shots[shooter.team] += 1;
  sfx.kick(0.9);
}

// A click shoots at the cursor.
function shootAt(s, shooter, tx, ty) {
  kickBall(s.ball, tx - s.ball.x, ty - s.ball.y, SHOOT_POWER * 0.9, shooter);
  s.stats.shots[shooter.team] += 1;
  sfx.kick(0.85);
}

// Let go of a charged shot: at the goal, harder the longer it was held,
// nudged toward the cursor's height when the mouse is over the goal.
function releaseCharged(s) {
  const shooter = s.active;
  if (!shooter || s.ball.owner !== shooter) return;
  const target = goalCenter(TEAMS[shooter.team]);
  let ty = target.y;
  if (s.aim) ty += (s.aim.y - target.y) * 0.3;
  const power = SHOOT_POWER * (0.55 + 0.45 * s.charge);
  kickBall(s.ball, target.x - s.ball.x, ty - s.ball.y, power, shooter);
  s.stats.shots[shooter.team] += 1;
  sfx.kick(0.5 + 0.5 * s.charge);
}

// Pass to the best-placed teammate, leading them a little.
function passBall(s, carrier) {
  const mates = s.players.filter((q) => q.team === carrier.team);
  const target = bestPassTarget(carrier, mates, TEAMS[carrier.team]);
  if (!target) return;
  const tx = target.x + target.vx * 0.25;
  const ty = target.y + target.vy * 0.25;
  kickBall(s.ball, tx - s.ball.x, ty - s.ball.y, PASS_POWER, carrier);
  sfx.pass();
}

// A goal: score it, name the scorer with the minute, celebrate, and hand
// the next kick-off to the team that conceded.
function onGoal(s, scoringTeam) {
  const scorer = s.ball.lastTouch;
  const team = TEAMS[scoringTeam];
  s.score[scoringTeam] += 1;
  const name = scorer ? scorer.name : '—';
  s.goalText = `${name} (${team.label}) scores!  ${s.score.home} — ${s.score.away}`;
  s.stats.scorers.push(`${name} (${team.label}) ${stamp(s.elapsed)}`);
  s.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  setPhase(s, 'goal');
  s.goalTimer = GOAL_PAUSE;
  s.charging = false;
  s.charge = 0;
  sfx.goalCheer();
  sfx.whistle();
}

// Elapsed seconds as m:ss, for the scorers list.
function stamp(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

// Keys that act on a press, not a hold. Returns what happened, or null.
export function handleKey(s, key, pressed) {
  if (!pressed) return null;
  if (key === 'Enter') {
    if (s.phase === 'title') {
      startMatch(s);
      return 'start';
    }
    if (s.phase === 'kickoff') {
      s.countdown = 0;
      setPhase(s, 'play');
      return 'start';
    }
    return null;
  }
  if (key === 'r' || key === 'R') {
    if (s.phase === 'fulltime') {
      startMatch(s);
      return 'restart';
    }
    return null;
  }
  if (key === 'm' || key === 'M') {
    toggleMute();
    return 'mute';
  }
  return null;
}
