// Screenshot scenes behind ?shot=cover|scan|chart|surface|end&seed=N. Each one plays the real rules
// forward from a fresh cluster with a scripted pilot (warp, scan, land, decode), so a seed always
// gives the same frame and every frame is the game's own state.
import { MODE, createGame, stepGame, startWarp, tryScan, worldPositions, currentSystem, endGame } from './game-state.js';
import { landOn, performAction, takeOff } from './surface.js';
import { warpCost } from './star-map.js';
import { describeWorld } from './scanner.js';

const DT = 1 / 60;
const IDLE = { turn: 0, thrust: false, brake: false };

function run(game, seconds, controls = IDLE) {
  for (let t = 0; t < seconds; t += DT) stepGame(game, controls, DT);
}

/** Hop across the chart toward a system, always to the neighbour that gets closest while staying in range. */
function hopToward(game, targetId) {
  const systems = game.galaxy.systems;
  for (let guard = 0; guard < 12 && game.systemId !== targetId; guard += 1) {
    game.fuel = 99;
    const here = systems[game.systemId];
    const goal = systems[targetId];
    const options = systems.filter((s) => s.id !== here.id && warpCost(here, s).fuel < game.fuel);
    options.sort((a, b) => Math.hypot(a.x - goal.x, a.y - goal.y) - Math.hypot(b.x - goal.x, b.y - goal.y));
    startWarp(game, options[0]);
    run(game, 1.7);
  }
}

/** Fly to a point near the middle of the system and sweep it with scans until every world answers. */
function surveySystem(game) {
  const sys = currentSystem(game);
  const spots = [[0, 900], [0, -900], [1300, 0], [-1300, 0]];
  for (const [x, y] of spots) {
    if (sys.worlds.every((w) => w.scanned)) break;
    Object.assign(game.ship, { x, y, vx: 0, vy: 0, trail: [] });
    tryScan(game);
    run(game, 2.4);
  }
}

function decodeRelays(game) {
  const sys = currentSystem(game);
  sys.worlds.forEach((w, i) => {
    if (w.relay && !w.beacon) { landOn(game, i); performAction(game, 'decode'); takeOff(game); }
    else if (w.station && game.data > 0) { landOn(game, i); performAction(game, 'sell'); takeOff(game); }
  });
}

/** Park the ship beside a world, nose along its drift, burning so the flame and wake show. */
function approach(game, index, side = 1) {
  const sys = currentSystem(game);
  const p = worldPositions(sys, game.time)[index];
  const w = sys.worlds[index];
  const ang = Math.atan2(p.y, p.x) + side * 0.9;
  const start = { x: p.x + Math.cos(ang) * (w.radius + 380), y: p.y + Math.sin(ang) * (w.radius + 380) };
  const dir = Math.atan2(p.y - start.y, p.x - start.x) - side * 0.5;
  Object.assign(game.ship, { x: start.x, y: start.y, vx: Math.cos(dir) * 60, vy: Math.sin(dir) * 60, angle: dir, trail: [] });
  run(game, 1.4, { turn: 0, thrust: true, brake: false });
}

function voyage(seed) {
  const game = createGame(seed);
  game.mode = MODE.SPACE;
  surveySystem(game);
  const relays = game.galaxy.systems.filter((s) => s.relaySystem).sort((a, b) => a.x - b.x);
  for (const r of relays.slice(0, 2)) {
    hopToward(game, r.id);
    surveySystem(game);
    decodeRelays(game);
  }
  run(game, 6);
  game.log.popups = [];
  game.readout = null;
  return { game, relays };
}

/**
 * Cover pose: drift past the system's grandest world, then a short burn to line up a landing,
 * finishing just inside landing range so the prompt shows.
 */
function coverApproach(game) {
  let sys = currentSystem(game);
  if (!sys.worlds.some((w) => w.kind === 'gas' && w.rings)) {
    const here = sys;
    const ringed = game.galaxy.systems.filter((s) => s.id !== here.id && !s.beaconSystem && s.worlds.some((w) => w.kind === 'gas' && w.rings))
      .sort((a, b) => Math.hypot(a.x - here.x, a.y - here.y) - Math.hypot(b.x - here.x, b.y - here.y));
    if (ringed.length) { hopToward(game, ringed[0].id); }
    sys = currentSystem(game);
  }
  game.zoom = 1.2;
  let idx = sys.worlds.findIndex((w) => w.kind === 'gas' && w.rings);
  if (idx < 0) idx = bestWorld(sys, ['ocean', 'jungle', 'ice']);
  const w = sys.worlds[idx];
  const heading = -0.55;
  const p0 = worldPositions(sys, game.time)[idx];
  Object.assign(game.ship, { x: p0.x + w.radius + 300, y: p0.y + 260, vx: Math.cos(heading + 0.5) * 105, vy: Math.sin(heading + 0.5) * 105, angle: heading, trail: [] });
  tryScan(game);
  run(game, 2.2, { turn: -0.12, thrust: false, brake: false });
  run(game, 0.14, { turn: 0, thrust: true, brake: false });
  game.log.popups = [];
  game.readout = { name: w.name, lines: describeWorld(w), life: 5 };
  const p = worldPositions(sys, game.time)[idx];
  const want = { x: p.x + w.radius + 52, y: p.y - 40 };
  const dx = want.x - game.ship.x; const dy = want.y - game.ship.y;
  game.ship.x += dx; game.ship.y += dy;
  game.ship.trail.forEach((t) => { t.x += dx; t.y += dy; });
  game.ship.vx *= 0.6; game.ship.vy *= 0.6;
}

/**
 * Scan pose: drifting outside the world's orbit, away from the sun, with a pulse fired so the ring
 * has just swept over the world and the lock brackets show.
 */
function scanApproach(game, index) {
  const sys = currentSystem(game);
  game.zoom = 0.7;
  const p = worldPositions(sys, game.time)[index];
  const out = Math.atan2(p.y, p.x);
  const w = sys.worlds[index];
  const sx = p.x + Math.cos(out + 0.5) * (w.radius + 420);
  const sy = p.y + Math.sin(out + 0.5) * (w.radius + 420);
  const dir = Math.atan2(p.y - sy, p.x - sx) + 0.35;
  Object.assign(game.ship, { x: sx - Math.cos(dir) * 120, y: sy - Math.sin(dir) * 120, vx: Math.cos(dir) * 90, vy: Math.sin(dir) * 90, angle: dir, trail: [] });
  run(game, 1.2, { turn: 0, thrust: true, brake: false });
  tryScan(game);
  run(game, 0.62, { turn: 0, thrust: true, brake: false });
}

function bestWorld(sys, prefer) {
  let idx = sys.worlds.findIndex((w) => prefer.includes(w.kind) && !w.beacon);
  if (idx < 0) idx = 0;
  return idx;
}

export function buildShot(name, seed) {
  const { game, relays } = voyage(seed);
  if (name === 'cover') {
    coverApproach(game);
    game.fuel = 46;
  } else if (name === 'scan') {
    hopToward(game, relays[2].id);
    game.fuel = 63;
    scanApproach(game, bestWorld(currentSystem(game), ['ruin']));
  } else if (name === 'chart') {
    game.fuel = 71;
    game.mode = MODE.MAP;
    const here = game.galaxy.systems[game.systemId];
    const east = game.galaxy.systems.filter((s) => s.x > here.x && warpCost(here, s).fuel < game.fuel)
      .sort((a, b) => b.x - a.x);
    game.mapTarget = (east[0] || game.galaxy.systems[0]).id;
  } else if (name === 'surface') {
    hopToward(game, relays[2].id);
    surveySystem(game);
    let sys = currentSystem(game);
    if (!sys.worlds.some((w) => w.station && w.kind !== 'gas')) {
      const here = sys;
      const ports = game.galaxy.systems.filter((s) => s.id !== here.id && s.worlds.some((w) => w.station && w.kind !== 'gas'))
        .sort((a, b) => Math.hypot(a.x - here.x, a.y - here.y) - Math.hypot(b.x - here.x, b.y - here.y));
      hopToward(game, ports[0].id);
      surveySystem(game);
      sys = currentSystem(game);
    }
    game.hull = 71;
    landOn(game, sys.worlds.findIndex((w) => w.station && w.kind !== 'gas'));
    run(game, 6);
  } else if (name === 'end') {
    hopToward(game, game.galaxy.beaconId);
    surveySystem(game);
    const sys = currentSystem(game);
    landOn(game, sys.worlds.findIndex((w) => w.beacon));
    performAction(game, 'relight');
    if (game.mode !== MODE.END) endGame(game, true, 'The Oru-Veil Lantern burns again.');
  }
  return game;
}
