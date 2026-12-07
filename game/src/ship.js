// ship.js — the survey ship: thrust with real drift, fuel burn, hull damage,
// and a small autopilot that can hold a course to a clicked point. The ship
// never teleports: every move in the game is this physics, including the
// scripted screenshot flights.

import {
  SHIP_THRUST, SHIP_DRAG, SHIP_MAX_SPEED, SHIP_RADIUS,
  FUEL_THRUST_BURN, FUEL_IDLE_BURN, SYSTEM_W, SYSTEM_H,
} from './config.js';

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose points up
    fuel: 100,
    hull: 100,
    credits: 200,
    cargo: {}, // resource key -> units aboard
    cargoUsed: 0,
    thrusting: false,
    autopilot: null, // { x, y } target, or null
    trail: [], // recent positions, for the engine glow
  };
}

export function cargoUnits(ship) {
  return Object.values(ship.cargo).reduce((n, v) => n + v, 0);
}

// One physics step. `input` is { up, down, left, right } booleans; `dt` seconds.
export function stepShip(ship, input, dt) {
  ship.thrusting = false;
  let ax = 0;
  let ay = 0;
  if (ship.autopilot) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 26 || (dist < 90 && speed < 30)) {
      ship.autopilot = null;
      ship.vx *= 0.4;
      ship.vy *= 0.4;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
      const aligned = Math.abs(diff) < 0.5;
      // Brake before the target: only thrust while closing slower than the
      // distance allows, so the ship settles instead of overshooting.
      const closing = (ship.vx * dx + ship.vy * dy) / dist;
      const allow = dist * 0.9 + 40;
      if (aligned && ship.fuel > 0 && closing < allow) {
        ax = Math.cos(ship.angle) * SHIP_THRUST;
        ay = Math.sin(ship.angle) * SHIP_THRUST;
        ship.thrusting = true;
      }
    }
  } else {
    if (input.left) ship.angle -= 3.6 * dt;
    if (input.right) ship.angle += 3.6 * dt;
    if (input.up && ship.fuel > 0) {
      ax = Math.cos(ship.angle) * SHIP_THRUST;
      ay = Math.sin(ship.angle) * SHIP_THRUST;
      ship.thrusting = true;
    }
    if (input.down && ship.fuel > 0) {
      ax = -Math.cos(ship.angle) * SHIP_THRUST * 0.55;
      ay = -Math.sin(ship.angle) * SHIP_THRUST * 0.55;
      ship.thrusting = true;
    }
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The edge of charted space pushes back: soft wall, no damage.
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > SYSTEM_W - m) { ship.x = SYSTEM_W - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > SYSTEM_H - m) { ship.y = SYSTEM_H - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  ship.fuel = Math.max(0, ship.fuel - (ship.thrusting ? FUEL_THRUST_BURN : FUEL_IDLE_BURN) * dt);

  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  return ship;
}

export function shipRadius() {
  return SHIP_RADIUS;
}

// Circle hit test used for planets, asteroids and the station.
export function circleHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy < (ar + br) * (ar + br);
}
