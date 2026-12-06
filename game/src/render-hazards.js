// Draws the space between the worlds: tumbling belt rocks, the ion storm's lit cloud and the wreck.
import { VIEW } from './config.js';
import { createRng } from './rng.js';
import { beltRocks, derelictPosition } from './hazards.js';

const rockCache = new Map();

function rockSprite(rock) {
  const key = `${rock.seed}-${rock.ice}`;
  if (rockCache.has(key)) return rockCache.get(key);
  const rng = createRng(rock.seed);
  const s = 48; const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.beginPath();
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * Math.PI * 2; const rr = s * 0.42 * rng.range(0.62, 1);
    g.lineTo(s / 2 + Math.cos(a) * rr, s / 2 + Math.sin(a) * rr);
  }
  g.closePath();
  const body = g.createRadialGradient(s * 0.35, s * 0.35, 2, s / 2, s / 2, s * 0.5);
  if (rock.ice) { body.addColorStop(0, '#f2fbff'); body.addColorStop(0.5, '#8fbcdc'); body.addColorStop(1, '#2b4566'); }
  else { body.addColorStop(0, '#d9c2a6'); body.addColorStop(0.5, '#7d6450'); body.addColorStop(1, '#2a2019'); }
  g.fillStyle = body; g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.stroke();
  for (let i = 0; i < 3; i += 1) {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.arc(rng.range(s * 0.3, s * 0.7), rng.range(s * 0.3, s * 0.7), rng.range(2, 5), 0, Math.PI * 2); g.fill();
  }
  rockCache.set(key, c);
  return c;
}

export function drawBelt(ctx, belt, cam, simTime, time, toScreen) {
  if (!belt) return;
  const c = toScreen(cam, 0, 0);
  ctx.save();
  ctx.strokeStyle = belt.scanned ? 'rgba(255, 140, 110, 0.10)' : 'rgba(200, 180, 160, 0.06)';
  ctx.lineWidth = 120 * cam.zoom;
  ctx.beginPath(); ctx.ellipse(c.x, c.y, belt.orbit * cam.zoom, belt.orbit * 0.82 * cam.zoom, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  for (const r of beltRocks(belt, simTime)) {
    const p = toScreen(cam, r.x, r.y);
    const s = r.size * 2.4 * cam.zoom;
    if (p.x < -s || p.x > VIEW.width + s || p.y < -s || p.y > VIEW.height + s) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(r.rock.spin * time + r.rock.a * 3);
    ctx.drawImage(rockSprite(r.rock), -s / 2, -s / 2, s, s);
    ctx.restore();
  }
}

export function drawStorm(ctx, storm, cam, time, toScreen) {
  if (!storm) return;
  const p = toScreen(cam, storm.x, storm.y);
  const r = storm.r * cam.zoom;
  if (p.x < -r * 1.5 || p.x > VIEW.width + r * 1.5 || p.y < -r * 1.5 || p.y > VIEW.height + r * 1.5) return;
  const rng = createRng(storm.seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i += 1) {
    const a = rng.range(0, Math.PI * 2) + time * 0.03 * (i % 2 ? 1 : -1); const d = rng.range(0, r * 0.7);
    const cx = p.x + Math.cos(a) * d; const cy = p.y + Math.sin(a) * d; const cr = rng.range(r * 0.3, r * 0.6);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
    g.addColorStop(0, `hsla(${storm.hue + rng.range(-20, 20)}, 90%, 60%, 0.2)`); g.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
  }
  // forked lightning: a few bolts that flicker on and off with time
  ctx.strokeStyle = `hsla(${storm.hue}, 100%, 85%, 0.85)`; ctx.lineWidth = 2;
  ctx.shadowColor = `hsl(${storm.hue}, 100%, 70%)`; ctx.shadowBlur = 12;
  for (let b = 0; b < 4; b += 1) {
    if (Math.sin(time * (3 + b) + b * 2.3) < 0.2) continue;
    let x = p.x + rng.range(-r * 0.5, r * 0.5); let y = p.y + rng.range(-r * 0.5, r * 0.5);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 7; k += 1) { x += rng.range(-r * 0.12, r * 0.12); y += rng.range(r * 0.02, r * 0.1); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
  if (storm.scanned) {
    ctx.save();
    ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(255, 107, 90, 0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "800 15px 'DejaVu Sans', Arial, sans-serif"; ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a'; ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 5;
    ctx.fillText('ION STORM  -fuel  -scan', p.x, p.y - r - 10);
    ctx.restore();
  }
}

/** The wreck: a broken twin-hull hauler, hull lights dead, a slow tumble, salvage glow if unopened. */
export function drawDerelict(ctx, wreck, cam, simTime, time, toScreen) {
  if (!wreck) return;
  const d = derelictPosition(wreck, simTime);
  const p = toScreen(cam, d.x, d.y);
  if (p.x < -80 || p.x > VIEW.width + 80 || p.y < -80 || p.y > VIEW.height + 80) return;
  ctx.save();
  if (!wreck.salvaged) {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 70 * cam.zoom);
    g.addColorStop(0, `rgba(255, 200, 90, ${0.25 + 0.1 * Math.sin(time * 3)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 70 * cam.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.translate(p.x, p.y); ctx.rotate(d.angle); ctx.scale(cam.zoom * 1.5, cam.zoom * 1.5);
  ctx.fillStyle = '#56606f'; ctx.strokeStyle = '#1a1f29'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(30, -6); ctx.lineTo(-6, -10); ctx.lineTo(-10, -4); ctx.lineTo(-30, -6); ctx.lineTo(-26, 2); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3d4552';
  ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(-14, 6); ctx.lineTo(-22, 16); ctx.lineTo(4, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#c96a3a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(2, -2); ctx.lineTo(-2, 3); ctx.stroke();
  ctx.fillStyle = wreck.salvaged ? '#333a44' : '#ffc857';
  [[18, -4], [-2, -6], [-16, -3]].forEach(([x, y]) => { ctx.fillRect(x, y, 3, 2); });
  ctx.restore();
  ctx.save();
  ctx.font = "800 15px 'DejaVu Sans', Arial, sans-serif"; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 5;
  ctx.fillStyle = wreck.salvaged ? '#8ea0b4' : '#ffc857';
  ctx.fillText(wreck.scanned ? wreck.name.toUpperCase() : 'UNKNOWN CONTACT', p.x, p.y + 52);
  ctx.font = "600 13px 'DejaVu Sans', Arial, sans-serif";
  ctx.fillText(wreck.salvaged ? 'derelict - emptied' : wreck.scanned ? 'derelict - fly close & slow to salvage' : 'scan to identify', p.x, p.y + 68);
  ctx.restore();
}
