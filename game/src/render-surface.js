// Touchdown view: a side-on landscape for each kind of world, the parked Moth, and the crew's options.
import { VIEW, PALETTE, FONT, MONO } from './config.js';
import { WORLD_KINDS } from './galaxy-gen.js';
import { createRng } from './rng.js';
import { currentSystem } from './game-state.js';
import { landedWorld, surfaceActions } from './surface.js';
import { panel, drawStatusPanel, drawLogPanel, drawObjective } from './hud.js';
import { hexA } from './render-space.js';

export const ACTION_BOX = { x: 880, y: 96, w: 386, row: 54 };

function ridge(ctx, rng, baseY, amp, color, rough) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, VIEW.height);
  let y = baseY;
  for (let x = 0; x <= VIEW.width + 20; x += 20) {
    y += rng.range(-rough, rough);
    y = Math.max(baseY - amp, Math.min(baseY + amp, y));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width, VIEW.height); ctx.closePath(); ctx.fill();
}

function drawSky(ctx, world, star, time) {
  const def = WORLD_KINDS[world.kind];
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height * 0.7);
  sky.addColorStop(0, '#050816');
  sky.addColorStop(0.55, hexA(def.colors[2], 1));
  sky.addColorStop(1, hexA(def.glow, 0.9));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const rng = createRng(world.seed + 3);
  for (let i = 0; i < 120; i += 1) {
    ctx.globalAlpha = rng.range(0.2, 0.9) * (1 - i / 160);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rng.range(0, VIEW.width), rng.range(0, VIEW.height * 0.4), 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  const sx = 520; const sy = 110;
  const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 170);
  g.addColorStop(0, star.color); g.addColorStop(0.2, hexA(star.corona, 0.5)); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 170, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
  drawSisterWorld(ctx, world, 720, 360 + Math.sin(time * 0.05) * 3, 190);
}

/** A huge ringed neighbour hanging over the horizon: the sky tells you where you are. */
function drawSisterWorld(ctx, world, x, y, r) {
  const rng = createRng(world.seed + 11);
  const hues = [rng.int(10, 50), rng.int(180, 220), rng.int(260, 300)];
  const hue = rng.pick(hues);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = `hsl(${hue}, 45%, 55%)`; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = `hsla(${hue + rng.int(-25, 25)}, ${rng.int(30, 60)}%, ${rng.int(35, 75)}%, 0.55)`;
    ctx.fillRect(x - r, y - r + rng.range(0, r * 2), r * 2, rng.range(6, 26));
  }
  const shade = ctx.createLinearGradient(x - r, y - r, x + r * 0.6, y + r * 0.6);
  shade.addColorStop(0, 'rgba(255,250,230,0.25)'); shade.addColorStop(0.45, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(5,5,20,0.85)');
  ctx.fillStyle = shade; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = `hsla(${hue}, 40%, 85%, 0.55)`; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.28, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `hsla(${hue}, 40%, 85%, 0.25)`; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.ellipse(x, y, r * 1.85, r * 0.33, -0.18, 0, Math.PI * 2); ctx.stroke();
}

function drawFeatures(ctx, world, rng, groundY, time) {
  const def = WORLD_KINDS[world.kind];
  if (world.kind === 'ice') {
    for (let i = 0; i < 9; i += 1) {
      const x = rng.range(20, 840); const h = rng.range(40, 130);
      ctx.fillStyle = hexA(def.colors[0], 0.9);
      ctx.beginPath(); ctx.moveTo(x - 14, groundY + 8); ctx.lineTo(x, groundY - h); ctx.lineTo(x + 14, groundY + 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.moveTo(x, groundY - h); ctx.lineTo(x + 5, groundY); ctx.lineTo(x + 14, groundY + 8); ctx.fill();
    }
  } else if (world.kind === 'lava') {
    ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 3; ctx.shadowColor = '#ff6a2a'; ctx.shadowBlur = 16;
    for (let i = 0; i < 7; i += 1) {
      ctx.beginPath(); let x = rng.range(0, 860); let y = groundY + rng.range(20, 160); ctx.moveTo(x, y);
      for (let k = 0; k < 7; k += 1) { x += rng.range(10, 40); y += rng.range(-10, 10); ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (world.kind === 'ocean') {
    ctx.fillStyle = hexA(def.colors[1], 0.9); ctx.fillRect(0, groundY + 40, VIEW.width, VIEW.height);
    ctx.strokeStyle = 'rgba(220,255,250,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) { const y = groundY + 60 + i * 22; ctx.beginPath(); for (let x = 0; x < VIEW.width; x += 16) ctx.lineTo(x, y + Math.sin(x / 40 + time * 2 + i) * 3); ctx.stroke(); }
  } else if (world.kind === 'jungle') {
    for (let i = 0; i < 16; i += 1) {
      const x = rng.range(0, 860); const h = rng.range(60, 160);
      ctx.strokeStyle = '#2a3d22'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, groundY + 10); ctx.quadraticCurveTo(x + 10, groundY - h / 2, x, groundY - h); ctx.stroke();
      ctx.fillStyle = hexA(rng.pick(def.colors), 0.95);
      ctx.beginPath(); ctx.ellipse(x, groundY - h, 34, 18, rng.range(-0.4, 0.4), 0, Math.PI * 2); ctx.fill();
    }
  } else if (world.kind === 'ruin') {
    for (let i = 0; i < 5; i += 1) {
      const x = 120 + i * 140 + rng.range(-20, 20); const h = rng.range(90, 200);
      ctx.fillStyle = '#2b2045'; ctx.fillRect(x, groundY - h, 34, h + 10);
      ctx.fillStyle = hexA(def.glow, 0.8); ctx.fillRect(x + 12, groundY - h + 14, 10, h - 30);
    }
    const bx = 470; const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    const beam = ctx.createLinearGradient(bx, groundY, bx, 0);
    beam.addColorStop(0, world.beacon ? `rgba(255,243,160,${0.5 + pulse * 0.4})` : `rgba(214,166,255,${0.4 + pulse * 0.3})`); beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam; ctx.fillRect(bx - 16, 0, 32, groundY);
  } else if (world.kind === 'rock') {
    for (let i = 0; i < 12; i += 1) {
      const x = rng.range(0, 860); const r = rng.range(8, 30);
      ctx.fillStyle = hexA(def.colors[2], 0.95); ctx.beginPath(); ctx.ellipse(x, groundY + 6, r * 1.4, r, 0, Math.PI, 0); ctx.fill();
    }
  }
  if (world.station) {
    const x = 640;
    ctx.fillStyle = '#c8d6e6'; ctx.beginPath(); ctx.arc(x, groundY, 60, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#7fb4d8'; ctx.beginPath(); ctx.arc(x + 100, groundY, 34, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffd36a';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(x - 40 + i * 18, groundY - 30, 8, 8);
    ctx.fillStyle = Math.sin(time * 5) > 0 ? '#ff5a5a' : '#6dffb0';
    ctx.beginPath(); ctx.arc(x, groundY - 64, 5, 0, Math.PI * 2); ctx.fill();
  }
}

/** The Moth parked on its landing struts, seen from the side. */
function drawLander(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#3a4a66'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-40, -20); ctx.lineTo(-56, 0); ctx.moveTo(40, -20); ctx.lineTo(56, 0); ctx.stroke();
  const hull = ctx.createLinearGradient(0, -70, 0, -14);
  hull.addColorStop(0, '#f4f8ff'); hull.addColorStop(1, '#6d7f9c');
  ctx.fillStyle = hull;
  ctx.beginPath(); ctx.moveTo(90, -36); ctx.lineTo(40, -60); ctx.lineTo(-70, -58); ctx.lineTo(-84, -30); ctx.lineTo(-60, -16); ctx.lineTo(60, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff9a3c'; ctx.fillRect(-70, -44, 120, 5);
  ctx.fillStyle = '#ffb64f'; ctx.beginPath(); ctx.ellipse(46, -46, 20, 9, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a4a66'; ctx.fillRect(-92, -54, 26, 18);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 4, 110, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawSurface(ctx, game, time) {
  const world = landedWorld(game);
  const sys = currentSystem(game);
  const def = WORLD_KINDS[world.kind];
  const rng = createRng(world.seed);
  drawSky(ctx, world, sys.star, time);
  const groundY = 520;
  ridge(ctx, rng, 400, 70, hexA(def.colors[2], 0.55), 18);
  ridge(ctx, rng, 460, 50, hexA(def.colors[2], 0.85), 14);
  if (world.kind === 'gas') {
    for (let i = 0; i < 6; i += 1) ridge(ctx, rng, 430 + i * 50, 30, hexA(def.colors[i % 3], 0.5 + i * 0.08), 10);
  } else {
    ridge(ctx, rng, groundY, 18, def.colors[1], 6);
    const floor = ctx.createLinearGradient(0, groundY, 0, VIEW.height);
    floor.addColorStop(0, 'rgba(0,0,0,0)'); floor.addColorStop(1, 'rgba(0,0,10,0.6)');
    ctx.fillStyle = floor; ctx.fillRect(0, groundY, VIEW.width, VIEW.height - groundY);
    for (let i = 0; i < 70; i += 1) {
      const y = groundY + 20 + rng.next() ** 1.5 * 190; const s = 2 + (y - groundY) / 22;
      ctx.fillStyle = hexA(rng.chance(0.5) ? def.colors[0] : def.colors[2], 0.55);
      ctx.beginPath(); ctx.ellipse(rng.range(0, VIEW.width), y, s * 1.6, s * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    // tracks from the landing struts
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(330, groundY + 16); ctx.lineTo(80, VIEW.height); ctx.moveTo(430, groundY + 16); ctx.lineTo(260, VIEW.height); ctx.stroke();
  }
  drawFeatures(ctx, world, rng, groundY, time);
  if (world.kind === 'gas') drawLander(ctx, 380, 470 + Math.sin(time * 2) * 6);
  else drawLander(ctx, 380, groundY + 14);

  drawStatusPanel(ctx, game);
  drawObjective(ctx, game);
  // site banner
  ctx.textAlign = 'left';
  ctx.font = `900 40px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 10;
  ctx.fillText(world.name.toUpperCase(), 24, 268);
  ctx.font = `700 18px ${FONT}`; ctx.fillStyle = def.glow;
  ctx.fillText(`${def.label} \u00B7 ${sys.name} system${world.kind === 'gas' ? ' \u00B7 cloud-top hover' : ' \u00B7 landed'}`, 24, 294);
  ctx.shadowBlur = 0;
  drawActionMenu(ctx, game);
  drawLogPanel(ctx, game, 14, 560, 560, 146);
}

export function drawActionMenu(ctx, game) {
  const acts = surfaceActions(game);
  const { x, y, w, row } = ACTION_BOX;
  panel(ctx, x, y, w, 46 + acts.length * row, 'SURFACE OPERATIONS');
  acts.forEach((a, i) => {
    const ry = y + 42 + i * row;
    ctx.fillStyle = a.ok ? 'rgba(120, 220, 255, 0.10)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(x + 10, ry, w - 20, row - 8);
    ctx.font = `900 20px ${MONO}`; ctx.textAlign = 'left';
    ctx.fillStyle = a.ok ? PALETTE.gold : '#4c5668';
    ctx.fillText(`${i + 1}`, x + 22, ry + 30);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = a.ok ? '#ffffff' : '#6b7486';
    ctx.fillText(a.label, x + 50, ry + 20);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = a.ok ? PALETTE.hud : '#545c6c';
    ctx.fillText(a.ok ? a.cost : 'done / unavailable', x + 50, ry + 38);
  });
}
