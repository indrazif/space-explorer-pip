// Screens and overlays that sit above the world: title, discovery cards, scan readout, warp, voyage summary.
import { VIEW, PALETTE, FONT, MONO, GALAXY, RULES } from './config.js';
import { LOG_KINDS } from './discovery-log.js';
import { panel, wrapText } from './hud.js';
import { landingCandidate, currentSystem } from './game-state.js';
import { WORLD_KINDS } from './galaxy-gen.js';
import { drawShip, makeCamera, hexA } from './render-space.js';

export function drawDiscoveryPopups(ctx, game) {
  game.log.popups.forEach((p, i) => {
    const t = p.max - p.life;
    const appear = Math.min(1, t / 0.25);
    const fade = Math.min(1, p.life / 0.6);
    const w = 470; const h = 104;
    const x = 372; const y = 96 + i * 116 - (1 - appear) * 30;
    ctx.save();
    ctx.globalAlpha = appear * fade;
    const color = LOG_KINDS[p.kind] || PALETTE.hud;
    ctx.fillStyle = 'rgba(6, 12, 26, 0.9)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, 8, h);
    ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText('NEW DISCOVERY', x + 24, y + 24);
    ctx.font = `900 24px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.fillText(p.title, x + 24, y + 54);
    ctx.font = `600 15px ${FONT}`; ctx.fillStyle = '#d6e6f7';
    p.lines.forEach((ln, k) => ctx.fillText(ln, x + 24, y + 76 + k * 19));
    ctx.restore();
  });
}

export function drawScanReadout(ctx, game) {
  const r = game.readout;
  if (!r) return;
  const x = VIEW.width - 304; const w = 290; const h = 40 + Math.min(4, r.lines.length) * 22; const y = VIEW.height - 14 - h;
  ctx.save();
  ctx.globalAlpha = Math.min(1, r.life / 0.5);
  panel(ctx, x, y, w, h, `SCAN \u2022 ${r.name.toUpperCase()}`);
  ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'left';
  r.lines.slice(0, 4).forEach((ln, i) => {
    ctx.fillStyle = i === 0 ? '#6fffe8' : '#e3efff';
    ctx.fillText(ln, x + 16, y + 52 + i * 22);
  });
  ctx.restore();
}

export function drawLandingPrompt(ctx, game, time) {
  const c = landingCandidate(game);
  if (!c) return;
  const def = WORLD_KINDS[c.world.kind];
  const text = c.slow ? `[L] ${def.land ? 'LAND ON' : 'SKIM'} ${c.world.name.toUpperCase()}` : 'TOO FAST TO LAND \u2014 brake with [S]';
  ctx.font = `900 22px ${FONT}`;
  const w = ctx.measureText(text).width + 40;
  const x = VIEW.width / 2 - w / 2 - 60; const y = VIEW.height - 64;
  ctx.fillStyle = 'rgba(6,12,26,0.88)'; ctx.fillRect(x, y, w, 44);
  ctx.strokeStyle = c.slow ? '#6dffb0' : PALETTE.fuel; ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 6);
  ctx.strokeRect(x, y, w, 44);
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.slow ? '#6dffb0' : PALETTE.fuel; ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + 30);
}

export function drawWarpTunnel(ctx, game, time) {
  const k = game.warp.t;
  ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2; const cy = VIEW.height / 2;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 220; i += 1) {
    const a = (i * 2.399) % (Math.PI * 2);
    const base = ((i * 37) % 100) / 100;
    const d = ((base + k * 2.5 + time * 0.2) % 1);
    const r1 = 30 + d * d * 900; const r2 = r1 + 20 + d * 140;
    ctx.strokeStyle = `hsla(${190 + (i % 5) * 25}, 90%, 70%, ${d})`;
    ctx.lineWidth = 1 + d * 2.5;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
  }
  ctx.restore();
  const to = game.galaxy.systems[game.warp.to];
  ctx.textAlign = 'center'; ctx.font = `900 34px ${FONT}`; ctx.fillStyle = '#ffffff';
  ctx.fillText(`WARPING TO ${to.name.toUpperCase()}`, cx, cy - 40);
  ctx.font = `700 18px ${MONO}`; ctx.fillStyle = PALETTE.fuel;
  ctx.fillText(`-${game.warp.cost.fuel} FUEL   +${game.warp.cost.days} DAYS`, cx, cy + 50);
}

/** A live transmission: a named voice from a wreck's last log, or a station hail. */
export function drawTransmission(ctx, game) {
  const t = game.transmission;
  if (!t) return;
  const x = 366; const y = 540; const w = 548;
  const lines = [];
  t.lines.forEach((ln) => { wrapText(ctx, ln, w - 48).forEach((l) => lines.push(l)); });
  const h = 62 + lines.length * 22;
  ctx.save();
  ctx.globalAlpha = Math.min(1, t.life / 1.2);
  ctx.fillStyle = 'rgba(6, 12, 26, 0.92)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.gold; ctx.fillRect(x, y, 8, h);
  ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`\u25C9 TRANSMISSION \u2014 ${t.from}`, x + 24, y + 26);
  ctx.font = `600 16px ${FONT}`; ctx.fillStyle = '#f2ecd8';
  lines.forEach((ln, i) => {
    const q = (i === 0 ? '\u201C' : '') + ln + (i === lines.length - 1 ? '\u201D' : '');
    ctx.fillText(q, x + 24, y + 52 + i * 22);
  });
  ctx.restore();
}

export function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `900 84px ${FONT}`;
  const g = ctx.createLinearGradient(0, 180, 0, 260);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = g; ctx.shadowColor = '#ff7b2e'; ctx.shadowBlur = 30;
  ctx.fillText('LANTERNFALL', VIEW.width / 2, 250);
  ctx.shadowBlur = 0;
  ctx.font = `700 22px ${FONT}`; ctx.fillStyle = PALETTE.hud;
  ctx.fillText('A survey voyage across the Drift Cluster', VIEW.width / 2, 292);
  ctx.font = `500 18px ${FONT}`; ctx.fillStyle = '#d6e6f7';
  ['The Oru-Veil Lantern has gone dark. Without it, lost ships never find home.',
    `Scan worlds, decode relay ruins, and follow the signal before day ${RULES.maxDays}.`,
    'Every burn costs fuel. Every jump costs days. Choose your route.'].forEach((t, i) => ctx.fillText(t, VIEW.width / 2, 350 + i * 28));
  ctx.font = `800 24px ${FONT}`; ctx.fillStyle = PALETTE.gold;
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 490);
  ctx.globalAlpha = 1;
  if (game.continueSave) {
    ctx.font = `800 20px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.fillText(`[C] CONTINUE  \u2014  DAY ${game.continueSave.day}, ${game.continueSave.system.toUpperCase()}, ${game.continueSave.fragments}/3 FRAGMENTS`, VIEW.width / 2, 524);
  }
  const best = game.bestScore;
  if (best) {
    ctx.font = `600 16px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(`Best voyage: ${best.score} pts${best.won ? '  \u00B7  Lantern relit' : ''}  \u00B7  Day ${best.day}`, VIEW.width / 2, game.continueSave ? 592 : 540);
  }
  ctx.font = `600 16px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('W/\u2191 thrust \u00B7 A D/\u2190 \u2192 turn \u00B7 S brake \u00B7 SPACE scan \u00B7 L land \u00B7 M star chart \u00B7 1-9 surface actions', VIEW.width / 2, 560);
}

export function drawEndScreen(ctx, game, time) {
  const res = game.result;
  ctx.fillStyle = 'rgba(2, 4, 12, 0.8)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillStyle = res.won ? '#fff3a0' : PALETTE.warn;
  ctx.shadowColor = res.won ? '#ffb347' : '#ff2a2a'; ctx.shadowBlur = 24;
  ctx.fillText(res.won ? 'THE LANTERN BURNS AGAIN' : 'VOYAGE LOST', VIEW.width / 2, 92);
  ctx.shadowBlur = 0;
  ctx.font = `600 19px ${FONT}`; ctx.fillStyle = '#d6e6f7';
  ctx.fillText(res.reason, VIEW.width / 2, 126);

  // the voyage traced on a small chart
  const mx = 60; const my = 160; const mw = 700; const mh = 400;
  panel(ctx, mx, my, mw, mh, 'ROUTE OF THE MOTH');
  const s = Math.min((mw - 40) / GALAXY.width, (mh - 60) / GALAXY.height);
  const ox = mx + 20; const oy = my + 46;
  const sys = game.galaxy.systems;
  sys.forEach((st) => {
    ctx.fillStyle = st.visited ? st.star.color : 'rgba(150,170,200,0.35)';
    ctx.beginPath(); ctx.arc(ox + st.x * s, oy + st.y * s, st.visited ? 5 : 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
  ctx.beginPath();
  game.route.forEach((id, i) => { const p = sys[id]; if (i === 0) ctx.moveTo(ox + p.x * s, oy + p.y * s); else ctx.lineTo(ox + p.x * s, oy + p.y * s); });
  ctx.stroke();
  const goal = sys[game.galaxy.beaconId];
  ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + goal.x * s, oy + goal.y * s, 11 + 3 * Math.sin(time * 3), 0, Math.PI * 2); ctx.stroke();
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#fff3a0';
  ctx.fillText('ORU-VEIL', ox + goal.x * s, oy + goal.y * s + 28);

  const stats = [
    ['DAYS', `${res.day} / ${RULES.maxDays}`, '#ffffff'],
    ['SYSTEMS VISITED', `${sys.filter((x) => x.visited).length}`, PALETTE.hud],
    ['WORLDS SCANNED', `${game.worldsScanned}`, PALETTE.hud],
    ['SIGNAL FRAGMENTS', `${game.fragments.length} / ${RULES.fragmentsToPinpoint}`, PALETTE.data],
    ['DATA SOLD', `${game.dataSold}`, PALETTE.data],
    ['CREDITS', `${game.credits}`, PALETTE.gold],
    ['FUEL LEFT', `${Math.floor(game.fuel)}`, PALETTE.fuel],
  ];
  panel(ctx, 790, 160, 430, 400, 'VOYAGE SUMMARY');
  stats.forEach(([k, v, c], i) => {
    ctx.textAlign = 'left'; ctx.font = `700 16px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(k, 812, 224 + i * 46);
    ctx.textAlign = 'right'; ctx.font = `900 26px ${MONO}`; ctx.fillStyle = c;
    ctx.fillText(v, 1198, 226 + i * 46);
  });
  const score = game.worldsScanned * 10 + game.dataSold * 2 + (res.won ? 500 + (RULES.maxDays - res.day) * 15 : 0);
  ctx.textAlign = 'center';
  ctx.font = `900 30px ${FONT}`; ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`SURVEY SCORE ${score}`, VIEW.width / 2, 612);
  ctx.font = `700 18px ${FONT}`; ctx.fillStyle = PALETTE.hud;
  ctx.fillText('Press ENTER for a new cluster', VIEW.width / 2, 650);
}

export { currentSystem, hexA, drawShip, makeCamera };
