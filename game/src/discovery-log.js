// The captain's log: every discovery, dated by day, newest first on screen.
export const LOG_KINDS = {
  world: '#9fe8ff',
  signal: '#d6a6ff',
  fuel: '#ffb347',
  trade: '#ffc857',
  danger: '#ff6b5a',
  warp: '#7fb4ff',
  beacon: '#fff3a0',
};

export function createLog() {
  return { entries: [], popups: [] };
}

export function addLogEntry(log, day, text, kind = 'world', popup = null) {
  log.entries.push({ day: Math.floor(day), text, kind });
  if (popup) log.popups.push({ title: popup.title, lines: popup.lines, kind, life: 4.5, max: 4.5 });
}

export function recentEntries(log, count) {
  return log.entries.slice(-count).reverse();
}

export function updatePopups(log, dt) {
  log.popups.forEach((p) => { p.life -= dt; });
  log.popups = log.popups.filter((p) => p.life > 0).slice(-2);
}
