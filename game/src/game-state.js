// The run itself: one game object, and the rules that move it between flight, chart, surface and the end.
import { RULES, SHIP, SYSTEM_SPACE, SCAN } from './config.js';
import { generateGalaxy, bearingWords, WORLD_KINDS } from './galaxy-gen.js';
import { createShip, updateShip, applyStarGravity, shipSpeed } from './ship-physics.js';
import { createScanner, canScan, startScan, updateScan, describeWorld } from './scanner.js';
import { createLog, addLogEntry, updatePopups } from './discovery-log.js';
import { warpCost, canWarp, beaconKnown } from './star-map.js';
import { systemFeatures, scanFeatures, updateHazards, claimCache, HAZARD } from './hazards.js';
import { createParticles, emitExhaust, emitBurst, updateParticles } from './particles.js';
import { saveGame, recordBest } from './save.js';

export const MODE = { TITLE: 'title', SPACE: 'space', MAP: 'map', SURFACE: 'surface', END: 'end', WARP: 'warp' };

export function createGame(seed) {
  const galaxy = generateGalaxy(seed);
  const game = {
    seed, galaxy, mode: MODE.TITLE,
    systemId: galaxy.homeId,
    time: 0, day: 1,
    fuel: 72, hull: 100, credits: 60, data: 0, dataSold: 0,
    ship: createShip(-1500, 900, -0.5),
    scanner: createScanner(),
    log: createLog(),
    fragments: [],
    route: [galaxy.homeId],
    mapTarget: null, mapHover: null,
    landed: null,
    warp: null,
    shake: 0,
    result: null,
    worldsScanned: 0,
    readout: null,
    upgrades: {},
    transmission: null,
    fx: createParticles(seed),
    sparks: null,
  };
  enterSystem(game, galaxy.homeId, true);
  addLogEntry(game.log, 1, 'Moth launched. Lantern last heard far east.', 'beacon');
  return game;
}

/** Fuel capacity: the Extended Tanks outfitter upgrade adds 30. */
export function fuelMax(game) {
  return RULES.fuelMax + (game.upgrades && game.upgrades.tank ? 30 : 0);
}

export function currentSystem(game) {
  return game.galaxy.systems[game.systemId];
}

/** Where each world of a system stands at a moment: they orbit slowly. */
export function worldPositions(system, time) {
  return system.worlds.map((w) => {
    const a = w.angle + w.spin * time;
    return { x: Math.cos(a) * w.orbit, y: Math.sin(a) * w.orbit * 0.82 };
  });
}

export function enterSystem(game, id, quiet = false) {
  game.systemId = id;
  const sys = currentSystem(game);
  const first = !sys.visited;
  sys.visited = true;
  const entry = Math.atan2(game.ship.y, game.ship.x) || Math.PI * 0.8;
  const r = SYSTEM_SPACE.radius * 0.72;
  game.ship = createShip(Math.cos(entry) * r, Math.sin(entry) * r, entry + Math.PI);
  game.ship.vx = -Math.cos(entry) * 140;
  game.ship.vy = -Math.sin(entry) * 140;
  systemFeatures(game, sys);
  if (!quiet && first) {
    addLogEntry(game.log, game.day, `Arrived ${sys.title}: ${sys.star.kind}, ${sys.worlds.length} worlds.`, 'warp');
  }
  if (!quiet) claimCache(game, sys);
}

/** The world the ship is close and slow enough to touch down on, or null. */
export function landingCandidate(game) {
  const sys = currentSystem(game);
  const pos = worldPositions(sys, game.time);
  let best = null;
  sys.worlds.forEach((w, i) => {
    const d = Math.hypot(pos[i].x - game.ship.x, pos[i].y - game.ship.y);
    if (d < w.radius + SHIP.landRange && (!best || d < best.d)) best = { index: i, world: w, d };
  });
  if (!best) return null;
  best.slow = shipSpeed(game.ship) <= SHIP.landSpeed;
  return best;
}

export function tryScan(game) {
  if (!canScan(game.scanner, game.fuel)) return false;
  game.fuel -= 0.6;
  const storm = systemFeatures(game, currentSystem(game)).storm;
  const range = SCAN.range * (game.upgrades && game.upgrades.scanner ? 1.4 : 1);
  startScan(game.scanner, game.ship, storm && storm.inside ? range * HAZARD.stormScanPenalty : range);
  return true;
}

function revealWorld(game, sys, world) {
  const lines = describeWorld(world);
  game.readout = { name: world.name, lines, life: 6 };
  if (world.scanned) return;
  world.scanned = true;
  game.worldsScanned += 1;
  game.data += world.data;
  const def = WORLD_KINDS[world.kind];
  if (world.beacon) {
    addLogEntry(game.log, game.day, `${world.name}: THE LANTERN! Land to relight it.`, 'beacon',
      { title: 'ORU-VEIL LANTERN FOUND', lines: ['The lost beacon answers the pulse.', 'Land [L] to relight it.'] });
  } else if (world.relay) {
    addLogEntry(game.log, game.day, `${world.name}: relay ruin hums. Land to decode.`, 'signal',
      { title: `RELAY RUIN: ${world.name.toUpperCase()}`, lines: ['A signal fragment sleeps here.', `+${world.data} data. Land [L] to decode.`] });
  } else {
    const extra = world.station ? ' Station in orbit.' : world.deposit ? ` Fuel ${world.deposit}u.` : world.scrap ? ` Salvage ${world.scrap}cr.` : '';
    addLogEntry(game.log, game.day, `${world.name}: ${def.label.toLowerCase()}.${extra}`, world.deposit ? 'fuel' : world.station ? 'trade' : 'world',
      { title: `${def.label.toUpperCase()}: ${world.name.toUpperCase()}`, lines: [def.note, `+${world.data} survey data`] });
  }
  const all = sys.worlds.every((w) => w.scanned);
  if (all && !sys.charted) {
    sys.charted = true;
    game.data += 3;
    addLogEntry(game.log, game.day, `${sys.name} fully charted. +3 data bonus.`, 'world');
  }
}

/** Decode a relay: adds a bearing cone pointing at the Lantern's system. */
export function decodeRelay(game, sys, world) {
  if (world.decoded) return;
  world.decoded = true;
  const goal = game.galaxy.systems[game.galaxy.beaconId];
  const angle = Math.atan2(goal.y - sys.y, goal.x - sys.x);
  game.fragments.push({ x: sys.x, y: sys.y, angle, from: sys.name });
  const n = game.fragments.length;
  if (beaconKnown(game)) {
    addLogEntry(game.log, game.day, `Fragment ${n}/3: Lantern pinpointed at ${goal.name}!`, 'beacon',
      { title: 'SIGNAL TRIANGULATED', lines: [`The Lantern lies in ${goal.name}.`, 'Open the chart [M] and plot a course.'] });
  } else {
    addLogEntry(game.log, game.day, `Fragment ${n}/3 from ${world.name}: signal bears ${bearingWords(sys, goal)}.`, 'signal',
      { title: `SIGNAL FRAGMENT ${n}/3`, lines: [`The Lantern lies to the ${bearingWords(sys, goal)}.`, 'Bearing cone added to the chart.'] });
  }
}

export function startWarp(game, target) {
  const check = canWarp(game, target);
  if (!check.ok) return check;
  game.warp = { from: game.systemId, to: target.id, cost: check.cost, t: 0 };
  game.mode = MODE.WARP;
  return check;
}

function finishWarp(game) {
  const { to, cost } = game.warp;
  game.fuel -= cost.fuel;
  game.day += cost.days;
  game.route.push(to);
  game.warp = null;
  game.mode = MODE.SPACE;
  game.mapTarget = null;
  enterSystem(game, to);
  checkEnd(game);
  saveGame(game);
}

export function checkEnd(game) {
  if (game.result) return;
  if (game.hull <= 0) endGame(game, false, 'Hull breached. The Moth goes dark.');
  else if (game.day > RULES.maxDays) endGame(game, false, `Day ${RULES.maxDays} passed. The Lantern fades for good.`);
  else if (game.fuel <= 0 && game.mode !== MODE.SURFACE) endGame(game, false, 'Tanks dry. Stranded adrift.');
}

export function endGame(game, won, reason) {
  game.result = { won, reason, day: Math.floor(game.day) };
  game.mode = MODE.END;
  recordBest(game);
  saveGame(game);
}

/** One fixed step of the whole game. */
export function stepGame(game, controls, dt) {
  updatePopups(game.log, dt);
  if (game.readout && (game.readout.life -= dt) <= 0) game.readout = null;
  if (game.transmission && (game.transmission.life -= dt) <= 0) game.transmission = null;
  game.shake = Math.max(0, game.shake - dt * 2);
  if (game.mode === MODE.WARP) {
    game.warp.t += dt / 1.6;
    if (game.warp.t >= 1) finishWarp(game);
    return;
  }
  if (game.mode !== MODE.SPACE) return;
  game.time += dt;
  game.day += dt / RULES.secondsPerDay;
  const sys = currentSystem(game);
  const ship = game.ship;
  const burned = updateShip(ship, controls, dt, game.fuel);
  game.fuel = Math.max(0, game.fuel - burned);
  const d = applyStarGravity(ship, sys.star, dt);
  if (d < sys.star.size * 1.25) {
    game.hull -= 22 * dt;
    game.shake = 0.6;
  }
  if (d > SYSTEM_SPACE.radius) {
    ship.vx -= (ship.x / d) * 300 * dt;
    ship.vy -= (ship.y / d) * 300 * dt;
  }
  const pos = worldPositions(sys, game.time);
  sys.worlds.forEach((w, i) => {
    const dx = ship.x - pos[i].x;
    const dy = ship.y - pos[i].y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < w.radius + 14) {
      const sp = shipSpeed(ship);
      if (sp > SHIP.landSpeed) { game.hull -= sp * 0.05; game.shake = 1; }
      ship.x = pos[i].x + (dx / dist) * (w.radius + 15);
      ship.y = pos[i].y + (dy / dist) * (w.radius + 15);
      ship.vx = (dx / dist) * Math.max(60, sp * 0.4);
      ship.vy = (dy / dist) * Math.max(60, sp * 0.4);
    }
  });
  if (ship.thrusting) emitExhaust(game.fx, ship);
  updateHazards(game, sys, dt);
  scanFeatures(game, sys, game.scanner);
  const reached = updateScan(game.scanner, sys.worlds, pos, dt);
  reached.forEach((i) => { revealWorld(game, sys, sys.worlds[i]); emitBurst(game.fx, pos[i].x, pos[i].y - sys.worlds[i].radius, 'scan', 18); });
  if (game.sparks) { emitBurst(game.fx, game.sparks.x, game.sparks.y, game.sparks.kind, game.sparks.kind === 'hit' ? 30 : 60); game.sparks = null; }
  updateParticles(game.fx, dt);
  checkEnd(game);
}

export { warpCost };
