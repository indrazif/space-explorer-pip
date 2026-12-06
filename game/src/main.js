// Lanternfall entry point: the fixed-step loop, input routing per mode, sound cues and screenshot mode.
import { VIEW, RULES } from './config.js';
import { MODE, createGame, stepGame, tryScan, landingCandidate, startWarp } from './game-state.js';
import { landOn, performAction, surfaceActions } from './surface.js';
import { systemAt, canWarp } from './star-map.js';
import { chartTransform } from './render-map.js';
import { ACTION_BOX } from './render-surface.js';
import { drawFrame } from './render-frame.js';
import { createInput } from './input.js';
import { createAudio } from './audio-synth.js';
import { buildShot } from './shots.js';
import { loadSave, saveSummary, readBest, hasSave } from './save.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
let seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 1 + Math.floor(Date.now() % 100000);

function fitCanvas() {
  const s = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${VIEW.width * s}px`;
  canvas.style.height = `${VIEW.height * s}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = params.get('shot');
if (shot) {
  const game = buildShot(shot, seed);
  drawFrame(ctx, game, 3.3);
  document.body.dataset.ready = '1';
} else {
  startLoop();
}

function startLoop() {
  let game = createGame(seed);
  game.continueSave = hasSave() ? saveSummary() : null;
  game.bestScore = readBest();
  const input = createInput(canvas, VIEW);
  const audio = createAudio();
  let last = performance.now();
  let acc = 0;
  let time = 0;
  let logSeen = game.log.entries.length;
  let lowFuelBeep = 0;

  function announce(text) { status.textContent = text; }

  function handleSpaceKeys(code) {
    if (code === 'Space') { if (tryScan(game)) audio.scan(); }
    else if (code === 'KeyL') {
      const c = landingCandidate(game);
      if (c && c.slow) { landOn(game, c.index); audio.land(); } else audio.deny();
    } else if (code === 'KeyM' || code === 'Tab') game.mode = MODE.MAP;
  }

  function handleMapInput(code, click) {
    if (code === 'KeyM' || code === 'Escape' || code === 'Tab') game.mode = MODE.SPACE;
    if (code === 'Enter' && game.mapTarget != null) {
      const res = startWarp(game, game.galaxy.systems[game.mapTarget]);
      if (res.ok) audio.warp(); else audio.deny();
    }
    if (click) {
      const T = chartTransform();
      const p = T.toChart(click.x, click.y);
      const s = systemAt(game.galaxy, p.x, p.y, 45);
      if (s && s.id === game.mapTarget) {
        const res = startWarp(game, s);
        if (res.ok) audio.warp(); else audio.deny();
      } else if (s) game.mapTarget = s.id;
    }
  }

  function handleSurfaceInput(code, click) {
    const acts = surfaceActions(game);
    let pick = null;
    if (/^Digit[1-9]$/.test(code)) pick = acts[Number(code.slice(5)) - 1];
    if (code === 'KeyT' || code === 'KeyL') pick = acts.find((a) => a.id === 'launch');
    if (click && click.x > ACTION_BOX.x && click.x < ACTION_BOX.x + ACTION_BOX.w) {
      const row = Math.floor((click.y - ACTION_BOX.y - 42) / ACTION_BOX.row);
      if (row >= 0 && row < acts.length) pick = acts[row];
    }
    if (pick) { if (performAction(game, pick.id)) audio.land(); else audio.deny(); }
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    const presses = input.takePresses();
    const click = input.takeClick();
    if (presses.length || click) audio.start();
    if (game.mode === MODE.TITLE || game.mode === MODE.END) {
      if (game.mode === MODE.TITLE && presses.includes('KeyC') && game.continueSave) {
        const saved = loadSave();
        if (saved) {
          game = saved;
          game.continueSave = null;
          game.bestScore = readBest();
          announce('Voyage continued.');
        }
      } else if (presses.includes('Enter') || presses.includes('Space') || click) {
        if (game.mode === MODE.END) { seed += 1; game = createGame(seed); logSeen = game.log.entries.length; }
        game.mode = MODE.SPACE;
        announce('Launched. Scan with space, chart with M.');
      }
    } else {
      presses.forEach((code) => {
        if (game.mode === MODE.SPACE) handleSpaceKeys(code);
        else if (game.mode === MODE.MAP) handleMapInput(code, null);
        else if (game.mode === MODE.SURFACE) handleSurfaceInput(code, null);
      });
      if (click && game.mode === MODE.MAP) handleMapInput('', click);
      if (click && game.mode === MODE.SURFACE) handleSurfaceInput('', click);
      if (game.mode === MODE.MAP) {
        const T = chartTransform();
        const p = T.toChart(input.mouse.x, input.mouse.y);
        const h = systemAt(game.galaxy, p.x, p.y, 45);
        game.mapHover = h ? h.id : null;
      }
    }
    const controls = input.controls();
    acc += dt;
    while (acc >= 1 / 60) { stepGame(game, controls, 1 / 60); acc -= 1 / 60; }
    audio.engine(game.mode === MODE.SPACE && game.ship.thrusting);
    if (game.log.entries.length > logSeen) {
      const latest = game.log.entries[game.log.entries.length - 1];
      if (latest.kind === 'signal' || latest.kind === 'beacon') audio.signal(); else audio.discovery();
      announce(latest.text);
      logSeen = game.log.entries.length;
    }
    if (game.mode === MODE.SPACE && game.fuel < 15 && time - lowFuelBeep > 2) { audio.alarm(); lowFuelBeep = time; }
    drawFrame(ctx, game, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  void canWarp; void RULES;
}
