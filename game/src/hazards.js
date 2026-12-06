// Space between the worlds: debris belts that punish speed, ion storms that drain the tanks and
// blind the scanner, and drifting derelicts whose salvaged logs change where you jump next.
import { SHIP } from './config.js';
import { createRng } from './rng.js';
import { addLogEntry } from './discovery-log.js';
import { shipSpeed } from './ship-physics.js';
import { fuelMax } from './game-state.js';

const WRECK_NAMES = ['Hesper Quill', 'Saltglass', 'Old Tamsin', 'Neverwake', 'Brightfallow', 'Coil of Ash', 'Marrow Kite', 'Ninth Lamp'];

/** The captain each wreck sailed under, and the last line of their log. */
const WRECK_CREW = [
  { captain: 'Ilsa Verr', log: 'If you read this, the storm took our tanks. The cache is real — take it and go.' },
  { captain: 'Maro Kett', log: 'We charted the east lanes and found nothing but dark. Do not follow our wake.' },
  { captain: 'Sena Okafor', log: 'Tell the harbourmaster the beacon lied to us. The Lantern is further than the charts say.' },
  { captain: 'Dain Hull', log: 'Three days adrift. The crew sang to keep the dark out. The cargo is yours now.' },
  { captain: 'Petra Wren', log: 'We hid fuel where the surveyors never look. The log knows the place.' },
  { captain: 'Juno Ash', log: 'The storm ate our scanner first, then our nerve. Fly slow through the belt.' },
  { captain: 'Karel Doss', log: 'If the Lantern still burns, someone has to carry the light home. Make it you.' },
  { captain: 'Mira Solen', log: 'We were one jump from the beacon when the tanks gave out. Finish the route for us.' },
];

export const HAZARD = {
  rockHitSpeed: 90,        // hitting a rock faster than this dents the hull
  rockDamage: 0.06,        // hull per m/s of impact speed
  stormFuelDrain: 0.9,     // fuel per second inside an ion storm
  stormScanPenalty: 0.5,   // pulse range multiplier while inside a storm
  salvageRange: 120,
};

/** Grow the belts, storm and wreck of one system from the cluster seed: same seed, same sky. */
export function generateFeatures(galaxy, system) {
  const rng = createRng(galaxy.seed * 131 + system.id * 977 + 5);
  const features = { belt: null, storm: null, derelict: null };
  const orbits = system.worlds.map((w) => w.orbit).sort((a, b) => a - b);
  if (system.id !== galaxy.homeId && rng.chance(0.55) && orbits.length > 1) {
    const gap = rng.int(0, orbits.length - 2);
    const orbit = (orbits[gap] + orbits[gap + 1]) / 2;
    const rocks = [];
    for (let i = 0; i < 150; i += 1) {
      rocks.push({ a: rng.range(0, Math.PI * 2), dr: rng.range(-60, 60), size: rng.range(5, 19), spin: rng.range(-1, 1), seed: rng.int(1, 1e6), ice: rng.chance(0.25) });
    }
    features.belt = { orbit, rocks, scanned: false };
  }
  if (rng.chance(0.38)) {
    const a = rng.range(0, Math.PI * 2); const d = rng.range(900, 1900);
    features.storm = { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.82, r: rng.range(380, 560), hue: rng.pick([150, 280, 320]), seed: rng.int(1, 1e6), scanned: false, inside: false };
  }
  if (system.id === galaxy.homeId || rng.chance(0.5)) {
    const a = rng.range(0, Math.PI * 2); const d = rng.range(700, 1800);
    const wi = rng.int(0, WRECK_NAMES.length - 1);
    features.derelict = {
      x: Math.cos(a) * d, y: Math.sin(a) * d * 0.82, angle: rng.range(0, Math.PI * 2), spin: rng.range(-0.15, 0.15),
      name: WRECK_NAMES[wi], captain: WRECK_CREW[wi].captain, lastLog: WRECK_CREW[wi].log,
      fuel: rng.int(12, 24), credits: rng.int(30, 90), scanned: false, salvaged: false,
    };
  }
  return features;
}

export function systemFeatures(game, system) {
  if (!system.features) system.features = generateFeatures(game.galaxy, system);
  return system.features;
}

/** Where every rock of a belt sits now: the belt turns slowly with its orbit. */
export function beltRocks(belt, time) {
  return belt.rocks.map((r) => {
    const a = r.a + time * 0.02;
    const rad = belt.orbit + r.dr;
    return { x: Math.cos(a) * rad, y: Math.sin(a) * rad * 0.82, size: r.size, rock: r };
  });
}

export function derelictPosition(d, time) {
  return { x: d.x + Math.sin(time * 0.1) * 30, y: d.y + Math.cos(time * 0.08) * 20, angle: d.angle + d.spin * time };
}

/** The scan pulse answers belts, storms and wrecks the same way it answers worlds. */
export function scanFeatures(game, system, scanner) {
  if (!scanner.active) return;
  const f = systemFeatures(game, system);
  const reach = scanner.radius;
  const ox = scanner.originX; const oy = scanner.originY;
  if (f.derelict && !f.derelict.scanned) {
    const p = derelictPosition(f.derelict, game.time);
    if (Math.hypot(p.x - ox, p.y - oy) <= reach) {
      f.derelict.scanned = true;
      game.data += 2;
      addLogEntry(game.log, game.day, `Derelict "${f.derelict.name}" adrift. Cargo reads warm.`, 'trade',
        { title: `DERELICT: ${f.derelict.name.toUpperCase()}`, lines: ['A dead survey ship, hold still sealed.', 'Fly close and slow to salvage.'] });
      scanner.echoes.push({ x: p.x, y: p.y, r: 40, life: 1.6, max: 1.6 });
    }
  }
  if (f.storm && !f.storm.scanned && Math.hypot(f.storm.x - ox, f.storm.y - oy) - f.storm.r <= reach) {
    f.storm.scanned = true;
    addLogEntry(game.log, game.day, 'Ion storm ahead: drains fuel, halves scan range.', 'danger');
  }
  if (f.belt && !f.belt.scanned && Math.abs(Math.hypot(ox, oy) - f.belt.orbit) <= reach) {
    f.belt.scanned = true;
    addLogEntry(game.log, game.day, 'Debris belt charted: cross it slow or lose hull.', 'danger');
  }
}

/** Hazards bite and wrecks give: called every flight step after the ship moves. */
export function updateHazards(game, system, dt) {
  const f = systemFeatures(game, system);
  const ship = game.ship;
  const sp = shipSpeed(ship);
  if (f.belt && Math.abs(Math.hypot(ship.x, ship.y / 0.82) - f.belt.orbit) < 90) {
    for (const r of beltRocks(f.belt, game.time)) {
      const dx = ship.x - r.x; const dy = ship.y - r.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < r.size + 12) {
        if (sp > HAZARD.rockHitSpeed) {
          game.hull -= sp * HAZARD.rockDamage;
          game.shake = 1;
          game.sparks = { x: ship.x, y: ship.y, kind: 'hit' };
          if (!f.belt.hitLogged) { f.belt.hitLogged = true; addLogEntry(game.log, game.day, 'Rock strike in the belt! Hull dented.', 'danger'); }
        }
        ship.vx = (dx / d) * Math.max(50, sp * 0.45); ship.vy = (dy / d) * Math.max(50, sp * 0.45);
        ship.x = r.x + (dx / d) * (r.size + 13); ship.y = r.y + (dy / d) * (r.size + 13);
        break;
      }
    }
  }
  if (f.storm) {
    const inside = Math.hypot(ship.x - f.storm.x, ship.y - f.storm.y) < f.storm.r;
    if (inside) {
      // Storm Shielding halves the drain.
      const drain = HAZARD.stormFuelDrain * (game.upgrades && game.upgrades.shield ? 0.5 : 1);
      game.fuel = Math.max(0, game.fuel - drain * dt);
      if (!f.storm.inside) addLogEntry(game.log, game.day, 'Inside the ion storm: tanks bleeding.', 'danger');
    }
    f.storm.inside = inside;
  }
  const w = f.derelict;
  if (w && !w.salvaged) {
    const p = derelictPosition(w, game.time);
    if (Math.hypot(p.x - ship.x, p.y - ship.y) < HAZARD.salvageRange && sp < SHIP.landSpeed) salvageDerelict(game, system, w);
  }
}

/** Empty a wreck's hold: fuel and credits now, and its log points at a fuel-rich system on the chart. */
export function salvageDerelict(game, system, wreck) {
  wreck.salvaged = true;
  wreck.scanned = true;
  game.fuel = Math.min(fuelMax(game), game.fuel + wreck.fuel);
  game.credits += wreck.credits;
  const tip = pickCacheSystem(game, system);
  game.sparks = { x: game.ship.x, y: game.ship.y, kind: 'salvage' };
  // The wreck's last log arrives as a live transmission from its captain.
  game.transmission = {
    from: `CAPT. ${wreck.captain.toUpperCase()}  \u00B7  ${wreck.name.toUpperCase()} (LAST LOG)`,
    lines: [wreck.lastLog, tip ? `Its log marks a fuel cache at ${tip.name}.` : 'No cache marked. The hold is yours.'],
    life: 9, max: 9,
  };
  if (tip) {
    tip.cache = true;
    addLogEntry(game.log, game.day, `Salvaged ${wreck.name}: +${wreck.fuel} fuel. Its log marks a cache at ${tip.name}.`, 'fuel',
      { title: 'SALVAGE: HOLD OPENED', lines: [`+${wreck.fuel} fuel, +${wreck.credits} cr`, `Wreck log marks a fuel cache at ${tip.name}.`] });
  } else {
    addLogEntry(game.log, game.day, `Salvaged ${wreck.name}: +${wreck.fuel} fuel, +${wreck.credits} cr.`, 'fuel',
      { title: 'SALVAGE: HOLD OPENED', lines: [`+${wreck.fuel} fuel, +${wreck.credits} cr`] });
  }
}

function pickCacheSystem(game, here) {
  const rng = createRng(game.galaxy.seed * 7 + here.id * 13 + 1);
  const options = game.galaxy.systems.filter((s) => !s.visited && !s.cache && s.id !== game.galaxy.beaconId);
  if (!options.length) return null;
  options.sort((a, b) => Math.hypot(a.x - here.x, a.y - here.y) - Math.hypot(b.x - here.x, b.y - here.y));
  return options[Math.min(options.length - 1, rng.int(0, 2))];
}

/** Arriving where a wreck's log pointed: the cache tops the tanks. */
export function claimCache(game, system) {
  if (!system.cache || system.cacheTaken) return;
  system.cacheTaken = true;
  game.fuel = Math.min(fuelMax(game), game.fuel + 30);
  addLogEntry(game.log, game.day, `Fuel cache found at ${system.name}: +30 fuel.`, 'fuel',
    { title: 'FUEL CACHE RECOVERED', lines: ['The wreck log was true.', '+30 fuel'] });
}
