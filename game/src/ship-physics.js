// The survey skiff Moth: rotate, burn, drift, and pay for every second of thrust in fuel.
import { SHIP } from './config.js';

export function createShip(x, y, angle) {
  return {
    x, y, vx: 0, vy: 0, angle,
    thrusting: false, reversing: false,
    flame: 0,             // 0..1 visual flame strength, eases in and out
    trail: [],            // recent positions for the drift wake
  };
}

/** Advance the ship one step. `controls` is {turn:-1..1, thrust:bool, brake:bool}. Returns fuel burned. */
export function updateShip(ship, controls, dt, fuel) {
  ship.angle += controls.turn * SHIP.turnRate * dt;
  const canBurn = fuel > 0;
  ship.thrusting = controls.thrust && canBurn;
  ship.reversing = controls.brake && canBurn && !ship.thrusting;
  let burned = 0;
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    burned += SHIP.burnPerSecond * dt;
  } else if (ship.reversing) {
    // retro jets: shed speed against the drift
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const cut = Math.min(sp, SHIP.thrust * 0.6 * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
    }
    burned += SHIP.burnPerSecond * 0.5 * dt;
  }
  const drag = 1 - SHIP.dragPerSecond * dt;
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const target = ship.thrusting ? 1 : 0;
  ship.flame += (target - ship.flame) * Math.min(1, dt * 10);
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 70) ship.trail.shift();
  return burned;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Weak pull toward the system's star, so loose drift curves instead of running straight. */
export function applyStarGravity(ship, star, dt) {
  const d2 = ship.x * ship.x + ship.y * ship.y;
  const d = Math.sqrt(d2) || 1;
  const pull = Math.min(120, (star.size * 2400) / d2 * 60);
  ship.vx -= (ship.x / d) * pull * dt;
  ship.vy -= (ship.y / d) * pull * dt;
  return d;
}
