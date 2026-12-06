// Composes one frame for whatever mode the game is in.
import { VIEW, FONT } from './config.js';
import { MODE, currentSystem, worldPositions, landingCandidate } from './game-state.js';
import { makeCamera, toScreen, drawBackdrop, drawStar, drawOrbits, drawWorld, drawShip, drawScanPulse } from './render-space.js';
import { drawBelt, drawStorm, drawDerelict } from './render-hazards.js';
import { drawParticles } from './particles.js';
import { systemFeatures } from './hazards.js';
import { drawFlightHud } from './hud.js';
import { drawStarChart } from './render-map.js';
import { drawSurface } from './render-surface.js';
import { drawDiscoveryPopups, drawScanReadout, drawLandingPrompt, drawWarpTunnel, drawTitle, drawEndScreen, drawTransmission } from './render-ui.js';

export function drawFlightScene(ctx, game, time) {
  const sys = currentSystem(game);
  const cam = makeCamera(game.ship, game.zoom);
  if (game.shake > 0) { cam.x += Math.sin(time * 70) * game.shake * 8; cam.y += Math.cos(time * 63) * game.shake * 8; }
  drawBackdrop(ctx, sys, cam, time);
  drawOrbits(ctx, sys, cam);
  drawStar(ctx, sys.star, cam, time);
  const feats = systemFeatures(game, sys);
  drawStorm(ctx, feats.storm, cam, time, toScreen);
  drawBelt(ctx, feats.belt, cam, game.time, time, toScreen);
  const pos = worldPositions(sys, game.time);
  const near = landingCandidate(game);
  sys.worlds.forEach((w, i) => drawWorld(ctx, w, pos[i].x, pos[i].y, cam, time, near && near.index === i));
  drawDerelict(ctx, feats.derelict, cam, game.time, time, toScreen);
  drawScanPulse(ctx, game.scanner, cam);
  drawParticles(ctx, game.fx, cam, toScreen);
  drawShip(ctx, game.ship, cam, time);
  drawOffscreenSunlight(ctx, sys, cam);
  drawWaypointMarkers(ctx, sys, pos, cam);
}

/** Chevrons on the screen edge pointing at worlds out of view: unscanned ones invite a detour. */
function drawWaypointMarkers(ctx, sys, pos, cam) {
  const cx = VIEW.width / 2; const cy = VIEW.height / 2;
  const box = { l: 380, r: VIEW.width - 330, t: 100, b: VIEW.height - 110 };
  const placed = [];
  sys.worlds.forEach((w, i) => {
    const sx = (pos[i].x - cam.x) * cam.zoom + cx;
    const sy = (pos[i].y - cam.y) * cam.zoom + cy;
    if (sx > 0 && sx < VIEW.width && sy > 0 && sy < VIEW.height) return;
    const a = Math.atan2(sy - cy, sx - cx);
    const k = Math.min(Math.abs((a > -Math.PI / 2 && a < Math.PI / 2 ? box.r - cx : cx - box.l) / Math.cos(a) || 1e9),
      Math.abs((sy > cy ? box.b - cy : cy - box.t) / Math.sin(a) || 1e9));
    const mx = cx + Math.cos(a) * k; const my = cy + Math.sin(a) * k;
    const color = w.relay && !w.decoded ? '#d6a6ff' : w.scanned ? '#9fe8ff' : '#ffc857';
    ctx.save(); ctx.translate(mx, my); ctx.rotate(a);
    ctx.fillStyle = color; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, -10); ctx.lineTo(-1, 0); ctx.lineTo(-6, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
    const dist = Math.round(Math.hypot(pos[i].x - cam.x, pos[i].y - cam.y) / 10);
    const lx = mx - Math.cos(a) * 34; const ly = my - Math.sin(a) * 22 + 4;
    if (placed.some((q) => Math.abs(q.x - lx) < 120 && Math.abs(q.y - ly) < 18)) return;
    placed.push({ x: lx, y: ly });
    ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 4;
    ctx.fillText(`${w.scanned ? w.name : '?'} ${dist} km`, lx, ly);
    ctx.shadowBlur = 0;
  });
}

/** When the sun is out of frame, its light still washes in from that edge. */
function drawOffscreenSunlight(ctx, sys, cam) {
  const sx = (0 - cam.x) * cam.zoom + VIEW.width / 2;
  const sy = (0 - cam.y) * cam.zoom + VIEW.height / 2;
  if (sx > -200 && sx < VIEW.width + 200 && sy > -200 && sy < VIEW.height + 200) return;
  const ex = Math.max(0, Math.min(VIEW.width, sx));
  const ey = Math.max(0, Math.min(VIEW.height, sy));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, 700);
  g.addColorStop(0, `${sys.star.corona}55`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
}

export function drawFrame(ctx, game, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  switch (game.mode) {
    case MODE.TITLE:
      drawFlightScene(ctx, game, time);
      drawTitle(ctx, game, time);
      break;
    case MODE.SPACE:
      drawFlightScene(ctx, game, time);
      drawFlightHud(ctx, game);
      drawScanReadout(ctx, game);
      drawLandingPrompt(ctx, game, time);
      drawDiscoveryPopups(ctx, game);
      drawTransmission(ctx, game);
      break;
    case MODE.MAP:
      drawStarChart(ctx, game, time);
      drawDiscoveryPopups(ctx, game);
      break;
    case MODE.SURFACE:
      drawSurface(ctx, game, time);
      drawDiscoveryPopups(ctx, game);
      break;
    case MODE.WARP:
      drawWarpTunnel(ctx, game, time);
      break;
    case MODE.END:
      if (game.landed) drawSurface(ctx, game, time); else drawFlightScene(ctx, game, time);
      drawEndScreen(ctx, game, time);
      break;
    default:
      break;
  }
}
