// Small light and debris: exhaust sparks behind a burn, grit from a rock strike, a glitter burst
// when a hold is salvaged. Seeded, so screenshot scenes always throw the same sparks.
import { createRng } from './rng.js';

const MAX_PARTICLES = 420;

export function createParticles(seed) {
  return { list: [], rng: createRng(seed * 31 + 77) };
}

function emit(fx, p) {
  fx.list.push(p);
  if (fx.list.length > MAX_PARTICLES) fx.list.shift();
}

/** Exhaust: a spray from the three nozzles, thrown back along the hull with the ship's own drift. */
export function emitExhaust(fx, ship) {
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 3; i += 1) {
    const side = fx.rng.pick([-18, 0, 18]);
    const ox = Math.cos(back) * 26 + Math.cos(ship.angle + Math.PI / 2) * side;
    const oy = Math.sin(back) * 26 + Math.sin(ship.angle + Math.PI / 2) * side;
    const spread = fx.rng.range(-0.25, 0.25);
    const sp = fx.rng.range(160, 300);
    emit(fx, {
      x: ship.x + ox, y: ship.y + oy,
      vx: ship.vx + Math.cos(back + spread) * sp, vy: ship.vy + Math.sin(back + spread) * sp,
      life: fx.rng.range(0.25, 0.6), max: 0.6, size: fx.rng.range(1.5, 3.5), kind: 'fire',
    });
  }
}

/** A burst at a point: grit for a hit, gold glitter for salvage or a discovery. */
export function emitBurst(fx, x, y, kind, count = 40) {
  for (let i = 0; i < count; i += 1) {
    const a = fx.rng.range(0, Math.PI * 2); const sp = fx.rng.range(40, kind === 'hit' ? 260 : 180);
    emit(fx, { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: fx.rng.range(0.6, 1.6), max: 1.6, size: fx.rng.range(1.5, 4), kind });
  }
}

export function updateParticles(fx, dt) {
  fx.list.forEach((p) => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4;
    p.life -= dt;
  });
  fx.list = fx.list.filter((p) => p.life > 0);
}

const COLORS = { fire: [255, 170, 70], hit: [255, 120, 90], salvage: [255, 220, 120], scan: [120, 255, 220] };

export function drawParticles(ctx, fx, cam, toScreen) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  fx.list.forEach((p) => {
    const s = toScreen(cam, p.x, p.y);
    const k = Math.max(0, p.life / p.max);
    const [r, g, b] = COLORS[p.kind] || COLORS.fire;
    ctx.fillStyle = `rgba(${r}, ${Math.round(g * (0.6 + 0.4 * k))}, ${b}, ${k})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, p.size * cam.zoom * (0.6 + k), 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}
