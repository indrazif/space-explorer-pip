// Cockpit overlay in flight: resource gauges, day counter, objective, minimap and the captain's log.
import { VIEW, RULES, PALETTE, FONT, MONO, SHIP } from './config.js';
import { LOG_KINDS, recentEntries } from './discovery-log.js';
import { WORLD_KINDS } from './galaxy-gen.js';
import { worldPositions, currentSystem } from './game-state.js';
import { fuelMax } from './game-state.js';
import { shipSpeed } from './ship-physics.js';

export function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 12, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - 12); ctx.lineTo(x + w - 12, y + h);
  ctx.lineTo(x, y + h); ctx.lineTo(x, y + 12); ctx.closePath();
  ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = PALETTE.hud;
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 22);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(x + 14, y + 30, w - 28, 1);
  }
  ctx.restore();
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; } else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

function gauge(ctx, x, y, w, label, value, max, color, warnBelow) {
  const k = Math.max(0, Math.min(1, value / max));
  const low = value <= warnBelow;
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = low ? PALETTE.warn : color;
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.font = `800 20px ${MONO}`;
  ctx.fillText(`${Math.ceil(value)}`, x + w, y);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x, y + 7, w, 14);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, low ? '#ff3b30' : color); g.addColorStop(1, low ? '#ff9a8a' : '#ffffff');
  ctx.fillStyle = g;
  ctx.fillRect(x, y + 7, w * k, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  for (let i = 1; i < 10; i += 1) { ctx.beginPath(); ctx.moveTo(x + (w * i) / 10, y + 7); ctx.lineTo(x + (w * i) / 10, y + 21); ctx.stroke(); }
}

function stat(ctx, x, y, label, value, color) {
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(label, x, y);
  ctx.font = `800 22px ${MONO}`;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y + 24);
}

export function drawStatusPanel(ctx, game) {
  const sys = currentSystem(game);
  panel(ctx, 14, 14, 340, 196, null);
  ctx.textAlign = 'left';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('SURVEY SKIFF MOTH', 30, 38);
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sys.title.toUpperCase(), 30, 64);
  gauge(ctx, 30, 94, 306, 'FUEL', game.fuel, fuelMax(game), PALETTE.fuel, 20);
  gauge(ctx, 30, 136, 306, 'HULL', game.hull, RULES.hullMax, PALETTE.hull, 30);
  stat(ctx, 30, 178, 'CREDITS', `${game.credits}`, PALETTE.gold);
  stat(ctx, 140, 178, 'DATA', `${game.data}`, PALETTE.data);
  stat(ctx, 228, 178, 'WORLDS', `${game.worldsScanned}`, PALETTE.hud);
}

export function drawObjective(ctx, game) {
  const w = 430; const x = VIEW.width / 2 - w / 2 - 60;
  panel(ctx, x, 14, w, 62, null);
  const left = RULES.maxDays - Math.floor(game.day);
  ctx.textAlign = 'left';
  ctx.font = `900 30px ${MONO}`;
  ctx.fillStyle = left <= 10 ? PALETTE.warn : '#ffffff';
  ctx.fillText(`DAY ${Math.floor(game.day)}`, x + 16, 56);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`/ ${RULES.maxDays}`, x + 150, 56);
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('FIND THE ORU-VEIL LANTERN', x + 200, 38);
  ctx.fillStyle = PALETTE.data;
  const n = game.fragments.length;
  ctx.fillText(`Signal fragments ${'\u25C6'.repeat(n)}${'\u25C7'.repeat(Math.max(0, RULES.fragmentsToPinpoint - n))}  ${n}/${RULES.fragmentsToPinpoint}`, x + 200, 60);
}

export function drawMinimap(ctx, game) {
  const sys = currentSystem(game);
  const x = VIEW.width - 254; const y = 14; const s = 240;
  panel(ctx, x, y, s, s, `SYSTEM  ${sys.name.toUpperCase()}`);
  const cx = x + s / 2; const cy = y + s / 2 + 14;
  const scale = (s / 2 - 18) / 2400;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 34, s - 8, s - 38); ctx.clip();
  ctx.strokeStyle = 'rgba(140,220,255,0.18)'; ctx.lineWidth = 1;
  sys.worlds.forEach((w) => { ctx.beginPath(); ctx.ellipse(cx, cy, w.orbit * scale, w.orbit * 0.82 * scale, 0, 0, Math.PI * 2); ctx.stroke(); });
  ctx.fillStyle = sys.star.color;
  ctx.shadowColor = sys.star.corona; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  const pos = worldPositions(sys, game.time);
  sys.worlds.forEach((w, i) => {
    const px = cx + pos[i].x * scale; const py = cy + pos[i].y * scale;
    ctx.fillStyle = w.scanned ? WORLD_KINDS[w.kind].glow : '#5c6b80';
    ctx.beginPath(); ctx.arc(px, py, w.kind === 'gas' ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (w.relay && w.scanned && !w.decoded) { ctx.strokeStyle = PALETTE.data; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.stroke(); }
    if (w.station) { ctx.fillStyle = '#ffffff'; ctx.fillRect(px + 5, py - 7, 4, 4); }
  });
  const sx = cx + game.ship.x * scale; const sy = cy + game.ship.y * scale;
  ctx.translate(sx, sy); ctx.rotate(game.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -5); ctx.lineTo(-3, 0); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawLogPanel(ctx, game, x = VIEW.width - 304, y = 266, w = 290, h = 300) {
  panel(ctx, x, y, w, h, "CAPTAIN'S LOG");
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y + 34, w, h - 40); ctx.clip();
  let cy = y + 56;
  const entries = recentEntries(game.log, 9);
  entries.forEach((e, i) => {
    ctx.font = `600 14px ${FONT}`;
    const lines = wrapText(ctx, e.text, w - 82);
    if (cy + (lines.length - 1) * 18 > y + h - 12) { cy = Infinity; return; }
    ctx.globalAlpha = i === 0 ? 1 : Math.max(0.45, 1 - i * 0.09);
    ctx.fillStyle = LOG_KINDS[e.kind] || PALETTE.hud;
    ctx.beginPath(); ctx.arc(x + 18, cy - 5, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = `800 13px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`D${String(e.day).padStart(2, '0')}`, x + 28, cy);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = i === 0 ? '#ffffff' : '#e8f3ff';
    lines.forEach((ln) => { ctx.fillText(ln, x + 66, cy); cy += 18; });
    cy += 7;
  });
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawFlightReadout(ctx, game) {
  const sp = shipSpeed(game.ship);
  panel(ctx, 14, VIEW.height - 82, 340, 68, null);
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('VELOCITY', 30, VIEW.height - 58);
  ctx.font = `800 22px ${MONO}`;
  ctx.fillStyle = sp > SHIP.landSpeed ? PALETTE.fuel : PALETTE.hull;
  ctx.fillText(`${Math.round(sp)} m/s`, 30, VIEW.height - 32);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = '#c9d8ea';
  ctx.fillText('W thrust  A/D turn  S brake', 160, VIEW.height - 56);
  ctx.fillText('SPACE scan  L land  M chart', 160, VIEW.height - 34);
}

/** A red strip under the objective while a hazard is biting: storm drain or a dented hull. */
export function drawHazardAlert(ctx, game) {
  const f = currentSystem(game).features;
  const storm = f && f.storm && f.storm.inside;
  if (!storm) return;
  ctx.save();
  ctx.fillStyle = 'rgba(80, 10, 10, 0.8)'; ctx.fillRect(366, 84, 428, 30);
  ctx.strokeStyle = PALETTE.warn; ctx.lineWidth = 1.5; ctx.strokeRect(366, 84, 428, 30);
  ctx.font = `800 15px ${FONT}`; ctx.fillStyle = PALETTE.warn; ctx.textAlign = 'center';
  ctx.fillText('ION STORM  -  tanks bleeding, scan range halved', 580, 104);
  ctx.restore();
}

export function drawFlightHud(ctx, game) {
  drawStatusPanel(ctx, game);
  drawHazardAlert(ctx, game);
  drawObjective(ctx, game);
  drawMinimap(ctx, game);
  drawLogPanel(ctx, game);
  drawFlightReadout(ctx, game);
}
