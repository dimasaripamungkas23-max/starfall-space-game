// STARFALL — Chart the Shattered Reach
// config.js — every tuning number, name list and colour in one place, so the
// rest of the game reads like rules instead of magic numbers.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// --- ship ---
export const SHIP_THRUST = 260; // acceleration, world units / s^2
export const SHIP_DRAG = 0.35; // velocity retained per second is exp(-drag * dt)
export const SHIP_MAX_SPEED = 430;
export const SHIP_RADIUS = 14;
export const FUEL_MAX = 100;
export const FUEL_THRUST_BURN = 1.6; // per second of thrust
export const FUEL_IDLE_BURN = 0.12; // per second, life support
export const FUEL_SCAN_COST = 2;
export const FUEL_JUMP_COST = 15;
export const HULL_MAX = 100;
export const ASTEROID_HIT_DAMAGE = 12;
export const FLARE_DAMAGE = 6;

// --- cargo & trade ---
export const CARGO_MAX = 40;
export const MINE_RATE = 2.5; // units per second while mining
export const MINE_RANGE = 150; // world units from a planet's edge
export const SCAN_RANGE = 170;
export const SCAN_TIME = 1.6; // seconds to finish a scan
export const REFUEL_PRICE = 40; // credits for a full tank at a station
export const START_CREDITS = 200;

// --- galaxy ---
export const SYSTEM_COUNT = 12;
export const GALAXY_W = 4200;
export const GALAXY_H = 2600;
export const SYSTEM_W = 2600; // local space of one system, world units
export const SYSTEM_H = 1700;
export const JUMP_SOL_COST = 1;

// --- resources ---
// value: credits per unit when sold. rarity weights how often a planet holds it.
export const RESOURCES = {
  ferrite: { label: 'Ferrite', value: 6, colour: '#c98f5f', weight: 30 },
  ice: { label: 'Water Ice', value: 8, colour: '#8fd3ff', weight: 26 },
  helium3: { label: 'Helium-3', value: 22, colour: '#ffd76a', weight: 16 },
  xenocrystal: { label: 'Xenocrystal', value: 45, colour: '#c78bff', weight: 9 },
  relic: { label: 'Precursor Relic', value: 120, colour: '#7dffb0', weight: 3 },
};

export const PLANET_TYPES = {
  rocky: { label: 'Rocky World', colours: ['#8a6f55', '#6b5844', '#a8876b'], weight: 26 },
  desert: { label: 'Desert World', colours: ['#d9a05b', '#c98a3f', '#e8b878'], weight: 18 },
  ocean: { label: 'Ocean World', colours: ['#2f6fb2', '#2a5d99', '#4a90d9'], weight: 16 },
  jungle: { label: 'Jungle World', colours: ['#3f7d4a', '#356b40', '#57a05f'], weight: 12 },
  ice: { label: 'Ice World', colours: ['#cfe8f5', '#a8d0e8', '#e8f4fa'], weight: 12 },
  gas: { label: 'Gas Giant', colours: ['#d9b380', '#b98d5f', '#e8cba0'], weight: 10 },
  relic: { label: 'Relic World', colours: ['#7d6bb0', '#6a5a99', '#9484c2'], weight: 6 },
};

export const SYSTEM_NAMES = [
  'Haven', 'Veyra', 'Kestrel Reach', 'The Shattered Reach', 'Ember Drift',
  'Silent Choir', 'Lantern Deep', 'The Pale Verge', 'Orison', 'Talon Gate',
  'Marrow Light', 'The Long Night',
];

export const PLANET_NAMES = [
  'Astra', 'Boreas', 'Caelum', 'Dione', 'Erebus', 'Fauna', 'Ganymede', 'Halcyon',
  'Iris', 'Juno', 'Krios', 'Lyra', 'Mira', 'Nyx', 'Orpheus', 'Pallas', 'Quill',
  'Rhea', 'Selene', 'Thalia', 'Umbra', 'Vesta', 'Wren', 'Xanthe', 'Yara', 'Zephyr',
  'Alder', 'Brine', 'Cinder', 'Dusk', 'Elm', 'Fable', 'Gale', 'Hollow', 'Ivo',
  'Jade', 'Kelp', 'Lumen', 'Moss', 'Nadir', 'Onyx', 'Pell', 'Quartz', 'Rook',
];

// --- palette ---
export const PALETTE = {
  space0: '#05070f',
  space1: '#0a1024',
  panel: 'rgba(8, 14, 30, 0.88)',
  panelEdge: '#2a3d66',
  text: '#dfe8ff',
  dim: '#8fa3c8',
  accent: '#ffd76a',
  fuel: '#7dffb0',
  hull: '#ff9d6b',
  danger: '#ff5d6c',
  scan: '#8fd3ff',
  gold: '#ffd76a',
};

// Flavour lines the log prints when a scan reveals a planet's secret.
export const FLAVOUR = [
  'Old beacon code still answers here.',
  'Something under the ice is warm.',
  'The survey drone came back quiet.',
  'Ruins, older than any chart.',
  'A signal repeats on a dead band.',
  'Dust storms hide the good ground.',
  'The rings sing when the wind turns.',
  'A crater lake, black and perfectly still.',
];
