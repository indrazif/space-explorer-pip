// The scan pulse: a ring that sweeps out from the ship and answers each world it touches.
import { SCAN } from './config.js';
import { WORLD_KINDS } from './galaxy-gen.js';

export function createScanner() {
  return { active: false, radius: 0, originX: 0, originY: 0, cooldown: 0, touched: new Set(), echoes: [] };
}

export function canScan(scanner, fuel) {
  return !scanner.active && scanner.cooldown <= 0 && fuel >= SCAN.fuelCost;
}

export function startScan(scanner, ship, range = SCAN.range) {
  scanner.active = true;
  scanner.range = range;
  scanner.radius = 0;
  scanner.originX = ship.x;
  scanner.originY = ship.y;
  scanner.cooldown = SCAN.cooldown;
  scanner.touched = new Set();
}

/** Grow the pulse; returns the worlds it reached this step (first touch only). */
export function updateScan(scanner, worlds, positions, dt) {
  scanner.cooldown = Math.max(0, scanner.cooldown - dt);
  scanner.echoes = scanner.echoes.filter((e) => (e.life -= dt) > 0);
  if (!scanner.active) return [];
  scanner.radius += SCAN.speed * dt;
  const reached = [];
  worlds.forEach((w, i) => {
    if (scanner.touched.has(i)) return;
    const p = positions[i];
    const d = Math.hypot(p.x - scanner.originX, p.y - scanner.originY);
    if (d - w.radius <= scanner.radius) {
      scanner.touched.add(i);
      reached.push(i);
      scanner.echoes.push({ x: p.x, y: p.y, r: w.radius, life: 1.6, max: 1.6 });
    }
  });
  if (scanner.radius >= (scanner.range || SCAN.range)) scanner.active = false;
  return reached;
}

/** What the readout says about a world once scanned. */
export function describeWorld(world) {
  const def = WORLD_KINDS[world.kind];
  const lines = [def.label.toUpperCase()];
  if (world.beacon) lines.push('LANTERN SIGNAL: 100%');
  else if (world.relay) lines.push('Signal fragment detected');
  if (world.deposit > 0) lines.push(`Fuel source: ${world.deposit} u`);
  if (world.scrap > 0) lines.push(`Salvage: ${world.scrap} cr`);
  if (world.station) lines.push('Orbital station: fuel, repair, trade');
  lines.push(`Survey data: +${world.data}`);
  return lines;
}
