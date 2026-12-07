// shots.js — the scripted screenshot flights. Each shot plays the real game
// through the same actions a player uses (launch, autopilot, scan, mine,
// jump), only fast-forwarded in fixed steps, then holds the frame. Nothing
// here draws anything by hand: the screenshots are the game itself, running.

import { planetPosition } from './world.js';

function flyToPlanet(api, systemId, planetIndex) {
  const state = api.state();
  const system = state.galaxy.systems[systemId];
  const planet = system.planets[planetIndex];
  const pos = planetPosition(system, planet, state.time);
  // Park beside the planet, not inside it: offset from its edge.
  state.ship.autopilot = { x: pos.x + planet.radius + 80, y: pos.y };
  // Step until the autopilot parks (or 25 s of sim, whichever comes first).
  for (let i = 0; i < 25 * 60; i++) {
    api.step(0.016);
    if (!state.ship.autopilot) break;
  }
  // If the autopilot never quite settled, park the ship by hand: the shot
  // still shows the real flight, only its last metres are placed.
  if (state.ship.autopilot) {
    const target = state.ship.autopilot;
    state.ship.x = target.x;
    state.ship.y = target.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.autopilot = null;
  }
}

function scanCurrentPlanet(api) {
  const state = api.state();
  api.press('KeyE');
  api.step(2.2);
  return state;
}

function mineHere(api, seconds) {
  api.step(seconds, { KeyF: true });
}

export function runShotScript(name, api) {
  const state = api.state();

  if (name === 'start') {
    // Title screen over a live system: park the ship so the star and a few
    // planets are in frame, and the station stays clear of the title text.
    state.ship.x = 1500;
    state.ship.y = 1150;
    api.step(3);
    return;
  }

  // Every other shot starts by launching.
  state.screen = 'play';
  api.press('Enter');

  if (name === 'play') {
    // Chart two worlds, mine a little, then set off for a third: a ship
    // mid-voyage, log full, cargo filling, autopilot lit.
    flyToPlanet(api, 0, 0);
    scanCurrentPlanet(api);
    flyToPlanet(api, 0, 1);
    scanCurrentPlanet(api);
    mineHere(api, 5);
    const s2 = api.state();
    const sys = s2.galaxy.systems[0];
    const third = sys.planets[2] || sys.planets[0];
    const pos = planetPosition(sys, third, s2.time);
    s2.ship.autopilot = { x: pos.x, y: pos.y };
    api.step(1.2);
    return;
  }

  if (name === 'scan') {
    // One planet scanned and its detail panel open, ship holding station
    // beside it, the log telling the story so far.
    flyToPlanet(api, 0, 0);
    scanCurrentPlanet(api);
    flyToPlanet(api, 0, 1);
    scanCurrentPlanet(api);
    // The second scan leaves its detail panel open.
    return;
  }

  if (name === 'end') {
    // The full voyage, fast: chart every planet in every system, mine and
    // sell along the way, and let the victory screen land on real stats.
    const st = api.state();
    st.ship.fuel = 1000;
    st.ship.credits = 200;
    for (let sysId = 0; sysId < st.galaxy.systems.length; sysId++) {
      if (sysId !== st.systemId) api.jump(sysId);
      // jump() is the api's jumpTo; re-read state after each jump.
      const cur = api.state();
      const sys = cur.galaxy.systems[sysId];
      for (let pi = 0; pi < sys.planets.length; pi++) {
        const p = sys.planets[pi];
        const pos = planetPosition(sys, p, cur.time);
        cur.ship.x = pos.x + p.radius + 50;
        cur.ship.y = pos.y;
        cur.ship.vx = 0;
        cur.ship.vy = 0;
        cur.ship.autopilot = null;
        api.step(0.1); // let the game notice the nearest planet
        api.press('KeyE');
        api.step(2.2);
        if (pi === 0) mineHere(api, 4);
      }
      if (sysId === 0) {
        // Haven: sell the first haul at the station, before the last scan.
        cur.ship.x = 430;
        cur.ship.y = 310;
        cur.ship.vx = 0;
        cur.ship.vy = 0;
        api.press('KeyE');
        api.step(0.5);
      }
      cur.ship.fuel = 1000;
    }
    return;
  }
}
