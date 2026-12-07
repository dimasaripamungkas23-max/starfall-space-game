// world.js — builds the galaxy: twelve star systems, each with a star, planets
// with resources and secrets, asteroid belts and, in three of them, a station.
// Everything comes from the seeded generator, so seed 7 always deals the same
// hand of worlds to explore.

import {
  SYSTEM_COUNT, GALAXY_W, GALAXY_H, SYSTEM_W, SYSTEM_H,
  SYSTEM_NAMES, PLANET_NAMES, PLANET_TYPES, RESOURCES, FLAVOUR,
} from './config.js';
import { makeRng } from './random.js';

const STAR_COLOURS = ['#ffd76a', '#ffb36b', '#fff3c4', '#9fc4ff', '#ff9d6b', '#e8f4ff'];

export function buildGalaxy(seed) {
  const rng = makeRng(seed);
  const usedNames = new Set();
  const systems = [];

  for (let i = 0; i < SYSTEM_COUNT; i++) {
    const gx = 260 + (i % 4) * ((GALAXY_W - 520) / 3) + rng.range(-140, 140);
    const gy = 260 + Math.floor(i / 4) * ((GALAXY_H - 520) / 2) + rng.range(-120, 120);
    const starColour = rng.pick(STAR_COLOURS);
    const planets = [];
    const planetCount = rng.int(2, 4);
    for (let p = 0; p < planetCount; p++) {
      let name = rng.pick(PLANET_NAMES);
      while (usedNames.has(name)) name = rng.pick(PLANET_NAMES);
      usedNames.add(name);
      const type = rng.weighted(PLANET_TYPES);
      const kind = PLANET_TYPES[type];
      const orbit = 260 + p * rng.range(210, 300);
      const resources = {};
      const resourceCount = type === 'relic' ? rng.int(2, 3) : rng.int(1, 3);
      const pool = Object.keys(RESOURCES);
      for (let r = 0; r < resourceCount; r++) {
        const key = pool[rng.int(0, pool.length - 1)];
        if (resources[key]) continue;
        const base = key === 'relic' ? rng.int(1, 3) : rng.int(6, 26);
        resources[key] = base;
      }
      planets.push({
        id: `p${i}-${p}`,
        name,
        type,
        typeLabel: kind.label,
        colours: kind.colours,
        radius: type === 'gas' ? rng.int(58, 84) : rng.int(26, 48),
        orbit,
        angle: rng.range(0, Math.PI * 2),
        orbitSpeed: rng.range(0.008, 0.03) * (rng.chance(0.5) ? 1 : -1),
        resources,
        scanned: false,
        mined: 0,
        flavour: rng.pick(FLAVOUR),
        hazard: rng.chance(0.22) ? 'flare' : null,
      });
    }
    const belt = [];
    const beltCount = rng.int(14, 26);
    for (let b = 0; b < beltCount; b++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(560, 860);
      belt.push({
        x: SYSTEM_W / 2 + Math.cos(a) * r,
        y: SYSTEM_H / 2 + Math.sin(a) * r * 0.72,
        r: rng.range(6, 16),
        angle: a,
        speed: rng.range(0.01, 0.05),
        dist: r,
      });
    }
    systems.push({
      id: i,
      name: SYSTEM_NAMES[i],
      gx, gy,
      starColour,
      starRadius: rng.int(46, 70),
      planets,
      belt,
      station: i === 0 || i === 5 || i === 9,
      charted: false,
    });
  }

  return { seed, systems, rng };
}

// Where a planet sits right now (planets drift along their orbits).
export function planetPosition(system, planet, time) {
  const a = planet.angle + planet.orbitSpeed * time;
  return {
    x: SYSTEM_W / 2 + Math.cos(a) * planet.orbit,
    y: SYSTEM_H / 2 + Math.sin(a) * planet.orbit * 0.62,
  };
}

export function systemPosition(galaxy, id) {
  return galaxy.systems[id];
}

// A system counts as charted once every planet in it has been scanned.
export function chartedSystems(galaxy) {
  return galaxy.systems.filter((s) => s.planets.every((p) => p.scanned)).length;
}

export function totalPlanets(galaxy) {
  return galaxy.systems.reduce((n, s) => n + s.planets.length, 0);
}

export function scannedPlanets(galaxy) {
  return galaxy.systems.reduce((n, s) => n + s.planets.filter((p) => p.scanned).length, 0);
}
