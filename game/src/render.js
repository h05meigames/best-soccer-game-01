// Kampung Derby — everything on screen, drawn with canvas primitives:
// the striped pitch, the goals and their nets, the players, the ball, the
// scoreboard and the overlays for the title, kick-off, goals and full time.

import {
  BALL_R,
  GOAL_HALF,
  PITCH,
  PLAYER_R,
  TEAMS,
  VIEW_H,
  VIEW_W,
  pitchMidY,
} from './config.js';
import { isMuted } from './audio.js';

const SURROUND = '#0e2f1c';
const STRIPE_A = '#38a35f';
const STRIPE_B = '#2f9455';
const LINE = 'rgba(255, 255, 255, 0.9)';
const GOLD = '#ffd166';

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw the whole match state onto a context already transformed into the
// 1280-by-800 logical space.
export function render(ctx, s) {
  drawSurround(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, s);
  drawBall(ctx, s);
  drawAim(ctx, s);
  drawHud(ctx, s);
  if (s.phase === 'title') drawTitle(ctx);
  else if (s.phase === 'kickoff') drawKickoff(ctx, s);
  else if (s.phase === 'goal') drawGoalBanner(ctx, s);
  else if (s.phase === 'fulltime') drawFullTime(ctx, s);
}

function drawSurround(ctx) {
  ctx.fillStyle = SURROUND;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x - 16, PITCH.y - 16, PITCH.w + 32, PITCH.h + 32);
}

function drawPitch(ctx) {
  const stripes = 10;
  const sw = PITCH.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? STRIPE_A : STRIPE_B;
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
  }
  const midX = PITCH.x + PITCH.w / 2;
  const midY = pitchMidY();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(midX, PITCH.y);
  ctx.lineTo(midX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();
  drawBox(ctx, PITCH.x, midY, 1);
  drawBox(ctx, PITCH.x + PITCH.w, midY, -1);
  drawCorners(ctx);
}

// One end's boxes: the penalty box, the goal box, the spot and its arc.
function drawBox(ctx, lineX, midY, dir) {
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2.5;
  const boxW = 150;
  const boxH = 280;
  const sixW = 62;
  const sixH = 170;
  ctx.strokeRect(
    dir > 0 ? lineX : lineX - boxW,
    midY - boxH / 2,
    boxW,
    boxH,
  );
  ctx.strokeRect(
    dir > 0 ? lineX : lineX - sixW,
    midY - sixH / 2,
    sixW,
    sixH,
  );
  const spotX = lineX + dir * 105;
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(spotX, midY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  if (dir > 0) ctx.arc(spotX, midY, 55, -0.9, 0.9);
  else ctx.arc(spotX, midY, 55, Math.PI - 0.9, Math.PI + 0.9);
  ctx.stroke();
}

// Quarter arcs in the four corners.
function drawCorners(ctx) {
  const r = 16;
  const corners = [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ];
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2.5;
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const midY = pitchMidY();
  drawGoal(ctx, PITCH.x, midY, -1);
  drawGoal(ctx, PITCH.x + PITCH.w, midY, 1);
}

// A goal: a net box behind the line with a grid, white frame and posts.
function drawGoal(ctx, lineX, midY, dir) {
  const depth = 30;
  const top = midY - GOAL_HALF - 8;
  const height = (GOAL_HALF + 8) * 2;
  const x0 = dir < 0 ? lineX - depth : lineX;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(x0, top, depth, height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (let gx = x0 + 7; gx < x0 + depth; gx += 7) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + height);
    ctx.stroke();
  }
  for (let gy = top + 7; gy < top + height; gy += 7) {
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.lineTo(x0 + depth, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(x0, top, depth, height);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lineX, midY - GOAL_HALF, 4.5, 0, Math.PI * 2);
  ctx.arc(lineX, midY + GOAL_HALF, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayers(ctx, s) {
  for (const p of s.players) {
    const team = TEAMS[p.team];
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p === s.active) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 16);
      ctx.lineTo(p.x - 7, p.y - PLAYER_R - 26);
      ctx.lineTo(p.x + 7, p.y - PLAYER_R - 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (s.ball.owner === p) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.index + 1), p.x, p.y + 0.5);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(p.name, p.x, p.y + PLAYER_R + 11);
    if (p === s.active && s.charging) {
      const w = 46;
      const x = p.x - w / 2;
      const y = p.y - PLAYER_R - 40;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(x, y, w, 7);
      ctx.fillStyle = GOLD;
      ctx.fillRect(x, y, w * s.charge, 7);
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function drawBall(ctx, s) {
  const b = s.ball;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 3, BALL_R + 1, (BALL_R + 1) * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d1d1d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

// The gold crosshair where a click would send the ball, while a home
// player carries it.
function drawAim(ctx, s) {
  if (!s.aim || !s.ball.owner || s.ball.owner.team !== 'home') return;
  const a = s.aim;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(a.x, a.y, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x - 16, a.y);
  ctx.lineTo(a.x - 6, a.y);
  ctx.moveTo(a.x + 6, a.y);
  ctx.lineTo(a.x + 16, a.y);
  ctx.moveTo(a.x, a.y - 16);
  ctx.lineTo(a.x, a.y - 6);
  ctx.moveTo(a.x, a.y + 6);
  ctx.lineTo(a.x, a.y + 16);
  ctx.stroke();
}

function drawHud(ctx, s) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('KAMPUNG DERBY', 28, 44);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer', 28, 66);
  const pillW = 380;
  const pillX = (VIEW_W - pillW) / 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  roundRect(ctx, pillX, 16, pillW, 64, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('MERAH', pillX + 62, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(s.score.home), pillX + 138, 48);
  ctx.fillText('—', pillX + 190, 48);
  ctx.fillText(String(s.score.away), pillX + 242, 48);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('BIRU', pillX + 318, 48);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  roundRect(ctx, VIEW_W / 2 - 55, 88, 110, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(formatClock(s.clock), VIEW_W / 2, 105);
  ctx.textAlign = 'right';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = isMuted() ? GOLD : 'rgba(255, 255, 255, 0.55)';
  ctx.fillText(isMuted() ? 'MUTED — press M' : 'M — mute', VIEW_W - 28, 44);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(
    'WASD / arrows — move  ·  Click — shoot  ·  Hold SPACE — power shot  ·  SHIFT — pass  ·  ENTER — kick off',
    VIEW_W / 2,
    700,
  );
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(4, 18, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 68px system-ui, sans-serif';
  ctx.fillText('KAMPUNG DERBY', VIEW_W / 2, 300);
  ctx.fillStyle = GOLD;
  ctx.fillRect(VIEW_W / 2 - 130, 322, 260, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer  ·  MERAH vs BIRU', VIEW_W / 2, 372);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  const lines = [
    'Move with WASD or the arrow keys — you play the red shirt with the gold ring',
    'Click to shoot at the cursor  ·  hold SPACE to charge a power shot  ·  SHIFT to pass',
    'M mutes the sound  ·  first to the final whistle wins',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 430 + i * 30));
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', VIEW_W / 2, 560);
}

function drawKickoff(ctx, s) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRect(ctx, VIEW_W / 2 - 190, 250, 380, 110, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('KICK-OFF', VIEW_W / 2, 300);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(s.countdown)), VIEW_W / 2, 340);
}

function drawGoalBanner(ctx, s) {
  ctx.fillStyle = 'rgba(4, 18, 10, 0.45)';
  ctx.fillRect(0, 240, VIEW_W, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('GOOOL!', VIEW_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText(s.goalText, VIEW_W / 2, 378);
}

function drawFullTime(ctx, s) {
  ctx.fillStyle = 'rgba(4, 18, 10, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 210);
  const result =
    s.score.home > s.score.away
      ? 'MERAH win the derby!'
      : s.score.away > s.score.home
        ? 'BIRU win the derby!'
        : 'A derby draw!';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(result, VIEW_W / 2, 262);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(`${s.score.home} — ${s.score.away}`, VIEW_W / 2, 330);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  s.stats.scorers.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 384 + i * 28));
  const afterScorers = 384 + s.stats.scorers.length * 28 + 14;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillText(
    `Shots: MERAH ${s.stats.shots.home} — ${s.stats.shots.away} BIRU`,
    VIEW_W / 2,
    afterScorers,
  );
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R for a rematch', VIEW_W / 2, afterScorers + 44);
}
