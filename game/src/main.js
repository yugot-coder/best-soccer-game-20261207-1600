// main.js — the game loop and the screen flow: title, kick-off, play,
// goal, full time. It also reads ?shot= for the maker's screenshots,
// freezing a staged moment of the real game.

import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, startMatch, updateWorld } from './world.js';
import { drawWorld } from './render.js';
import { initInput, consumeKey, consumeClick, clearTransient, moveVector, isSprinting, isShooting, isPassing } from './input.js';
import { ensureAudio, playClick, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
initInput(canvas);

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261207);
const world = createWorld(seed);
let staged = false;

if (params.has('shot')) {
  staged = stageShot(world, params.get('shot'), seed);
  if (staged) world.state = world.state; // staging sets state itself
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!staged) {
    handleKeys();
    updateWorld(world, inputApi, dt);
  } else {
    // A staged screenshot: advance only the crowd's clock, never the match.
    world.time += dt;
  }
  drawWorld(ctx, world);
  requestAnimationFrame(frame);
}

// The input module's live API, passed to the world each frame.
const inputApi = { moveVector, isSprinting, isShooting, isPassing, consumeClick };

function handleKeys() {
  if (consumeKey('Enter')) {
    ensureAudio();
    playClick();
    if (world.state === 'title' || world.state === 'fulltime') startMatch(world);
  }
  if (consumeKey('r') || consumeKey('R')) {
    ensureAudio();
    if (world.state !== 'title') startMatch(world);
  }
  if (consumeKey('p') || consumeKey('P')) {
    if (world.state === 'play') { world.prevState = 'play'; world.state = 'paused'; }
    else if (world.state === 'paused') world.state = world.prevState;
  }
  if (consumeKey('m') || consumeKey('M')) toggleMute();
  if (world.state === 'title') {
    const click = consumeClick();
    if (click) { ensureAudio(); playClick(); startMatch(world); }
  }
  clearTransient();
}

canvas.addEventListener('mousedown', () => ensureAudio());
window.addEventListener('keydown', () => ensureAudio(), { once: true });
window.__world = world; // handy for a quick console check while developing
requestAnimationFrame(frame);
