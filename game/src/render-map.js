// The cluster chart: plan warps against fuel range, read the signal cones, retrace the route.
import { VIEW, GALAXY, PALETTE, FONT, MONO, RULES } from './config.js';
import { warpCost, canWarp, fuelRange, signalCones, beaconKnown, reachableCount } from './star-map.js';
import { panel, drawLogPanel } from './hud.js';
import { questList } from './quests.js';
import { hexA } from './render-space.js';
import { createRng } from './rng.js';

const AREA = { x: 18, y: 84, w: 960, h: 620 };
let dust = null;

export function chartTransform() {
  const s = Math.min(AREA.w / GALAXY.width, AREA.h / GALAXY.height);
  const ox = AREA.x + (AREA.w - GALAXY.width * s) / 2;
  const oy = AREA.y + (AREA.h - GALAXY.height * s) / 2;
  return { s, ox, oy, toScreen: (x, y) => ({ x: ox + x * s, y: oy + y * s }), toChart: (x, y) => ({ x: (x - ox) / s, y: (y - oy) / s }) };
}

function drawChartBackdrop(ctx) {
  if (!dust) {
    const rng = createRng(4242);
    dust = [];
    for (let i = 0; i < 260; i += 1) dust.push({ x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height), r: rng.range(0.4, 1.4), a: rng.range(0.2, 0.8) });
    for (let i = 0; i < 16; i += 1) dust.push({ cloud: true, x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height), r: rng.range(120, 300), hue: rng.pick([200, 280, 320, 180]) });
  }
  ctx.fillStyle = '#050812'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  dust.filter((d) => d.cloud).forEach((d) => {
    const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
    g.addColorStop(0, `hsla(${d.hue}, 70%, 50%, 0.09)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(d.x - d.r, d.y - d.r, d.r * 2, d.r * 2);
  });
  ctx.restore();
  dust.filter((d) => !d.cloud).forEach((d) => { ctx.globalAlpha = d.a; ctx.fillStyle = '#dfefff'; ctx.fillRect(d.x, d.y, d.r, d.r); });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(100, 180, 255, 0.07)'; ctx.lineWidth = 1;
  for (let x = AREA.x; x <= AREA.x + AREA.w; x += 60) { ctx.beginPath(); ctx.moveTo(x, AREA.y); ctx.lineTo(x, AREA.y + AREA.h); ctx.stroke(); }
  for (let y = AREA.y; y <= AREA.y + AREA.h; y += 60) { ctx.beginPath(); ctx.moveTo(AREA.x, y); ctx.lineTo(AREA.x + AREA.w, y); ctx.stroke(); }
}

export function drawStarChart(ctx, game, time) {
  const T = chartTransform();
  const systems = game.galaxy.systems;
  const here = systems[game.systemId];
  drawChartBackdrop(ctx);

  // signal cones from decoded relays
  signalCones(game).forEach((c) => {
    const p = T.toScreen(c.x, c.y);
    const len = 2600 * T.s;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, len);
    g.addColorStop(0, 'rgba(214, 166, 255, 0.32)'); g.addColorStop(1, 'rgba(214, 166, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, len, c.angle - c.width / 2, c.angle + c.width / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(214, 166, 255, 0.55)'; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(c.angle) * len, p.y + Math.sin(c.angle) * len); ctx.stroke();
    ctx.setLineDash([]);
  });

  // fuel range
  const hp = T.toScreen(here.x, here.y);
  const rr = fuelRange(game.fuel - 1) * T.s;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 179, 71, 0.08)';
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.85)'; ctx.lineWidth = 2; ctx.setLineDash([10, 7]);
  ctx.beginPath(); ctx.arc(hp.x, hp.y, Math.max(0, rr), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `800 14px ${FONT}`; ctx.fillStyle = PALETTE.fuel; ctx.textAlign = 'center';
  ctx.fillText('FUEL RANGE', hp.x, Math.max(96, hp.y - rr - 8));
  ctx.restore();

  // the route flown so far
  ctx.strokeStyle = 'rgba(255, 200, 87, 0.9)'; ctx.lineWidth = 3;
  ctx.beginPath();
  game.route.forEach((id, i) => { const p = T.toScreen(systems[id].x, systems[id].y); if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.stroke();

  // planned jump
  const target = game.mapTarget != null ? systems[game.mapTarget] : (game.mapHover != null ? systems[game.mapHover] : null);
  if (target && target.id !== here.id) {
    const check = canWarp(game, target);
    const tp = T.toScreen(target.x, target.y);
    ctx.strokeStyle = check.ok ? '#6dffb0' : PALETTE.warn; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -time * 40;
    ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(tp.x, tp.y); ctx.stroke(); ctx.setLineDash([]);
    const cost = warpCost(here, target);
    const mx = hp.x + (tp.x - hp.x) * 0.6; const my = hp.y + (tp.y - hp.y) * 0.6 - 18;
    const label = `${cost.fuel} FUEL \u00B7 ${cost.days} DAYS`;
    ctx.font = `800 16px ${MONO}`;
    const lw = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(5,10,20,0.9)'; ctx.fillRect(mx - lw / 2, my - 30, lw, 26);
    ctx.strokeStyle = check.ok ? '#6dffb0' : PALETTE.warn; ctx.lineWidth = 1.5; ctx.strokeRect(mx - lw / 2, my - 30, lw, 26);
    ctx.fillStyle = check.ok ? '#6dffb0' : PALETTE.warn; ctx.textAlign = 'center';
    ctx.fillText(label, mx, my - 11);
  }

  // systems
  const known = beaconKnown(game);
  systems.forEach((s) => {
    const p = T.toScreen(s.x, s.y);
    const isGoal = s.beaconSystem && known;
    const size = 4 + s.star.size / 40;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 3.5);
    glow.addColorStop(0, hexA(s.star.corona, 0.7)); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, size * 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = s.star.color; ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.fill();
    if (s.visited) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, size + 5, 0, Math.PI * 2); ctx.stroke(); }
    if (s.hasStation) { ctx.fillStyle = '#7fd8ff'; ctx.fillRect(p.x + size + 3, p.y - size - 8, 7, 7); }
    if (s.cache && !s.cacheTaken) {
      ctx.save(); ctx.translate(p.x - size - 10, p.y - size - 6); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = PALETTE.fuel; ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
      ctx.font = `800 12px ${FONT}`; ctx.fillStyle = PALETTE.fuel; ctx.textAlign = 'center';
      ctx.fillText('FUEL CACHE', p.x, p.y - size - 16);
    }
    if (s.features && s.visited) {
      const marks = [s.features.storm && 'storm', s.features.belt && 'belt', s.features.derelict && !s.features.derelict.salvaged && 'wreck'].filter(Boolean);
      if (marks.length) { ctx.font = `600 10px ${FONT}`; ctx.fillStyle = 'rgba(255,138,122,0.85)'; ctx.textAlign = 'center'; ctx.fillText(marks.join(' / '), p.x, p.y + size + 31); }
    }
    if (s.relaySystem && s.visited && s.worlds.some((w) => w.relay && w.scanned)) {
      ctx.strokeStyle = PALETTE.data; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(p.x, p.y - size - 12); ctx.lineTo(p.x + 6, p.y - size - 6); ctx.lineTo(p.x, p.y - size); ctx.lineTo(p.x - 6, p.y - size - 6); ctx.closePath(); ctx.stroke();
    }
    if (isGoal) {
      const pulse = 14 + 6 * Math.sin(time * 3);
      ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = `${s.id === here.id || isGoal ? 800 : 600} ${s.id === here.id || isGoal ? 15 : 12}px ${FONT}`;
    ctx.fillStyle = isGoal ? '#fff3a0' : s.id === here.id ? '#ffffff' : s.visited ? '#cfe3f5' : 'rgba(170,190,215,0.7)';
    ctx.fillText(isGoal ? `${s.name.toUpperCase()} \u2014 LANTERN` : s.name, p.x, p.y + size + 18);
  });

  // the Moth's marker
  ctx.save(); ctx.translate(hp.x, hp.y - 24);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.closePath(); ctx.fill();
  ctx.restore();

  drawChartPanel(ctx, game, target);
}

/** The voyage's goals, with progress: the chart shows what is left to do, not just where to go. */
function drawQuestPanel(ctx, game, x, y, w, h) {
  panel(ctx, x, y, w, h, 'QUESTS');
  const quests = questList(game);
  let cy = y + 56;
  quests.forEach((q) => {
    ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillStyle = q.done ? '#6dffb0' : '#ffffff';
    ctx.fillText(q.done ? '\u2713' : '\u25CB', x + 16, cy);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = q.done ? '#b8ffcf' : '#e8f3ff';
    ctx.fillText(q.label, x + 40, cy);
    ctx.font = `600 12px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(q.progress, x + 40, cy + 16);
    cy += 34;
  });
}

function drawChartPanel(ctx, game, target) {
  const systems = game.galaxy.systems;
  const here = systems[game.systemId];
  ctx.textAlign = 'left';
  ctx.font = `900 28px ${FONT}`; ctx.fillStyle = '#ffffff';
  ctx.fillText('DRIFT CLUSTER CHART', 26, 46);
  ctx.font = `700 15px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`Click a star to plot a warp  \u00B7  ENTER jump  \u00B7  M back to flight`, 26, 70);

  const x = 994; const w = 272;
  panel(ctx, x, 14, w, 236, 'WARP PLANNER');
  ctx.font = `800 13px ${FONT}`; ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('FUEL', x + 16, 68); ctx.fillText('DAY', x + 92, 68); ctx.fillText('IN RANGE', x + 186, 68);
  ctx.font = `800 24px ${MONO}`;
  ctx.fillStyle = PALETTE.fuel; ctx.fillText(`${Math.floor(game.fuel)}`, x + 16, 94);
  ctx.fillStyle = '#ffffff'; ctx.fillText(`${Math.floor(game.day)}`, x + 92, 94);
  ctx.font = `700 13px ${FONT}`; ctx.fillStyle = PALETTE.hudDim; ctx.fillText(`/${RULES.maxDays}`, x + 126, 94);
  ctx.font = `800 24px ${MONO}`;
  ctx.fillStyle = PALETTE.hull; ctx.fillText(`${reachableCount(game)}`, x + 186, 94);
  if (target && target.id !== here.id) {
    const check = canWarp(game, target);
    const cost = warpCost(here, target);
    ctx.font = `900 22px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.fillText(target.name.toUpperCase(), x + 16, 132);
    ctx.font = `600 14px ${FONT}`; ctx.fillStyle = '#c9d8ea';
    ctx.fillText(`${target.star.kind} \u00B7 ${target.visited ? `${target.worlds.length} worlds known` : 'unexplored'}`, x + 16, 154);
    ctx.fillText(target.hasStation ? 'Station: fuel, repair, trade' : 'No station on record', x + 16, 174);
    if (target.cache && !target.cacheTaken) { ctx.font = `800 14px ${FONT}`; ctx.fillStyle = PALETTE.fuel; ctx.fillText('Wreck log: fuel cache +30', x + 16, 220); }
    ctx.font = `800 16px ${MONO}`;
    ctx.fillStyle = PALETTE.fuel; ctx.fillText(`-${cost.fuel} fuel`, x + 16, 202);
    ctx.fillStyle = '#ffffff'; ctx.fillText(`+${cost.days} days`, x + 140, 202);
    ctx.font = `900 16px ${FONT}`;
    ctx.fillStyle = check.ok ? '#6dffb0' : PALETTE.warn;
    ctx.fillText(check.ok ? '\u25B6 ENTER: ENGAGE WARP' : `\u2716 ${check.why.toUpperCase()}`, x + 16, 244);
  } else {
    ctx.font = `600 15px ${FONT}`; ctx.fillStyle = '#c9d8ea';
    ['Gold line: route flown', 'Amber ring: fuel range', 'Violet cones: Lantern bearing', 'Blue square: station', 'Amber diamond: fuel cache'].forEach((t, i) => ctx.fillText(t, x + 16, 134 + i * 26));
  }
  drawQuestPanel(ctx, game, x, 262, w, 250);
  drawLogPanel(ctx, game, x, 524, w, 182);
}
