// Grows the Drift cluster: star systems, their worlds, what each world holds,
// the signal relays and the lost Oru-Veil Lantern far from home.
import { GALAXY } from './config.js';
import { createRng } from './rng.js';

const ONSETS = ['v', 'th', 'k', 'm', 's', 'dr', 'l', 'qu', 'r', 'b', 'z', 'ar', 'n', 'cael', 'or', 'ys', 'h', 'pell', 'tor', 'w'];
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ae', 'ei', 'y', 'ou'];
const CODAS = ['', 'n', 'r', 'th', 'l', 'x', 's', 'ra', 'ne', 'mir', 'dos', 'ka', 'vel'];
const STAR_TITLES = ['Reach', 'Hollow', 'Spindle', 'Veil', 'Cradle', 'Ember', 'Gate', 'Drift', 'Wake', 'Choir'];

/** What each world type looks like and what landing there can give. */
export const WORLD_KINDS = {
  ice:     { label: 'Ice world',      colors: ['#dff6ff', '#9cc9e8', '#5e86b8'], glow: '#9fe2ff', land: true,  data: 2, note: 'frozen volatiles: refuel by mining' },
  rock:    { label: 'Barren rock',    colors: ['#c9a27e', '#8a6648', '#4f3a2c'], glow: '#ffcf9e', land: true,  data: 1, note: 'mineral crust: scrap for credits' },
  ocean:   { label: 'Ocean world',    colors: ['#58d6c9', '#1f7fa8', '#123e6b'], glow: '#6fffe8', land: true,  data: 4, note: 'living seas: rich survey data' },
  lava:    { label: 'Magma world',    colors: ['#ffcf5a', '#ff5a2c', '#5a1410'], glow: '#ff7a3c', land: true,  data: 3, note: 'molten crystals: valuable, hull-scorching' },
  gas:     { label: 'Gas giant',      colors: ['#ffd9a8', '#d98b5f', '#7a4a6e'], glow: '#ffb38a', land: false, data: 2, note: 'skim the upper clouds for fuel' },
  jungle:  { label: 'Verdant world',  colors: ['#b6f27a', '#3ea85b', '#1d4d3f'], glow: '#a6ff9a', land: true,  data: 5, note: 'dense biosphere: best survey data' },
  ruin:    { label: 'Relay ruin',     colors: ['#e9d7ff', '#8f6cc9', '#3b2a63'], glow: '#d6a6ff', land: true,  data: 6, note: 'ancient relay: carries a signal fragment' },
};

function makeName(rng) {
  const parts = rng.int(2, 3);
  let name = '';
  for (let i = 0; i < parts; i += 1) name += rng.pick(ONSETS) + rng.pick(VOWELS);
  name += rng.pick(CODAS);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function uniqueName(rng, used) {
  for (let tries = 0; tries < 50; tries += 1) {
    const n = makeName(rng);
    if (n.length >= 4 && n.length <= 10 && !used.has(n)) { used.add(n); return n; }
  }
  const fallback = `Drift-${used.size}`;
  used.add(fallback);
  return fallback;
}

function placeSystems(rng) {
  const points = [{ x: 140, y: GALAXY.height * 0.55 }];
  let guard = 0;
  while (points.length < GALAXY.systems - 1 && guard < 5000) {
    guard += 1;
    const p = { x: rng.range(120, GALAXY.width - 260), y: rng.range(110, GALAXY.height - 110) };
    if (points.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > GALAXY.minGap)) points.push(p);
  }
  // The Lantern sits at the far edge so the journey must cross the cluster.
  points.push({ x: GALAXY.width - 120, y: rng.range(260, GALAXY.height - 260) });
  return points;
}

function makeWorld(rng, used, kind, orbit, index) {
  const def = WORLD_KINDS[kind];
  return {
    name: uniqueName(rng, used),
    kind,
    orbit,
    angle: rng.range(0, Math.PI * 2),
    spin: rng.range(0.012, 0.03) * (rng.chance(0.5) ? 1 : -1) / Math.sqrt(1 + index),
    radius: kind === 'gas' ? rng.range(150, 195) : rng.range(60, 92),
    rings: kind === 'gas' ? rng.chance(0.7) : rng.chance(0.12),
    bands: rng.int(3, 7),
    seed: rng.int(1, 1e9),
    data: def.data + rng.int(0, 2),
    deposit: kind === 'ice' ? rng.int(30, 55) : kind === 'gas' ? rng.int(20, 40) : 0,
    scrap: kind === 'rock' ? rng.int(25, 60) : kind === 'lava' ? rng.int(70, 130) : 0,
    scanned: false,
    visited: false,
    relay: kind === 'ruin',
    beacon: false,
    station: false,
  };
}

const COMMON_KINDS = ['ice', 'rock', 'rock', 'ocean', 'lava', 'gas', 'gas', 'jungle', 'ice'];
const STAR_TYPES = [
  { kind: 'amber dwarf', color: '#ffb35c', corona: '#ff7b2e', size: 150 },
  { kind: 'white sun', color: '#fff6dc', corona: '#ffd88a', size: 180 },
  { kind: 'blue giant', color: '#bfe4ff', corona: '#5aa8ff', size: 210 },
  { kind: 'red ember', color: '#ff7a5c', corona: '#d1304a', size: 135 },
  { kind: 'violet pulsar', color: '#f0d0ff', corona: '#a45cff', size: 120 },
];

export function generateGalaxy(seed) {
  const rng = createRng(seed);
  const used = new Set();
  const points = placeSystems(rng);
  const systems = points.map((p, id) => {
    const star = rng.pick(STAR_TYPES);
    const name = uniqueName(rng, used);
    const count = rng.int(3, 5);
    const worlds = [];
    let orbit = 520;
    for (let i = 0; i < count; i += 1) {
      worlds.push(makeWorld(rng, used, rng.pick(COMMON_KINDS), orbit, i));
      orbit += rng.range(340, 470);
    }
    return {
      id, x: p.x, y: p.y, name,
      title: `${name} ${rng.pick(STAR_TITLES)}`,
      star, worlds, visited: false, charted: false,
      hasStation: false,
    };
  });

  // Stations: a lifeline roughly every few jumps, always one at home.
  systems.forEach((s, i) => { if (i === 0 || rng.chance(0.38)) markStation(s, rng); });

  // Relay ruins: scattered across the middle of the cluster.
  const middle = systems.filter((s) => s.id !== 0 && s.id !== systems.length - 1)
    .sort((a, b) => a.x - b.x);
  const step = Math.floor(middle.length / GALAXY.relayCount);
  for (let r = 0; r < GALAXY.relayCount; r += 1) {
    const s = middle[Math.min(middle.length - 1, r * step + rng.int(0, step - 1))];
    const w = s.worlds[rng.int(0, s.worlds.length - 1)];
    Object.assign(w, makeWorld(rng, used, 'ruin', w.orbit, 1), { orbit: w.orbit });
    s.relaySystem = true;
  }

  // The beacon world.
  const goal = systems[systems.length - 1];
  const bw = goal.worlds[goal.worlds.length - 1];
  bw.beacon = true;
  bw.kind = 'ruin';
  bw.name = 'Oru-Veil';
  goal.beaconSystem = true;
  goal.title = `${goal.name} Lantern`;

  return { seed, systems, beaconId: goal.id, homeId: 0 };
}

function markStation(system, rng) {
  system.hasStation = true;
  const host = system.worlds[rng.int(0, Math.min(1, system.worlds.length - 1))];
  host.station = true;
}

export function systemDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Compass words used by signal fragments: a bearing from one system toward another. */
export function bearingWords(from, to) {
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const dirs = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const idx = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  return dirs[idx];
}
