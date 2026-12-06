// Warp route planning on the cluster chart: what a jump costs, what is in reach,
// and what the gathered signal fragments say about where the Lantern lies.
import { RULES } from './config.js';
import { systemDistance } from './galaxy-gen.js';

export function warpCost(from, to) {
  const d = systemDistance(from, to);
  return {
    distance: d,
    fuel: Math.ceil(d * RULES.warpFuelPerUnit),
    days: Math.max(1, Math.ceil(d / RULES.warpUnitsPerDay)),
  };
}

export function fuelRange(fuel) {
  return fuel / RULES.warpFuelPerUnit;
}

export function canWarp(game, target) {
  const here = game.galaxy.systems[game.systemId];
  if (!target || target.id === here.id) return { ok: false, why: 'Already here' };
  const cost = warpCost(here, target);
  // a jump must leave at least one unit in the tanks, or the Moth arrives stranded
  if (cost.fuel >= game.fuel) return { ok: false, why: `Need ${cost.fuel + 1} fuel`, cost };
  return { ok: true, cost };
}

/** The system nearest to a chart point, within `pick` map units. */
export function systemAt(galaxy, x, y, pick = 40) {
  let best = null;
  let bestD = pick;
  galaxy.systems.forEach((s) => {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { best = s; bestD = d; }
  });
  return best;
}

/**
 * Each fragment is a bearing cone from its relay toward the Lantern. With enough fragments
 * the beacon system is pinpointed; before that, the cones narrow the search.
 */
export function signalCones(game) {
  const width = Math.max(0.12, 0.55 - game.fragments.length * 0.12);
  return game.fragments.map((f) => ({ x: f.x, y: f.y, angle: f.angle, width }));
}

export function beaconKnown(game) {
  return game.fragments.length >= RULES.fragmentsToPinpoint;
}

/** Plain reach summary for the chart's side panel. */
export function reachableCount(game) {
  const here = game.galaxy.systems[game.systemId];
  return game.galaxy.systems.filter((s) => s.id !== here.id && warpCost(here, s).fuel < game.fuel).length;
}
