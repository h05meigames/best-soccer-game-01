// Kampung Derby — canvas rendering: pitch, goals, players, ball, HUD, screens.
// All art is drawn with canvas primitives; no image assets are loaded.

import {
  BALL_R,
  GOAL_DEPTH,
  GOAL_HALF,
  HUD_H,
  PITCH,
  PLAYER_R,
  VIEW_H,
  VIEW_W,
} from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, time) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const cx = x + w / 2;

  // Grass: alternating mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Subtle light sweep so the grass is not flat.
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  // Pitch border and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 168), cy - 158, 168, 316);
    ctx.strokeRect(Math.min(bx, bx + dir * 68), cy - 92, 68, 184);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(bx + dir * 118, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + dir * 118, cy, 92, side === 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, side === 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
    ctx.stroke();
    // Corner arcs: only the quarter inside the pitch.
    const corners = [
      { cx: bx, cy: y, a0: 0, a1: Math.PI / 2 },
      { cx: bx + w, cy: y, a0: Math.PI / 2, a1: Math.PI },
      { cx: bx, cy: y + h, a0: -Math.PI / 2, a1: 0 },
      { cx: bx + w, cy: y + h, a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    for (const c of corners) {
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, 18, c.a0, c.a1);
      ctx.stroke();
    }
  }

  // Goals: white posts and a net drawn as a fine grid, sticking out past
  // each goal line. A faint pulse runs through the net after a goal.
  drawGoal(ctx, x, cy, -1, time);
  drawGoal(ctx, x + w, cy, 1, time);
}

function drawGoal(ctx, lineX, cy, dir, time) {
  const netX = dir < 0 ? lineX - GOAL_DEPTH : lineX;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
  ctx.fillStyle = `rgba(255,255,255,${0.10 + pulse * 0.05})`;
  ctx.fillRect(netX, cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= GOAL_DEPTH; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(netX + gx, cy - GOAL_HALF);
    ctx.lineTo(netX + gx, cy + GOAL_HALF);
    ctx.stroke();
  }
  for (let gy = -GOAL_HALF; gy <= GOAL_HALF; gy += 8) {
    ctx.beginPath();
    ctx.moveTo(netX, cy + gy);
    ctx.lineTo(netX + GOAL_DEPTH, cy + gy);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lineX, cy - GOAL_HALF);
  ctx.lineTo(lineX, cy + GOAL_HALF);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawPlayer(ctx, p, isActive, time) {
  const bob = Math.hypot(p.vx, p.vy) > 30 ? Math.sin(time * 14 + p.index * 2) * 1.5 : 0;
  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R + 3, PLAYER_R * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Active-player ring so the human always knows who they control.
  if (isActive) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    // Little marker above the active player.
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - PLAYER_R - 16);
    ctx.lineTo(p.x + 7, p.y - PLAYER_R - 16);
    ctx.lineTo(p.x, p.y - PLAYER_R - 7);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = p.teamColor;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.teamDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.index + 1), p.x, p.y + bob + 0.5);
  // Keeper gloves: a white band.
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(p.x - PLAYER_R + 3, p.y + bob + PLAYER_R - 6, PLAYER_R * 2 - 6, 3);
  }
}

function drawBall(ctx, ball) {
  // Shadow grows smaller the faster the ball moves (a hint of lift).
  const speed = Math.hypot(ball.vx, ball.vy);
  const lift = Math.min(6, speed / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R + 2, BALL_R * 0.85, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(ball.x, ball.y - lift);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches, rotated by the ball's spin.
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6.4, Math.sin(a) * 6.4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAim(ctx, aim, charging) {
  if (!aim) return;
  ctx.save();
  ctx.strokeStyle = charging ? '#ffd23e' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, charging ? 12 : 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x - 15, aim.y);
  ctx.lineTo(aim.x - 6, aim.y);
  ctx.moveTo(aim.x + 6, aim.y);
  ctx.lineTo(aim.x + 15, aim.y);
  ctx.moveTo(aim.x, aim.y - 15);
  ctx.lineTo(aim.x, aim.y - 6);
  ctx.moveTo(aim.x, aim.y + 6);
  ctx.lineTo(aim.x, aim.y + 15);
  ctx.stroke();
  ctx.restore();
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawHUD(ctx, state) {
  const { home, away, clock, phase } = state;
  // Scoreboard board.
  const bw = 520;
  const bx = (VIEW_W - bw) / 2;
  ctx.fillStyle = 'rgba(8,20,12,0.92)';
  roundRect(ctx, bx, 10, bw, 54, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, 10, bw, 54, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  // Home side: a wide colour chip holding the team name, then the score.
  ctx.fillStyle = home.color;
  roundRect(ctx, bx + 8, 18, 66, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(home.name, bx + 41, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score.home), bx + 158, 38);

  // Away side.
  ctx.fillStyle = away.color;
  roundRect(ctx, bx + bw - 74, 18, 66, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(away.name, bx + bw - 41, 38);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(state.score.away), bx + bw - 158, 38);

  // Clock in the middle.
  ctx.fillStyle = clock <= 10 && phase === 'play' ? '#ff5d5d' : '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(clock), VIEW_W / 2, 37);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(phase === 'fulltime' ? 'FULL TIME' : 'KAMPUNG DERBY', VIEW_W / 2, 56);

  // Match info, left and right of the board.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('5-a-side  •  2:00 match', 20, 38);
  ctx.textAlign = 'right';
  ctx.fillText(state.muted ? 'M — sound off' : 'M — sound on', VIEW_W - 20, 38);

  // Shot power bar, shown while the human charges a shot.
  if (state.charge > 0) {
    const pw = 220;
    const px = (VIEW_W - pw) / 2;
    const py = HUD_H + 8;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, px - 6, py - 6, pw + 12, 22, 8);
    ctx.fill();
    ctx.fillStyle = state.charge > 0.75 ? '#ff5d5d' : '#ffd23e';
    roundRect(ctx, px, py, pw * state.charge, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER — release SPACE to shoot', VIEW_W / 2, py + 26);
  }
}

function banner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(6,18,10,0.72)';
  ctx.fillRect(0, VIEW_H / 2 - 92, VIEW_W, 184);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 26);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 42);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,18,10,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAMPUNG DERBY', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('MERAH  vs  BIRU  —  street soccer, 5-a-side', VIEW_W / 2, 272);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Move: WASD or arrow keys      Shoot: click where you aim, or hold SPACE', VIEW_W / 2, 350);
  ctx.fillText('Pass: SHIFT      Mute: M      First to the final whistle wins', VIEW_W / 2, 382);
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 452);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('You play MERAH (red), attacking the right-hand goal. 2-minute match.', VIEW_W / 2, 500);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(6,18,10,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const { home, away } = state.score;
  const result = home > away ? 'MERAH WIN!' : home < away ? 'BIRU WIN!' : 'DRAW!';
  const sub = home > away
    ? 'The kampung erupts — Merah take the derby.'
    : home < away
      ? 'Biru take the derby. Rematch?'
      : 'Honours even after two minutes of end-to-end stuff.';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', VIEW_W / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${state.home.name}  ${home} — ${away}  ${state.away.name}`, VIEW_W / 2, 250);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(result, VIEW_W / 2, 318);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_W / 2, 362);
  // Scorers and shots.
  const lines = [
    `Shots — Merah ${state.stats.shots.home}   •   Biru ${state.stats.shots.away}`,
    `Goalscorers: ${state.stats.scorers.length ? state.stats.scorers.join(', ') : 'none — a goalless derby'}`,
  ];
  ctx.font = '18px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 420 + i * 32));
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 520);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Backdrop.
  ctx.fillStyle = '#0c2417';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx, state.time);
  for (const p of state.players) {
    drawPlayer(ctx, p, state.active === p, state.time);
  }
  drawBall(ctx, state.ball);
  drawAim(ctx, state.aim, state.charge > 0);
  drawHUD(ctx, state);

  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'goal') banner(ctx, 'GOOOL!', state.goalText);
  else if (state.phase === 'kickoff') banner(ctx, state.countdown > 0 ? String(Math.ceil(state.countdown)) : 'KICK OFF!', '');
  else if (state.phase === 'fulltime') drawFullTime(ctx, state);

  // Controls hint along the bottom, outside the pitch.
  if (state.phase === 'play') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD / arrows — move   •   click — shoot at the cursor   •   hold SPACE — power shot at goal   •   SHIFT — pass', VIEW_W / 2, VIEW_H - 8);
  }
}

export { clockText };
