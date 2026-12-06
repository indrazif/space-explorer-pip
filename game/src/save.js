// Autosave: the voyage is written to localStorage whenever it changes (warp, landing,
// new day) so a closed tab does not lose the run. The galaxy is seeded, so the save only
// needs the seed plus the mutable run state; loading rebuilds the same cluster and
// re-applies the saved progress. Best-run stats are kept separately for the title screen.
import { createGame } from './game-state.js';

const SAVE_KEY = 'lanternfall-save-v1';
const BEST_KEY = 'lanternfall-best-v1';

function toJSON(value) {
  return JSON.parse(JSON.stringify(value, (_k, v) => (v instanceof Set ? { __set: [...v] } : v)));
}

function fromJSON(value) {
  if (Array.isArray(value)) return value.map(fromJSON);
  if (value && typeof value === 'object') {
    if (Array.isArray(value.__set)) return new Set(value.__set);
    const out = {};
    Object.entries(value).forEach(([k, v]) => { out[k] = fromJSON(v); });
    return out;
  }
  return value;
}

export function saveGame(game) {
  try {
    if (game.result) { clearSave(); return; }
    const snap = toJSON(game);
    delete snap.fx;
    localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
  } catch { /* storage unavailable: the run still plays */ }
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const snap = fromJSON(JSON.parse(raw));
    const game = createGame(snap.seed);
    // Re-apply the saved run over the freshly built (identical, seeded) cluster.
    Object.assign(game, snap);
    game.mode = 'space';
    game.warp = null;
    game.readout = null;
    game.log.popups = [];
    return game;
  } catch { return null; }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function saveSummary() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return { day: Math.floor(s.day), system: s.galaxy.systems[s.systemId].name, fragments: s.fragments.length };
  } catch { return null; }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

export function recordBest(game) {
  try {
    const score = game.worldsScanned * 10 + game.dataSold * 2 + (game.result?.won ? 500 : 0);
    const prev = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    if (!prev || score > prev.score) {
      localStorage.setItem(BEST_KEY, JSON.stringify({ score, won: !!game.result?.won, day: Math.floor(game.day) }));
    }
  } catch { /* ignore */ }
}

export function readBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || 'null'); } catch { return null; }
}
