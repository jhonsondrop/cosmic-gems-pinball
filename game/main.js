/**
 * Cosmic Gems Pinball - Main Entry Point, Game Loop & Input Controller
 * Binds table geometry, sub-stepped physics, arcade rules, WebAudio synthesis,
 * and Canvas 2D rendering.
 */

import { CANVAS_HEIGHT, CANVAS_WIDTH, createPinballTable } from './table.js';
import { advancePhysics, applyTableNudge, launchFromPlunger } from './physics.js';
import {
  createSessionState,
  processPhysicsEvents,
  rotateTopLanes,
  startNewSession,
  tickSessionTimers,
} from './rules.js';
import { SynthAudio } from './audio.js';
import { PinballRenderer } from './render.js';

const canvas = document.getElementById('pinball-canvas');
const ctx = canvas.getContext('2d');

const table = createPinballTable();
const state = createSessionState(table);
const audio = new SynthAudio();
const renderer = new PinballRenderer();

const inputs = {
  leftFlipper: false,
  rightFlipper: false,
};

let nudgeCooldown = 0;
let lastFrameTime = 0;

function toCanvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
    y: ((ev.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
  };
}

function releasePlunger() {
  if (!state.plunger.holding) return;
  state.plunger.holding = false;
  if (state.mode !== 'playing') return;
  const charge = Math.max(0.08, state.plunger.charge);
  if (launchFromPlunger(state.balls, charge)) {
    audio.playLaunch(charge);
  }
  state.plunger.charge = 0;
}

function handleKeyDown(ev) {
  const code = ev.code;
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
    ev.preventDefault();
  }
  audio.unlock();

  if (code === 'Enter') {
    if (state.mode === 'title' || state.mode === 'game_over') {
      startNewSession(table, state);
      audio.playStageUp();
    }
    return;
  }

  if (code === 'KeyP') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
    return;
  }

  if (code === 'KeyM') {
    audio.toggleMute();
    return;
  }

  if (code === 'KeyR') {
    startNewSession(table, state);
    audio.playStageUp();
    return;
  }

  if (state.mode !== 'playing') return;

  if (code === 'ArrowLeft' || code === 'KeyZ' || code === 'KeyA') {
    if (!inputs.leftFlipper) {
      inputs.leftFlipper = true;
      rotateTopLanes(state, -1);
      audio.playFlipper();
    }
  } else if (code === 'ArrowRight' || code === 'Slash' || code === 'KeyD') {
    if (!inputs.rightFlipper) {
      inputs.rightFlipper = true;
      rotateTopLanes(state, 1);
      audio.playFlipper();
    }
  } else if (code === 'Space') {
    if (!state.plunger.holding) {
      state.plunger.holding = true;
    }
  } else if (code === 'ArrowUp' && nudgeCooldown <= 0) {
    applyTableNudge(state.balls, (Math.random() - 0.5) * 0.8, -1);
    nudgeCooldown = 0.75;
    state.nudgeFlash = 1.0;
    audio.playRollover();
  }
}

function handleKeyUp(ev) {
  const code = ev.code;
  if (code === 'ArrowLeft' || code === 'KeyZ' || code === 'KeyA') {
    inputs.leftFlipper = false;
  } else if (code === 'ArrowRight' || code === 'Slash' || code === 'KeyD') {
    inputs.rightFlipper = false;
  } else if (code === 'Space') {
    releasePlunger();
  }
}

function handlePointerDown(ev) {
  audio.unlock();
  const pt = toCanvasPoint(ev);

  if (state.mode === 'title' || state.mode === 'game_over') {
    startNewSession(table, state);
    audio.playStageUp();
    return;
  }

  if (state.mode === 'paused') {
    state.mode = 'playing';
    return;
  }

  const btn = renderer.launchBtnBounds;
  const hitLaunchBtn =
    pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h;
  const hitPlungerLane = pt.x >= 845 && pt.x <= 895 && pt.y >= 560 && pt.y <= 785;

  if (hitLaunchBtn || hitPlungerLane) {
    state.plunger.holding = true;
    return;
  }

  if (pt.x < 627) {
    if (!inputs.leftFlipper) {
      inputs.leftFlipper = true;
      rotateTopLanes(state, -1);
      audio.playFlipper();
    }
  } else {
    if (!inputs.rightFlipper) {
      inputs.rightFlipper = true;
      rotateTopLanes(state, 1);
      audio.playFlipper();
    }
  }
}

function handlePointerUp() {
  inputs.leftFlipper = false;
  inputs.rightFlipper = false;
  releasePlunger();
}

function tickFrame(timestamp) {
  if (!lastFrameTime) lastFrameTime = timestamp;
  const rawDt = (timestamp - lastFrameTime) / 1000;
  lastFrameTime = timestamp;
  const dt = Math.min(0.033, Math.max(0.001, rawDt));

  if (nudgeCooldown > 0) nudgeCooldown = Math.max(0, nudgeCooldown - dt);

  if (state.mode === 'playing') {
    const events = [];
    tickSessionTimers(table, state, dt);
    advancePhysics(table, state.balls, state.plunger, inputs, dt, events);
    processPhysicsEvents(table, state, events, audio);
  } else {
    state.elapsed += dt * 0.6;
  }

  renderer.render(ctx, table, state, audio.muted);
  requestAnimationFrame(tickFrame);
}

window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
canvas.addEventListener('pointerdown', handlePointerDown);
window.addEventListener('pointerup', handlePointerUp);
window.addEventListener('blur', () => {
  inputs.leftFlipper = false;
  inputs.rightFlipper = false;
  state.plunger.holding = false;
});

requestAnimationFrame(tickFrame);
