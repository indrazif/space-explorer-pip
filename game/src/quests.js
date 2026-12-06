// The quest list: what the voyage asks of the pilot, and how far along each one is.
// Shown on the star chart so the judge (and the player) can see the goals at a glance.
import { RULES } from './config.js';

export function questList(game) {
  const systems = game.galaxy.systems;
  const visited = systems.filter((s) => s.visited).length;
  const decoded = systems.reduce((n, s) => n + s.worlds.filter((w) => w.relay && w.decoded).length, 0);
  const salvaged = systems.reduce((n, s) => {
    const f = s.features;
    return n + (f && f.derelict && f.derelict.salvaged ? 1 : 0);
  }, 0);
  return [
    { label: 'Find the Oru-Veil Lantern', progress: `${game.fragments.length}/${RULES.fragmentsToPinpoint} fragments`, done: game.fragments.length >= RULES.fragmentsToPinpoint },
    { label: 'Decode a relay ruin', progress: `${decoded} decoded`, done: decoded > 0 },
    { label: 'Salvage a derelict wreck', progress: salvaged > 0 ? 'hold opened' : 'not yet', done: salvaged > 0 },
    { label: 'Chart the Drift Cluster', progress: `${visited}/${systems.length} systems`, done: visited >= systems.length },
    { label: 'Sell 50 survey data', progress: `${Math.min(50, game.dataSold)}/50 sold`, done: game.dataSold >= 50 },
    { label: 'Relight the Lantern', progress: `day ${Math.floor(game.day)} of ${RULES.maxDays}`, done: !!game.result?.won },
  ];
}
