// Kampung Derby — bootstrap: canvas, input, the frame loop, ?shot= states.
// Opens game/index.html in a desktop browser and plays offline.

import { VIEW_H, VIEW_W } from './config.js';
import { handleKey, newMatch, update } from './game.js';
import { render } from './render.js';
import { shotState } from './shots.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const frozen = shotName != null;

let state = frozen ? shotState(shotName) ?? newMatch() : newMatch();
if (frozen && !shotState(shotName)) {
  console.warn(`unknown ?shot=${shotName}; starting a normal match`);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(VIEW_W * dpr);
  canvas.height = Math.floor(VIEW_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Keep the 16:9 field letterboxed inside the window.
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// ---- input ----
const keys = new Set();
const input = {
  up: false, down: false, left: false, right: false,
  shootHeld: false, passPressed: false,
  mouseX: null, mouseY: null, mouseClicked: false,
};

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'shoot',
  ShiftLeft: 'pass', ShiftRight: 'pass',
};

window.addEventListener('keydown', (event) => {
  unlockAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  keys.add(event.code);
  const action = KEYMAP[event.code];
  if (action === 'pass') input.passPressed = true;
  if (action === 'shoot') input.shootHeld = true;
  const named = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  handleKey(state, event.key === ' ' ? ' ' : named, true);
  syncKeys();
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
  if (KEYMAP[event.code] === 'shoot') input.shootHeld = false;
  syncKeys();
});

function syncKeys() {
  input.up = keys.has('ArrowUp') || keys.has('KeyW');
  input.down = keys.has('ArrowDown') || keys.has('KeyS');
  input.left = keys.has('ArrowLeft') || keys.has('KeyA');
  input.right = keys.has('ArrowRight') || keys.has('KeyD');
}

canvas.addEventListener('mousemove', (event) => {
  const p = toLogical(event);
  input.mouseX = p.x;
  input.mouseY = p.y;
});

canvas.addEventListener('mousedown', (event) => {
  unlockAudio();
  const p = toLogical(event);
  input.mouseX = p.x;
  input.mouseY = p.y;
  if (state.phase === 'title') {
    handleKey(state, 'Enter', true);
    return;
  }
  if (state.phase === 'fulltime') return;
  input.mouseClicked = true;
});

// ---- frame loop ----
let last = performance.now();
let announced = '';

function announce(text) {
  if (text === announced) return;
  announced = text;
  statusEl.textContent = text;
}

function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (!frozen) {
    update(state, input, dt);
    input.passPressed = false;
    input.mouseClicked = false;
  } else {
    // Screenshot states are frozen: advance only the clock-free animation
    // time so the render (net pulse, banner) looks alive, without moving
    // the match itself.
    state.time += dt;
  }
  render(ctx, state);
  if (state.phase === 'play') {
    announce(`Merah ${state.score.home}, Biru ${state.score.away}. ${Math.ceil(state.clock)} seconds left.`);
  } else if (state.phase === 'fulltime') {
    announce(`Full time. Merah ${state.score.home}, Biru ${state.score.away}.`);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
