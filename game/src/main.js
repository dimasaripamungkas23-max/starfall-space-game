// main.js — the game itself: the loop, the input, the screens, and the rules
// that tie ship, scan and log together. Also the scripted screenshot driver:
// `?shot=start|play|scan|end` plays the real game, fast, through the same
// functions a player uses, then holds the frame for the camera.

import { VIEW_W, VIEW_H, SYSTEM_W, SYSTEM_H, FUEL_JUMP_COST, JUMP_SOL_COST, REFUEL_PRICE, RESOURCES } from './config.js';
import { buildGalaxy, planetPosition, chartedSystems, totalPlanets, scannedPlanets } from './world.js';
import { makeShip, stepShip, cargoUnits, circleHit, shipRadius } from './ship.js';
import {
  nearestPlanet, stationPosition, nearStation, beginScan, tickScan,
  tickMine, cargoValue, sellCargo, refuel, scanRange, mineRange,
} from './scan.js';
import { makeLog, logLine } from './log.js';
import { render } from './render.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { makeRng } from './random.js';
import { runShotScript } from './shots.js';

const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 7);
const SHOT = params.get('shot') || null;

// Surface page errors for the playtest driver (and for debugging).
window.__errors = [];
window.addEventListener('error', (e) => {
  window.__errors.push(String(e.message || e.error || 'error'));
});

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const g = canvas.getContext('2d');

export function newGame(seed) {
  const galaxy = buildGalaxy(seed);
  const ship = makeShip(560, 430);
  ship.credits = 200;
  const state = {
    galaxy,
    seed,
    systemId: 0,
    ship,
    time: 0,
    sol: 1,
    screen: 'title',
    scan: null,
    detailPlanet: null,
    nearest: null,
    hint: null,
    log: makeLog(),
    discoveries: 0,
    minedTotal: 0,
    earned: 0,
    won: false,
    flareAt: 55 + makeRng(seed).range(0, 30),
    flareWarned: false,
    strandedAt: null,
    keys: {},
    mouse: { x: 0, y: 0 },
    minedLogAt: 0,
  };
  logLine(state.log, 'info', 'Survey ship Starfall ready. Haven Station, Sol 1.');
  logLine(state.log, 'info', 'Chart all 12 systems. Scan planets, mine, sell, refuel.');
  return state;
}

let state = newGame(SEED);

// --- camera: world -> screen ---
function camera() {
  return { x: state.ship.x - VIEW_W / 2, y: state.ship.y - VIEW_H / 2 };
}

function toWorld(sx, sy) {
  const cam = camera();
  return { x: sx + cam.x, y: sy + cam.y };
}

// --- jumps between systems ---
function jumpTo(id) {
  if (id === state.systemId) return;
  if (state.ship.fuel < FUEL_JUMP_COST) {
    logLine(state.log, 'warn', `Jump needs ${FUEL_JUMP_COST} fuel — refuel first.`);
    sfx.alarm();
    return;
  }
  state.ship.fuel -= FUEL_JUMP_COST;
  state.sol += JUMP_SOL_COST;
  state.systemId = id;
  const sys = state.galaxy.systems[id];
  state.ship.x = 560;
  state.ship.y = 430;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.autopilot = null;
  state.detailPlanet = null;
  state.scan = null;
  state.screen = 'play';
  logLine(state.log, 'info', `Jumped to ${sys.name}. Sol ${state.sol}.`);
  sfx.jump();
}

// --- one simulation step (dt seconds), shared by live play and screenshots ---
function update(dt) {
  if (state.screen !== 'play' && state.screen !== 'map') return;
  state.time += dt;
  const system = state.galaxy.systems[state.systemId];
  const ship = state.ship;

  const input = {
    up: !!state.keys['KeyW'] || !!state.keys['ArrowUp'],
    down: !!state.keys['KeyS'] || !!state.keys['ArrowDown'],
    left: !!state.keys['KeyA'] || !!state.keys['ArrowLeft'],
    right: !!state.keys['KeyD'] || !!state.keys['ArrowRight'],
  };
  const wasThrusting = ship.thrusting;
  stepShip(ship, input, dt);
  if (ship.thrusting && !wasThrusting) sfx.thrust();

  // Nearest planet, for hints and scanning.
  state.nearest = nearestPlanet(system, ship.x, ship.y, state.time, scanRange() + 60);

  // Asteroid collisions.
  for (const a of system.belt) {
    const ax = 1300 + Math.cos(a.angle + a.speed * state.time) * a.dist;
    const ay = 850 + Math.sin(a.angle + a.speed * state.time) * a.dist * 0.72;
    if (circleHit(ship.x, ship.y, shipRadius(), ax, ay, a.r)) {
      ship.hull -= 12;
      ship.vx = -ship.vx * 0.6 + (ship.x - ax) * 0.4;
      ship.vy = -ship.vy * 0.6 + (ship.y - ay) * 0.4;
      logLine(state.log, 'danger', 'Asteroid strike! Hull -12.');
      sfx.alarm();
      break;
    }
  }

  // Planets are solid: bounce off instead of flying through them.
  for (const p of system.planets) {
    const pos = planetPosition(system, p, state.time);
    const dx = ship.x - pos.x;
    const dy = ship.y - pos.y;
    const d = Math.hypot(dx, dy);
    const min = p.radius + shipRadius() + 2;
    if (d > 0 && d < min) {
      ship.x = pos.x + (dx / d) * min;
      ship.y = pos.y + (dy / d) * min;
      const push = (ship.vx * dx + ship.vy * dy) / d;
      if (push < 0) {
        ship.vx -= (dx / d) * push * 1.6;
        ship.vy -= (dy / d) * push * 1.6;
      }
    }
  }

  // Solar flare in hazardous systems.
  const hazardous = system.planets.some((p) => p.hazard === 'flare');
  if (hazardous && state.time > state.flareAt - 5 && !state.flareWarned) {
    state.flareWarned = true;
    logLine(state.log, 'warn', 'Solar flare building — seek shelter near the station!');
  }
  if (hazardous && state.time > state.flareAt) {
    state.flareAt = state.time + 55 + makeRng(SEED + Math.floor(state.time)).range(0, 30);
    state.flareWarned = false;
    if (!nearStation(system, ship.x, ship.y)) {
      ship.hull -= 6;
      logLine(state.log, 'danger', 'Solar flare! Hull -6.');
      sfx.alarm();
    } else {
      logLine(state.log, 'info', 'Solar flare — the station shields you.');
    }
  }

  // Scanning.
  if (state.scan) {
    const res = tickScan(state, dt);
    if (Math.random() < dt * 6) sfx.scanTick();
    if (res.done && res.planet) {
      sfx.scanDone();
      const p = res.planet;
      logLine(state.log, 'find', `Scanned ${p.name} — ${p.typeLabel}. ${p.flavour}`);
      const resNames = Object.keys(p.resources)
        .map((k) => RESOURCES[k].label)
        .join(', ');
      if (resNames) logLine(state.log, 'gold', `${p.name} holds: ${resNames}.`);
      state.detailPlanet = p;
      if (system.planets.every((pl) => pl.scanned)) {
        logLine(state.log, 'find', `${system.name} fully charted!`);
      }
      if (chartedSystems(state.galaxy) >= state.galaxy.systems.length) {
        state.won = true;
        state.screen = 'end';
        logLine(state.log, 'find', 'THE REACH IS CHARTED.');
      }
    } else if (res.done && res.already) {
      state.detailPlanet = res.planet;
    }
  }

  // Mining while F is held.
  if (state.keys['KeyF'] && !state.scan) {
    const took = tickMine(state, system, dt);
    if (took > 0) {
      if (state.time - state.minedLogAt > 4) {
        state.minedLogAt = state.time;
        logLine(state.log, 'gold', `Mining… cargo ${Math.floor(cargoUnits(ship))}/40.`);
      }
      if (Math.random() < dt * 4) sfx.mine();
    }
  }

  // Station: slow hull repair, and hints.
  if (nearStation(system, ship.x, ship.y)) {
    if (ship.hull < 100) ship.hull = Math.min(100, ship.hull + 3 * dt);
    if (cargoValue(ship) > 0) {
      state.hint = 'E — sell cargo  ·  R — refuel (40 cr)';
    } else {
      state.hint = 'R — refuel (40 cr)  ·  station repairs your hull';
    }
  } else if (state.nearest && state.nearest.dist < scanRange()) {
    const p = state.nearest.planet;
    state.hint = p.scanned
      ? `E — inspect ${p.name}  ·  F — mine ${p.name}`
      : `E — scan ${p.name} (2 fuel)`;
  } else if (ship.autopilot) {
    state.hint = 'Autopilot engaged — click anywhere to change course';
  } else {
    state.hint = null;
  }

  // Stranded: out of fuel, far from help.
  if (ship.fuel <= 0 && !nearStation(system, ship.x, ship.y)) {
    if (state.strandedAt === null) state.strandedAt = state.time;
    if (state.time - state.strandedAt > 3) {
      state.won = false;
      state.screen = 'end';
    }
  } else {
    state.strandedAt = null;
  }

  // Hull gone.
  if (ship.hull <= 0) {
    ship.hull = 0;
    state.won = false;
    state.screen = 'end';
  }
}

// --- actions ---
function doScan() {
  if (state.screen !== 'play' || state.scan) return;
  const near = state.nearest;
  if (!near || near.dist > scanRange()) return;
  if (state.detailPlanet === near.planet) {
    state.detailPlanet = null;
    return;
  }
  beginScan(state, near);
  sfx.click();
}

function doStationAction(key) {
  const system = state.galaxy.systems[state.systemId];
  if (!nearStation(system, state.ship.x, state.ship.y)) return;
  if (key === 'KeyE') {
    const value = sellCargo(state);
    if (value > 0) {
      logLine(state.log, 'gold', `Sold cargo for ${value} cr.`);
      sfx.coin();
    }
  }
  if (key === 'KeyR') {
    if (refuel(state)) {
      logLine(state.log, 'info', 'Tank full — 40 cr. Hull patched.');
      sfx.coin();
    } else if (state.ship.credits < REFUEL_PRICE) {
      logLine(state.log, 'warn', 'Not enough credits to refuel.');
    }
  }
}

function toggleMap() {
  if (state.screen === 'play') {
    state.screen = 'map';
    sfx.click();
  } else if (state.screen === 'map') {
    state.screen = 'play';
    sfx.click();
  }
}

// --- input ---
window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  state.keys[e.code] = true;
  if (e.code === 'Enter' && state.screen === 'title') {
    state.screen = 'play';
    logLine(state.log, 'info', 'Launched. Fly to a planet and press E to scan it.');
    sfx.jump();
  } else if (e.code === 'KeyR' && state.screen === 'end') {
    state = newGame(SEED);
  } else if (e.code === 'KeyM') {
    if (state.screen === 'play' || state.screen === 'map') toggleMap();
  } else if (e.code === 'KeyH') {
    if (state.screen === 'play') state.screen = 'help';
    else if (state.screen === 'help') state.screen = 'play';
  } else if (e.code === 'Escape') {
    if (state.screen === 'map' || state.screen === 'help') state.screen = 'play';
    else if (state.detailPlanet) state.detailPlanet = null;
  } else if (e.code === 'KeyE' && state.screen === 'play') {
    const system = state.galaxy.systems[state.systemId];
    if (nearStation(system, state.ship.x, state.ship.y)) doStationAction('KeyE');
    else doScan();
  } else if (e.code === 'KeyR' && state.screen === 'play') {
    doStationAction('KeyR');
  } else if (e.code === 'KeyX') {
    toggleMute();
  }
});

window.addEventListener('keyup', (e) => {
  state.keys[e.code] = false;
});

canvas.addEventListener('click', (e) => {
  unlockAudio();
  const rect = canvas.getBoundingClientRect();
  const sx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
  const sy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  if (state.screen === 'title') {
    state.screen = 'play';
    logLine(state.log, 'info', 'Launched. Fly to a planet and press E to scan it.');
    sfx.jump();
    return;
  }
  if (state.screen === 'end') return;
  if (state.screen === 'map') {
    const mapX = 150;
    const mapY = 160;
    const mapW = VIEW_W - 300;
    const mapH = VIEW_H - 260;
    let best = null;
    let bestD = 34;
    for (const s of state.galaxy.systems) {
      const x = mapX + (s.gx / 4200) * mapW;
      const y = mapY + (s.gy / 2600) * mapH;
      const d = Math.hypot(x - sx, y - sy);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best) jumpTo(best.id);
    return;
  }
  if (state.screen === 'play') {
    const w = toWorld(sx, sy);
    state.ship.autopilot = { x: Math.max(80, Math.min(SYSTEM_W - 80, w.x)), y: Math.max(80, Math.min(SYSTEM_H - 80, w.y)) };
    sfx.click();
  }
});

// --- frame loop ---
let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  update(dt);
  render(g, state);
  requestAnimationFrame(frame);
}

// --- screenshot driver: play the real game, fast, then hold the frame ---
function runShot(name) {
  const api = {
    state: () => state,
    setState: (s) => { state = s; },
    step: (seconds, keys) => {
      state.keys = keys || {};
      const steps = Math.ceil(seconds / 0.016);
      for (let i = 0; i < steps; i++) update(0.016);
      state.keys = {};
    },
    press: (code) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    },
    clickAt: (sx, sy) => {
      const rect = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new MouseEvent('click', {
        clientX: rect.left + (sx / VIEW_W) * rect.width,
        clientY: rect.top + (sy / VIEW_H) * rect.height,
        bubbles: true,
      }));
    },
    jump: jumpTo,
  };
  runShotScript(name, api);
  state.keys = {};
  render(g, state);
  window.__starfallShotDone = true;
}

if (SHOT) {
  runShot(SHOT);
} else {
  requestAnimationFrame(frame);
}

// Exposed for debugging and for the screenshot driver.
window.__starfall = { get state() { return state; }, newGame, jumpTo };
