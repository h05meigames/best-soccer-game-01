// Kampung Derby — bootstrap: the canvas, keyboard and mouse, the frame
// loop, and the deterministic ?shot= states used for the hand-in shots.

import {
  newMatch,
  update,
  handleKey,
} from './game.js';
import { render } from './render.js';
import { shotState } from './shots.js';
import { unlockAudio } from './audio.js';
import { VIEW_H, VIEW_W } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  shootHeld: false,
  passPressed: false,
  mouseX: null,
  mouseY: null,
  mouseClicked: false,
};

let state = newMatch();

// The game draws in a 1280-by-800 logical space, letterboxed into the window.
let viewScale = 1;
let viewOX = 0;
let viewOY = 0;

function fitView() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  viewScale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  viewOX = (canvas.width - VIEW_W * viewScale) / 2;
  viewOY = (canvas.height - VIEW_H * viewScale) / 2;
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOX, viewOY);
  render(ctx, state);
}

function toLogical(clientX, clientY) {
  return {
    x: (clientX - viewOX) / viewScale,
    y: (clientY - viewOY) / viewScale,
  };
}

function keyFlag(code, value) {
  if (code === 'KeyW' || code === 'ArrowUp') input.up = value;
  else if (code === 'KeyS' || code === 'ArrowDown') input.down = value;
  else if (code === 'KeyA' || code === 'ArrowLeft') input.left = value;
  else if (code === 'KeyD' || code === 'ArrowRight') input.right = value;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    input.shootHeld = true;
    e.preventDefault();
    return;
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (!e.repeat) input.passPressed = true;
    return;
  }
  if (e.code === 'Enter' || e.code === 'KeyR' || e.code === 'KeyM') {
    unlockAudio();
    handleKey(state, e.key, true);
    return;
  }
  keyFlag(e.code, true);
  if (
    e.code === 'ArrowUp' ||
    e.code === 'ArrowDown' ||
    e.code === 'ArrowLeft' ||
    e.code === 'ArrowRight'
  ) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') input.shootHeld = false;
  keyFlag(e.code, false);
});

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e.clientX, e.clientY);
  input.mouseX = p.x;
  input.mouseY = p.y;
});

canvas.addEventListener('mousedown', (e) => {
  unlockAudio();
  const p = toLogical(e.clientX, e.clientY);
  input.mouseX = p.x;
  input.mouseY = p.y;
  input.mouseClicked = true;
});

window.addEventListener('resize', () => {
  fitView();
  draw();
});

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shot = shotName ? shotState(shotName) : null;

fitView();
if (shot) {
  // A screenshot state renders once and never updates.
  state = shot;
  draw();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    update(state, input, dt);
    draw();
    statusEl.textContent =
      `Kampung Derby: MERAH ${state.score.home}, BIRU ${state.score.away}, ${state.phase}`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
