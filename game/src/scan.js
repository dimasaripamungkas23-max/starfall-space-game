// scan.js — the survey rules: what a scan reveals, what mining takes, what a
// station buys and sells. Pure rules, no drawing, so the log and the HUD both
// read the same numbers the game plays by.

import {
  RESOURCES, SCAN_RANGE, SCAN_TIME, MINE_RANGE, MINE_RATE, CARGO_MAX,
  FUEL_SCAN_COST, REFUEL_PRICE,
} from './config.js';
import { planetPosition } from './world.js';
import { cargoUnits } from './ship.js';

export function nearestPlanet(system, x, y, time, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of system.planets) {
    const pos = planetPosition(system, p, time);
    const d = Math.hypot(pos.x - x, pos.y - y) - p.radius;
    if (d < bestD) {
      bestD = d;
      best = { planet: p, pos, dist: d };
    }
  }
  return best;
}

export function stationPosition(system) {
  // Haven-style stations hang off the star, clear of the planet orbits.
  return { x: 420, y: 300 };
}

export function nearStation(system, x, y) {
  if (!system.station) return false;
  const s = stationPosition(system);
  return Math.hypot(s.x - x, s.y - y) < 190;
}

// A scan is a short channelled action: call beginScan once, then tickScan each
// frame until it reports done. Returns { done, progress }.
export function beginScan(state, target) {
  state.scan = { planet: target.planet, t: 0, total: SCAN_TIME };
  return state.scan;
}

export function tickScan(state, dt) {
  if (!state.scan) return { done: false, progress: 0 };
  state.scan.t += dt;
  const progress = Math.min(1, state.scan.t / state.scan.total);
  if (progress < 1) return { done: false, progress };
  const planet = state.scan.planet;
  state.scan = null;
  if (planet.scanned) return { done: true, progress: 1, already: true };
  planet.scanned = true;
  state.ship.fuel = Math.max(0, state.ship.fuel - FUEL_SCAN_COST);
  state.discoveries += 1;
  return { done: true, progress: 1, planet };
}

// Mining: hold the beam on a scanned planet. Returns units taken this tick.
export function tickMine(state, system, dt) {
  const ship = state.ship;
  const near = nearestPlanet(system, ship.x, ship.y, state.time, MINE_RANGE);
  if (!near || !near.planet.scanned) return 0;
  const planet = near.planet;
  const keys = Object.keys(planet.resources).filter((k) => planet.resources[k] > 0);
  if (keys.length === 0) return 0;
  if (cargoUnits(ship) >= CARGO_MAX) return 0;
  const rate = MINE_RATE * dt;
  let taken = 0;
  for (const k of keys) {
    if (taken >= rate) break;
    const room = CARGO_MAX - cargoUnits(ship);
    const want = Math.min(rate - taken, planet.resources[k], room);
    if (want <= 0) continue;
    planet.resources[k] -= want;
    planet.mined += want;
    ship.cargo[k] = (ship.cargo[k] || 0) + want;
    taken += want;
  }
  state.minedTotal += taken;
  return taken;
}

export function cargoValue(ship) {
  let total = 0;
  for (const [k, v] of Object.entries(ship.cargo)) {
    total += Math.floor(v) * RESOURCES[k].value;
  }
  return total;
}

export function sellCargo(state) {
  const value = cargoValue(state.ship);
  if (value <= 0) return 0;
  state.ship.credits += value;
  state.earned += value;
  state.ship.cargo = {};
  return value;
}

export function refuel(state) {
  const ship = state.ship;
  if (ship.credits < REFUEL_PRICE) return false;
  if (ship.fuel >= 100) return false;
  ship.credits -= REFUEL_PRICE;
  ship.fuel = 100;
  return true;
}

export function scanRange() {
  return SCAN_RANGE;
}

export function mineRange() {
  return MINE_RANGE;
}
