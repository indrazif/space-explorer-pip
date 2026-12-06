// Flight view: nebula, parallax stars, the system's sun, its worlds and the Moth itself.
import { VIEW, PALETTE, FONT } from './config.js';
import { createRng } from './rng.js';
import { WORLD_KINDS } from './galaxy-gen.js';

const spriteCache = new Map();
const backdropCache = new Map();

export const CAMERA_ZOOM = 0.8;

export function makeCamera(ship, zoom = CAMERA_ZOOM) {
  // lead the camera a little along the drift so you see where you are going
  return { x: ship.x + ship.vx * 0.35, y: ship.y + ship.vy * 0.35, zoom };
}

export function toScreen(cam, x, y) {
  return { x: (x - cam.x) * cam.zoom + VIEW.width / 2, y: (y - cam.y) * cam.zoom + VIEW.height / 2 };
}

function buildBackdrop(system) {
  const rng = createRng(system.id * 7919 + 17);
  const nebula = document.createElement('canvas');
  nebula.width = 1600; nebula.height = 1000;
  const n = nebula.getContext('2d');
  const sky = n.createLinearGradient(0, 0, 1600, 1000);
  sky.addColorStop(0, '#04060f'); sky.addColorStop(0.5, '#070a1c'); sky.addColorStop(1, '#0a0614');
  n.fillStyle = sky; n.fillRect(0, 0, 1600, 1000);
  const hues = [rng.int(190, 230), rng.int(260, 320), rng.int(330, 380) % 360];
  n.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 36; i += 1) {
    const x = rng.range(-100, 1700); const y = rng.range(-100, 1100); const r = rng.range(120, 420);
    const hue = rng.pick(hues);
    const g = n.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `hsla(${hue}, 80%, 55%, ${rng.range(0.06, 0.14)})`);
    g.addColorStop(1, 'hsla(0,0%,0%,0)');
    n.fillStyle = g; n.fillRect(x - r, y - r, r * 2, r * 2);
  }
  n.globalCompositeOperation = 'source-over';
  const layers = [0.08, 0.2, 0.45].map((depth, li) => {
    const stars = [];
    for (let i = 0; i < 140 - li * 30; i += 1) {
      stars.push({ x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height), r: rng.range(0.5, 1.2 + li * 0.7), a: rng.range(0.4, 1), tw: rng.range(0, 6.28), tint: rng.pick(['#ffffff', '#cfe6ff', '#ffe7c4', '#ffd0f0']) });
    }
    return { depth, stars };
  });
  return { nebula, layers };
}

export function drawBackdrop(ctx, system, cam, time) {
  if (!backdropCache.has(system.id)) backdropCache.set(system.id, buildBackdrop(system));
  const bd = backdropCache.get(system.id);
  const ox = -((cam.x * 0.03) % 320) - 160;
  const oy = -((cam.y * 0.03) % 280) - 140;
  ctx.drawImage(bd.nebula, ox, oy);
  bd.layers.forEach((layer) => {
    layer.stars.forEach((s) => {
      const x = ((s.x - cam.x * layer.depth * cam.zoom) % VIEW.width + VIEW.width) % VIEW.width;
      const y = ((s.y - cam.y * layer.depth * cam.zoom) % VIEW.height + VIEW.height) % VIEW.height;
      ctx.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(time * 2 + s.tw));
      ctx.fillStyle = s.tint;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    });
  });
  ctx.globalAlpha = 1;
}

export function drawStar(ctx, star, cam, time) {
  const p = toScreen(cam, 0, 0);
  const r = star.size * cam.zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const corona = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * 4.2);
  corona.addColorStop(0, star.corona);
  corona.addColorStop(0.25, hexA(star.corona, 0.35));
  corona.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = corona;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 4.2, 0, Math.PI * 2); ctx.fill();
  // soft flare spikes: tapered wedges that fade outward
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + time * 0.04 + (i % 2) * 0.17;
    const len = r * (i % 2 ? 2.2 : 3.1) * (0.9 + 0.1 * Math.sin(time * 1.3 + i * 2.1));
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, len);
    g.addColorStop(0, hexA(star.color, 0.22)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    ctx.arc(p.x, p.y, len, a - 0.035, a + 0.035); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const body = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, r * 0.1, p.x, p.y, r);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, star.color); body.addColorStop(1, star.corona);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
}

export function drawOrbits(ctx, system, cam) {
  ctx.save();
  ctx.setLineDash([6, 10]);
  ctx.lineWidth = 1.2;
  system.worlds.forEach((w) => {
    const c = toScreen(cam, 0, 0);
    ctx.strokeStyle = w.scanned ? 'rgba(140, 220, 255, 0.22)' : 'rgba(140, 170, 220, 0.1)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, w.orbit * cam.zoom, w.orbit * 0.82 * cam.zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

/** Bake a world's surface once: bands, craters, continents and cloud wisps from its own seed. */
function worldSprite(world) {
  const key = `${world.name}-${world.kind}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const def = WORLD_KINDS[world.kind];
  const r = Math.ceil(world.radius);
  const c = document.createElement('canvas');
  c.width = c.height = r * 2;
  const g = c.getContext('2d');
  const rng = createRng(world.seed);
  g.save();
  g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = def.colors[1]; g.fillRect(0, 0, r * 2, r * 2);
  if (world.kind === 'gas') {
    for (let i = 0; i < world.bands * 3; i += 1) {
      const y = rng.range(0, r * 2); const h = rng.range(r * 0.05, r * 0.25);
      g.fillStyle = hexA(rng.pick(def.colors), rng.range(0.25, 0.6));
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= r * 2; x += 8) g.lineTo(x, y + Math.sin(x / (r * 0.3) + i) * h * 0.25);
      g.lineTo(r * 2, y + h); g.lineTo(0, y + h); g.fill();
    }
    g.fillStyle = hexA('#ffffff', 0.25);
    g.beginPath(); g.ellipse(r * rng.range(0.6, 1.4), r * rng.range(0.7, 1.3), r * 0.22, r * 0.12, 0, 0, Math.PI * 2); g.fill();
  } else {
    for (let i = 0; i < 26; i += 1) {
      const x = rng.range(0, r * 2); const y = rng.range(0, r * 2); const s = rng.range(r * 0.12, r * 0.5);
      g.fillStyle = hexA(rng.chance(0.5) ? def.colors[0] : def.colors[2], rng.range(0.25, 0.6));
      g.beginPath();
      for (let k = 0; k < 9; k += 1) {
        const a = (k / 9) * Math.PI * 2; const rr = s * rng.range(0.6, 1.2);
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.fill();
    }
    if (world.kind === 'rock' || world.kind === 'ice' || world.kind === 'ruin') {
      for (let i = 0; i < 14; i += 1) {
        const x = rng.range(0, r * 2); const y = rng.range(0, r * 2); const s = rng.range(2, r * 0.14);
        g.strokeStyle = hexA('#000000', 0.25); g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.stroke();
      }
    }
    if (world.kind === 'lava') {
      g.strokeStyle = '#ffe28a'; g.lineWidth = 1.6; g.globalAlpha = 0.8;
      for (let i = 0; i < 9; i += 1) {
        g.beginPath(); let x = rng.range(0, r * 2); let y = rng.range(0, r * 2); g.moveTo(x, y);
        for (let k = 0; k < 6; k += 1) { x += rng.range(-14, 14); y += rng.range(-14, 14); g.lineTo(x, y); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (world.kind === 'ocean' || world.kind === 'jungle' || world.kind === 'ice') {
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 7; i += 1) {
        g.beginPath(); g.ellipse(rng.range(0, r * 2), rng.range(0, r * 2), rng.range(r * 0.2, r * 0.55), rng.range(3, 8), rng.range(-0.3, 0.3), 0, Math.PI * 2); g.fill();
      }
    }
    if (world.kind === 'ruin') {
      g.strokeStyle = 'rgba(255, 230, 160, 0.7)'; g.lineWidth = 1.2;
      for (let i = 0; i < 5; i += 1) {
        const x = rng.range(r * 0.4, r * 1.6); const y = rng.range(r * 0.4, r * 1.6);
        g.strokeRect(x, y, rng.range(6, 16), rng.range(6, 16));
      }
    }
  }
  g.restore();
  spriteCache.set(key, c);
  return c;
}

function drawRings(ctx, x, y, r, front, color) {
  ctx.save();
  ctx.beginPath();
  if (front) ctx.rect(x - r * 3, y, r * 6, r * 3); else ctx.rect(x - r * 3, y - r * 3, r * 6, r * 3);
  ctx.clip();
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = hexA(color, 0.5 - i * 0.12);
    ctx.lineWidth = r * 0.09;
    ctx.beginPath(); ctx.ellipse(x, y, r * (1.5 + i * 0.18), r * (0.32 + i * 0.04), -0.25, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

export function drawWorld(ctx, world, wx, wy, cam, time, highlight) {
  const p = toScreen(cam, wx, wy);
  const r = world.radius * cam.zoom;
  if (p.x < -r * 4 || p.x > VIEW.width + r * 4 || p.y < -r * 4 || p.y > VIEW.height + r * 4) return p;
  const def = WORLD_KINDS[world.kind];
  // atmosphere glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const atm = ctx.createRadialGradient(p.x, p.y, r * 0.9, p.x, p.y, r * 1.55);
  atm.addColorStop(0, hexA(def.glow, 0.55)); atm.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (world.rings) drawRings(ctx, p.x, p.y, r, false, def.colors[0]);
  ctx.drawImage(worldSprite(world), p.x - r, p.y - r, r * 2, r * 2);
  // night side: shade away from the sun at the origin
  const light = Math.atan2(-wy, -wx);
  const lx = p.x + Math.cos(light) * r * 0.55; const ly = p.y + Math.sin(light) * r * 0.55;
  const shade = ctx.createRadialGradient(lx, ly, r * 0.2, lx, ly, r * 1.9);
  shade.addColorStop(0, 'rgba(255,255,240,0.18)'); shade.addColorStop(0.45, 'rgba(0,0,10,0)'); shade.addColorStop(1, 'rgba(0,0,12,0.88)');
  ctx.fillStyle = shade; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hexA(def.glow, 0.7); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, light - 1.2, light + 1.2); ctx.stroke();
  if (world.rings) drawRings(ctx, p.x, p.y, r, true, def.colors[0]);
  if (world.kind === 'gas') drawMoons(ctx, world, p.x, p.y, r, wx, wy, time);
  if (world.station) drawStation(ctx, p.x, p.y, r, time);
  if (world.beacon && world.scanned) drawBeaconFlare(ctx, p.x, p.y, r, time);
  drawWorldLabel(ctx, world, p.x, p.y, r, highlight);
  return p;
}

/** Small moons that circle gas giants, lit from the same sun. */
function drawMoons(ctx, world, x, y, r, wx, wy, time) {
  const light = Math.atan2(-wy, -wx);
  for (let i = 0; i < 2; i += 1) {
    const a = (world.seed % 628) / 100 + i * 2.6 + time * (0.15 + i * 0.07);
    const mx = x + Math.cos(a) * r * (2.0 + i * 0.55);
    const my = y + Math.sin(a) * r * (0.75 + i * 0.2);
    const mr = r * (0.14 - i * 0.03);
    const g = ctx.createRadialGradient(mx + Math.cos(light) * mr * 0.5, my + Math.sin(light) * mr * 0.5, mr * 0.1, mx, my, mr * 1.2);
    g.addColorStop(0, i ? '#e8e1d6' : '#cfd9e6'); g.addColorStop(0.6, i ? '#8c7f70' : '#6f7f96'); g.addColorStop(1, '#0b0f1a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStation(ctx, x, y, r, time) {
  const a = time * 0.4;
  const sx = x + Math.cos(a) * r * 1.6; const sy = y + Math.sin(a) * r * 0.6 - r * 0.3;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(a * 2);
  ctx.fillStyle = '#d9e4ee'; ctx.fillRect(-12, -3, 24, 6); ctx.fillRect(-3, -12, 6, 24);
  ctx.fillStyle = '#4fb8ff'; ctx.fillRect(-22, -5, 9, 10); ctx.fillRect(13, -5, 9, 10);
  ctx.fillStyle = Math.sin(time * 6) > 0 ? '#ff5a5a' : '#ffd36a';
  ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBeaconFlare(ctx, x, y, r, time) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  const g = ctx.createRadialGradient(x, y - r, 0, x, y - r, r * 1.4);
  g.addColorStop(0, `rgba(255, 245, 170, ${pulse})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - r, r * 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawWorldLabel(ctx, world, x, y, r, highlight) {
  const p = { x, y };
  if (p.y < 20 || p.y > VIEW.height - 20 || p.x < 20 || p.x > VIEW.width - 20) return;
  const def = WORLD_KINDS[world.kind];
  ctx.textAlign = 'center';
  ctx.font = `700 ${highlight ? 22 : 18}px ${FONT}`;
  ctx.fillStyle = world.scanned ? '#ffffff' : 'rgba(200,215,235,0.75)';
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 6;
  ctx.fillText(world.scanned ? world.name.toUpperCase() : 'UNSCANNED', x, y + r + 30);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = world.scanned ? def.glow : PALETTE.hudDim;
  const tag = world.scanned ? `${def.label}${world.station ? ' + station' : ''}` : 'scan to identify  [SPACE]';
  ctx.fillText(tag, x, y + r + 48);
  ctx.shadowBlur = 0;
}

/** The Moth: swept arrow hull, twin nacelles, amber canopy, with exhaust and drift wake. */
export function drawShip(ctx, ship, cam, time) {
  // wake: where the drift has carried us
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < ship.trail.length; i += 1) {
    const a = toScreen(cam, ship.trail[i - 1].x, ship.trail[i - 1].y);
    const b = toScreen(cam, ship.trail[i].x, ship.trail[i].y);
    const k = i / ship.trail.length;
    ctx.strokeStyle = `rgba(120, 220, 255, ${k * 0.55})`;
    ctx.lineWidth = 1 + k * 5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();
  const p = toScreen(cam, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.55, 1.55);
  if (ship.flame > 0.05) drawFlame(ctx, ship.flame, time);
  if (ship.reversing) {
    ctx.fillStyle = 'rgba(160, 230, 255, 0.8)';
    [[16, -9], [16, 9]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x + 6, y, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill(); });
  }
  // nacelles
  ctx.fillStyle = '#3a4a66';
  ctx.fillRect(-16, -15, 16, 6); ctx.fillRect(-16, 9, 16, 6);
  ctx.fillStyle = '#ff9a3c';
  ctx.fillRect(-4, -15, 4, 6); ctx.fillRect(-4, 9, 4, 6);
  // hull
  const hull = ctx.createLinearGradient(0, -12, 0, 12);
  hull.addColorStop(0, '#f4f8ff'); hull.addColorStop(0.5, '#b9c7dc'); hull.addColorStop(1, '#6d7f9c');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(10, -6); ctx.lineTo(-2, -9); ctx.lineTo(-12, -17); ctx.lineTo(-18, -16);
  ctx.lineTo(-13, -6); ctx.lineTo(-17, 0); ctx.lineTo(-13, 6); ctx.lineTo(-18, 16); ctx.lineTo(-12, 17);
  ctx.lineTo(-2, 9); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#1b2236'; ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(14, -3); ctx.lineTo(-8, -9); ctx.moveTo(14, 3); ctx.lineTo(-8, 9); ctx.stroke();
  const canopy = ctx.createLinearGradient(4, -3, 14, 3);
  canopy.addColorStop(0, '#ffd27a'); canopy.addColorStop(1, '#ff7b39');
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(9, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFlame(ctx, strength, time) {
  const flick = 0.8 + 0.2 * Math.sin(time * 47) + 0.1 * Math.sin(time * 91);
  const len = 26 * strength * flick;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(-18, 0, 0, -18, 0, 30 * strength);
  halo.addColorStop(0, 'rgba(255, 170, 80, 0.55)'); halo.addColorStop(1, 'rgba(255, 90, 30, 0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(-18, 0, 30 * strength, 0, Math.PI * 2); ctx.fill();
  [[-16, 0, 1], [-16, -12, 0.55], [-16, 12, 0.55]].forEach(([x, y, s]) => {
    const g = ctx.createLinearGradient(x, y, x - len * s - 6, y);
    g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,190,90,0.9)'); g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y - 4 * s); ctx.quadraticCurveTo(x - len * s * 0.5, y - 5 * s, x - len * s - 6, y);
    ctx.quadraticCurveTo(x - len * s * 0.5, y + 5 * s, x, y + 4 * s); ctx.fill();
  });
  ctx.restore();
}

export function drawScanPulse(ctx, scanner, cam) {
  if (scanner.active) {
    const p = toScreen(cam, scanner.originX, scanner.originY);
    const r = scanner.radius * cam.zoom;
    ctx.save();
    const fade = 1 - scanner.radius / 1400;
    ctx.strokeStyle = `rgba(110, 255, 220, ${0.9 * fade})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(110, 255, 220, ${0.35 * fade})`;
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0, r - 10), 0, Math.PI * 2); ctx.stroke();
    const fill = ctx.createRadialGradient(p.x, p.y, Math.max(0, r - 120), p.x, p.y, r);
    fill.addColorStop(0, 'rgba(80,255,210,0)'); fill.addColorStop(1, `rgba(80,255,210,${0.12 * fade})`);
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  scanner.echoes.forEach((e) => {
    const p = toScreen(cam, e.x, e.y);
    const k = e.life / e.max;
    ctx.strokeStyle = `rgba(150, 255, 230, ${k})`;
    ctx.lineWidth = 3;
    const rr = e.r * cam.zoom * (1.2 + (1 - k) * 0.8);
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke();
    // corner brackets: the scanner has locked on
    ctx.lineWidth = 3;
    for (let q = 0; q < 4; q += 1) {
      const a = q * Math.PI / 2 + Math.PI / 4;
      const bx = p.x + Math.cos(a) * rr * 1.15; const by = p.y + Math.sin(a) * rr * 1.15;
      ctx.beginPath(); ctx.arc(bx, by, 8, a + Math.PI - 0.8, a + Math.PI + 0.8); ctx.stroke();
    }
  });
}

export function hexA(hex, alpha) {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${alpha})`;
}
