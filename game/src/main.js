// Boot and the one loop. Input is read every frame, the mission advances in fixed 1/60 s
// steps, and the renderer paints the chart. ?shot=cover|play|scan|end stages a screenshot
// scene, paints it twice and sets window.__shotReady for the capture tool.
import { novaCrossed, novaTick } from './audio.js';
import { createGame, resetGame, tryDock, tryScan, takeContract, updateGame } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 11;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.toWorld);

function announce(message) {
  if (status !== null) status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(scene.state, scene.screen, 9.4);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function inChartArea(point) {
  return point.x >= 232 && point.x <= 1048 && point.y >= 126 && point.y <= 774;
}

function runGame() {
  const state = createGame(seed);
  let accumulator = 0;
  let last = performance.now();

  announce('Emberfall. Chart the reach, rescue the crews, reach the Jump Gate.');

  function handleActions() {
    if (state.screen === 'end') {
      if (input.pressed('KeyR') || input.pressed('Enter') || input.pressed('Space')) {
        resetGame(state);
        accumulator = 0;
        announce('New mission. The star is still dying.');
      }
      return;
    }
    if (input.pressed('KeyE')) tryScan(state);
    if (input.pressed('Space')) tryDock(state);
    if (state.scanning !== null) announce(`Scanning ${state.worlds.find((w) => w.id === state.scanning.id)?.name ?? 'world'}.`);
  }

  function handleClicks() {
    const clicks = input.takeClicks();
    if (state.screen === 'end') {
      if (clicks.length > 0) {
        resetGame(state);
        accumulator = 0;
      }
      return;
    }
    for (const click of clicks) {
      const hit = renderer.hitTest(click.x, click.y, state);
      if (hit === null) continue;
      if (hit.type === 'contract') takeContract(state, hit.index);
      else if (hit.type === 'scan') tryScan(state);
      else if (hit.type === 'dock') tryDock(state);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    handleClicks();
    handleActions();

    if (state.screen === 'play') {
      const control = input.control();
      if (!inChartArea(input.pointer)) control.mouse.down = false;
      const clockBefore = state.timeLeft;
      while (accumulator >= STEP && state.screen === 'play') {
        updateGame(state, STEP, control);
        accumulator -= STEP;
      }
      // The nova's audio cue is read off the clock the update just moved, so the
      // 60 s and 30 s crossings and the ticks under 10 s land once, not per frame.
      if (state.timeLeft < clockBefore) {
        novaCrossed(clockBefore, state.timeLeft);
        const from = Math.ceil(clockBefore);
        const to = Math.ceil(state.timeLeft);
        for (let second = from; second > to; second -= 1) novaTick(second - 1);
      }
      if (state.screen === 'end') {
        announce(state.result === 'escaped' ? 'Nova escaped.' : `Mission lost. ${state.reason}`);
      }
    } else {
      accumulator = 0;
    }
    input.endFrame();
    renderer.draw(state, state.screen, now / 1000);
  }

  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
