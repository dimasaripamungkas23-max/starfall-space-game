// render.js — everything the eye sees, drawn on one canvas: the starfield,
// the system with its planets and belt, the ship, the HUD, the log, the
// starmap, and the title / victory / game-over screens. No images are loaded:
// every planet, star and panel is painted here.

import { VIEW_W, VIEW_H, PALETTE, RESOURCES } from './config.js';
import { planetPosition, chartedSystems } from './world.js';
import { stationPosition } from './scan.js';
import { cargoUnits, shipRadius } from './ship.js';
import { logKinds, objectiveLine } from './log.js';

// A fixed starfield, painted once per seed into an offscreen canvas.
const starCache = new Map();
function starfield(seed) {
  if (starCache.has(seed)) return starCache.get(seed);
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d');
  let s = seed * 2654435761 >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 260; i++) {
    const x = rnd() * VIEW_W;
    const y = rnd() * VIEW_H;
    const r = rnd() * 1.6 + 0.3;
    const a = 0.25 + rnd() * 0.65;
    g.fillStyle = `rgba(223, 232, 255, ${a})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (rnd() < 0.08) {
      g.fillStyle = `rgba(255, 215, 106, ${a})`;
      g.beginPath();
      g.arc(x, y, r + 0.8, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Two faint nebulae, for depth.
  for (const [nx, ny, nr, col] of [[300, 180, 260, '90, 60, 160'], [1050, 640, 300, '40, 90, 140']]) {
    const grad = g.createRadialGradient(nx, ny, 0, nx, ny, nr);
    grad.addColorStop(0, `rgba(${col}, 0.20)`);
    grad.addColorStop(1, `rgba(${col}, 0)`);
    g.fillStyle = grad;
    g.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
  }
  starCache.set(seed, c);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function panel(g, x, y, w, h) {
  g.fillStyle = PALETTE.panel;
  g.strokeStyle = PALETTE.panelEdge;
  g.lineWidth = 1;
  roundRect(g, x, y, w, h, 10);
  g.fill();
  g.stroke();
}

function bar(g, x, y, w, h, frac, colour, label) {
  g.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(g, x, y, w, h, 4);
  g.fill();
  g.fillStyle = colour;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    roundRect(g, x, y, fw, h, 4);
    g.fill();
  }
  g.fillStyle = PALETTE.text;
  g.font = 'bold 12px system-ui, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawPlanet(g, p, pos, time, highlight) {
  // Atmosphere glow.
  const glow = g.createRadialGradient(pos.x, pos.y, p.radius * 0.7, pos.x, pos.y, p.radius * 1.9);
  glow.addColorStop(0, p.colours[0] + '44');
  glow.addColorStop(1, p.colours[0] + '00');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(pos.x, pos.y, p.radius * 1.9, 0, Math.PI * 2);
  g.fill();
  // Body.
  const body = g.createRadialGradient(
    pos.x - p.radius * 0.35, pos.y - p.radius * 0.4, p.radius * 0.1,
    pos.x, pos.y, p.radius,
  );
  body.addColorStop(0, p.colours[2]);
  body.addColorStop(0.55, p.colours[0]);
  body.addColorStop(1, p.colours[1]);
  g.fillStyle = body;
  g.beginPath();
  g.arc(pos.x, pos.y, p.radius, 0, Math.PI * 2);
  g.fill();
  // Surface marks: a few darker patches, fixed per planet.
  g.fillStyle = 'rgba(0,0,0,0.18)';
  const seedMarks = p.id.charCodeAt(1) * 7 + p.id.charCodeAt(3) * 13;
  for (let i = 0; i < 4; i++) {
    const a = (seedMarks + i * 1.7) % (Math.PI * 2);
    const d = p.radius * 0.45;
    g.beginPath();
    g.arc(pos.x + Math.cos(a) * d, pos.y + Math.sin(a) * d * 0.8, p.radius * 0.22, 0, Math.PI * 2);
    g.fill();
  }
  // Gas giants wear rings.
  if (p.type === 'gas') {
    g.strokeStyle = 'rgba(232, 203, 160, 0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(pos.x, pos.y, p.radius * 1.7, p.radius * 0.42, -0.35, 0, Math.PI * 2);
    g.stroke();
  }
  // Scanned planets get a marker; unscanned ones a question ring.
  if (p.scanned) {
    g.strokeStyle = '#7dffb0';
    g.lineWidth = 1.5;
    g.setLineDash([4, 4]);
    g.beginPath();
    g.arc(pos.x, pos.y, p.radius + 9, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  } else if (highlight) {
    g.strokeStyle = PALETTE.scan;
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.arc(pos.x, pos.y, p.radius + 9, time * 0.8, time * 0.8 + Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }
  // Name label.
  g.fillStyle = highlight ? PALETTE.text : PALETTE.dim;
  g.font = `${highlight ? 'bold ' : ''}13px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText(p.name, pos.x, pos.y + p.radius + 12);
  if (p.scanned) {
    g.fillStyle = '#7dffb0';
    g.font = '11px system-ui, sans-serif';
    g.fillText('CHARTED', pos.x, pos.y + p.radius + 28);
  }
}

function drawShip(g, ship, time) {
  const r = shipRadius();
  // Engine trail.
  if (ship.trail.length > 1) {
    g.strokeStyle = 'rgba(255, 183, 77, 0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(ship.trail[0].x, ship.trail[0].y);
    for (const p of ship.trail) g.lineTo(p.x, p.y);
    g.stroke();
  }
  g.save();
  g.translate(ship.x, ship.y);
  g.rotate(ship.angle + Math.PI / 2);
  // Flame.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const grad = g.createLinearGradient(0, r * 0.7, 0, r + flick + 12);
    grad.addColorStop(0, 'rgba(255, 214, 106, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 120, 60, 0.8)');
    grad.addColorStop(1, 'rgba(255, 120, 60, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-6, r * 0.6);
    g.lineTo(0, r + flick + 10);
    g.lineTo(6, r * 0.6);
    g.closePath();
    g.fill();
  }
  // Hull: a swept survey ship, gold trim, blue glass.
  g.fillStyle = '#e8eefc';
  g.strokeStyle = '#5a6b94';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, -r - 4);
  g.lineTo(r * 0.75, r * 0.7);
  g.lineTo(r * 0.35, r * 0.45);
  g.lineTo(-r * 0.35, r * 0.45);
  g.lineTo(-r * 0.75, r * 0.7);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#2f6fb2';
  g.beginPath();
  g.arc(0, -r * 0.25, 4.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = PALETTE.accent;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-r * 0.5, r * 0.55);
  g.lineTo(r * 0.5, r * 0.55);
  g.stroke();
  g.restore();
}

function drawStation(g, pos, time) {
  g.save();
  g.translate(pos.x, pos.y);
  g.rotate(Math.sin(time * 0.4) * 0.06);
  g.strokeStyle = '#c8d4f0';
  g.lineWidth = 2;
  // Ring habitat.
  g.beginPath();
  g.arc(0, 0, 42, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 30, 0, Math.PI * 2);
  g.stroke();
  // Spokes and hub.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + time * 0.05;
    g.beginPath();
    g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    g.lineTo(Math.cos(a) * 42, Math.sin(a) * 42);
    g.stroke();
  }
  g.fillStyle = PALETTE.accent;
  g.beginPath();
  g.arc(0, 0, 10, 0, Math.PI * 2);
  g.fill();
  g.restore();
  g.fillStyle = PALETTE.text;
  g.font = 'bold 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('HAVEN STATION', pos.x, pos.y + 58);
  g.fillStyle = PALETTE.dim;
  g.font = '11px system-ui, sans-serif';
  g.fillText('trade · refuel', pos.x, pos.y + 74);
}

function drawHud(g, state) {
  const ship = state.ship;
  const system = state.galaxy.systems[state.systemId];
  // Top bar.
  panel(g, 12, 10, VIEW_W - 24, 54);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 17px system-ui, sans-serif';
  g.fillText('STARFALL', 26, 30);
  g.fillStyle = PALETTE.dim;
  g.font = '12px system-ui, sans-serif';
  g.fillText(`${system.name}  ·  Sol ${state.sol}`, 26, 50);
  bar(g, 250, 22, 190, 16, ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.ceil(ship.fuel)}`);
  bar(g, 250, 42, 190, 16, ship.hull / 100, ship.hull < 30 ? PALETTE.danger : PALETTE.hull, `HULL ${Math.ceil(ship.hull)}`);
  bar(g, 460, 22, 150, 16, cargoUnits(ship) / 40, '#8fd3ff', `CARGO ${Math.floor(cargoUnits(ship))}/40`);
  g.fillStyle = PALETTE.text;
  g.font = 'bold 15px system-ui, sans-serif';
  g.fillText(`◈ ${ship.credits} cr`, 640, 30);
  g.fillStyle = PALETTE.dim;
  g.font = '12px system-ui, sans-serif';
  g.fillText(`Charted ${chartedSystems(state.galaxy)}/${state.galaxy.systems.length} systems`, 640, 50);
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 13px system-ui, sans-serif';
  g.textAlign = 'right';
  g.fillText(objectiveLine(state), VIEW_W - 28, 30);
  g.fillStyle = PALETTE.dim;
  g.font = '12px system-ui, sans-serif';
  g.fillText('M map · E scan · F mine · H help', VIEW_W - 28, 50);
  g.textAlign = 'left';
}

function drawLog(g, state) {
  const log = state.log;
  if (log.lines.length === 0) return;
  const x = 12;
  const y = VIEW_H - 24 - log.lines.length * 20 - 12;
  panel(g, x, y, 430, log.lines.length * 20 + 12);
  const colours = logKinds();
  g.font = '13px system-ui, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  log.lines.forEach((line, i) => {
    g.fillStyle = colours[line.kind] || PALETTE.text;
    g.fillText(line.text, x + 12, y + 14 + i * 20);
  });
}

function drawPrompt(g, state) {
  const hint = state.hint;
  if (!hint) return;
  g.font = 'bold 15px system-ui, sans-serif';
  const w = g.measureText(hint).width + 28;
  const x = (VIEW_W - w) / 2;
  const y = VIEW_H - 66;
  panel(g, x, y, w, 34);
  g.fillStyle = PALETTE.text;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(hint, VIEW_W / 2, y + 18);
  g.textAlign = 'left';
}

function drawScanPanel(g, state) {
  const planet = state.detailPlanet;
  if (!planet) return;
  const w = 380;
  const h = 300;
  const x = VIEW_W - w - 14;
  const y = 76;
  panel(g, x, y, w, h);
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 18px system-ui, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(planet.name.toUpperCase(), x + 16, y + 32);
  g.fillStyle = PALETTE.dim;
  g.font = '13px system-ui, sans-serif';
  g.fillText(planet.typeLabel, x + 16, y + 54);
  g.fillStyle = PALETTE.text;
  g.font = '13px system-ui, sans-serif';
  let ly = y + 84;
  g.fillText(planet.flavour, x + 16, ly);
  ly += 28;
  g.fillStyle = PALETTE.scan;
  g.font = 'bold 13px system-ui, sans-serif';
  g.fillText('RESOURCES', x + 16, ly);
  ly += 22;
  g.font = '13px system-ui, sans-serif';
  for (const [key, amount] of Object.entries(planet.resources)) {
    const res = RESOURCES[key];
    g.fillStyle = res.colour;
    g.fillText(`● ${res.label}`, x + 16, ly);
    g.fillStyle = PALETTE.text;
    g.fillText(`${Math.floor(amount)} units · ${res.value} cr each`, x + 170, ly);
    ly += 20;
  }
  if (Object.keys(planet.resources).length === 0 || Object.values(planet.resources).every((v) => v <= 0)) {
    g.fillStyle = PALETTE.dim;
    g.fillText('Depleted — nothing left to mine here.', x + 16, ly);
    ly += 20;
  }
  ly += 12;
  g.fillStyle = PALETTE.dim;
  g.font = '12px system-ui, sans-serif';
  g.fillText('Hold F near the planet to mine. E closes this panel.', x + 16, ly + 8);
  if (planet.hazard === 'flare') {
    g.fillStyle = PALETTE.danger;
    g.fillText('⚠ Solar flare risk in this system.', x + 16, ly + 28);
  }
}

function drawStarmap(g, state) {
  g.fillStyle = 'rgba(3, 5, 12, 0.82)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(g, 90, 60, VIEW_W - 180, VIEW_H - 120);
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 22px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('THE SHATTERED REACH', 120, 104);
  g.fillStyle = PALETTE.dim;
  g.font = '14px system-ui, sans-serif';
  g.fillText('Click a system to jump — 15 fuel, 1 sol. Esc or M closes the map.', 120, 128);
  const mapX = 150;
  const mapY = 160;
  const mapW = VIEW_W - 300;
  const mapH = VIEW_H - 260;
  for (const s of state.galaxy.systems) {
    const x = mapX + (s.gx / 4200) * mapW;
    const y = mapY + (s.gy / 2600) * mapH;
    const charted = s.planets.every((p) => p.scanned);
    g.fillStyle = s.starColour;
    g.beginPath();
    g.arc(x, y, s.id === state.systemId ? 12 : 8, 0, Math.PI * 2);
    g.fill();
    if (s.id === state.systemId) {
      g.strokeStyle = PALETTE.accent;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 20, 0, Math.PI * 2);
      g.stroke();
    }
    if (charted) {
      g.strokeStyle = '#7dffb0';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 15, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = s.id === state.systemId ? PALETTE.text : PALETTE.dim;
    g.font = `${s.id === state.systemId ? 'bold ' : ''}13px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillText(s.name, x, y + 30);
    if (s.station) {
      g.fillStyle = PALETTE.scan;
      g.font = '11px system-ui, sans-serif';
      g.fillText('STATION', x, y + 45);
    }
  }
  g.textAlign = 'left';
}

function drawTitle(g, state) {
  g.fillStyle = 'rgba(3, 5, 12, 0.55)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 64px system-ui, sans-serif';
  g.fillText('STARFALL', VIEW_W / 2, 250);
  g.fillStyle = PALETTE.text;
  g.font = '22px system-ui, sans-serif';
  g.fillText('Chart the Shattered Reach', VIEW_W / 2, 292);
  g.fillStyle = PALETTE.dim;
  g.font = '15px system-ui, sans-serif';
  g.fillText('Twelve systems. One survey ship. Every world worth finding.', VIEW_W / 2, 326);
  panel(g, VIEW_W / 2 - 330, 380, 660, 150);
  g.fillStyle = PALETTE.text;
  g.font = '15px system-ui, sans-serif';
  const lines = [
    'W A S D / arrows — thrust and steer (fuel burns while you thrust)',
    'Mouse click — autopilot to a point · E — scan a planet · F — mine it',
    'M — starmap: jump between systems (15 fuel, 1 sol)',
    'Sell cargo and refuel at Haven Station. Chart all 12 systems to win.',
  ];
  lines.forEach((line, i) => {
    g.fillText(line, VIEW_W / 2, 410 + i * 30);
  });
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 18px system-ui, sans-serif';
  g.fillText('Press ENTER or click to launch', VIEW_W / 2, 590);
  g.fillStyle = PALETTE.dim;
  g.font = '13px system-ui, sans-serif';
  g.fillText('A game built for the make.fun space exploration bounty · seed 7', VIEW_W / 2, 622);
  g.textAlign = 'left';
}

function drawEnd(g, state, won) {
  g.fillStyle = 'rgba(3, 5, 12, 0.72)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  if (won) {
    g.fillStyle = PALETTE.accent;
    g.font = 'bold 52px system-ui, sans-serif';
    g.fillText('THE REACH IS CHARTED', VIEW_W / 2, 250);
    g.fillStyle = PALETTE.text;
    g.font = '20px system-ui, sans-serif';
    g.fillText('Every system surveyed. The map is yours, Captain.', VIEW_W / 2, 292);
  } else {
    g.fillStyle = PALETTE.danger;
    g.font = 'bold 52px system-ui, sans-serif';
    g.fillText(state.ship.hull <= 0 ? 'SHIP LOST' : 'STRANDED', VIEW_W / 2, 250);
    g.fillStyle = PALETTE.text;
    g.font = '20px system-ui, sans-serif';
    g.fillText(
      state.ship.hull <= 0
        ? 'The hull gave out among the rocks. The Reach keeps its secrets.'
        : 'Out of fuel, far from any station. The Reach keeps its secrets.',
      VIEW_W / 2, 292,
    );
  }
  panel(g, VIEW_W / 2 - 260, 340, 520, 190);
  g.fillStyle = PALETTE.text;
  g.font = '16px system-ui, sans-serif';
  const rows = [
    `Systems charted: ${chartedSystems(state.galaxy)} / ${state.galaxy.systems.length}`,
    `Discoveries logged: ${state.discoveries}`,
    `Resources mined: ${Math.floor(state.minedTotal)} units`,
    `Credits earned: ${state.earned} cr`,
    `Time: ${state.sol} sols`,
  ];
  rows.forEach((row, i) => {
    g.fillText(row, VIEW_W / 2, 378 + i * 32);
  });
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 18px system-ui, sans-serif';
  g.fillText('Press R to fly again', VIEW_W / 2, 590);
  g.textAlign = 'left';
}

function drawHelp(g) {
  g.fillStyle = 'rgba(3, 5, 12, 0.8)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(g, VIEW_W / 2 - 320, 150, 640, 420);
  g.fillStyle = PALETTE.accent;
  g.font = 'bold 24px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('HOW TO FLY', VIEW_W / 2 - 290, 196);
  g.fillStyle = PALETTE.text;
  g.font = '15px system-ui, sans-serif';
  const lines = [
    'Thrust: W / ↑ (brake: S / ↓), steer: A D / ← →',
    'Click anywhere: autopilot flies there for you',
    'E near a planet: scan it (2 fuel, reveals resources)',
    'F near a scanned planet: mine its resources',
    'Near a station: E sells cargo, R refuels (40 cr)',
    'M: starmap — jump costs 15 fuel and 1 sol',
    'Asteroids hurt (12 hull). Solar flares hurt (6 hull).',
    'Fuel at 0 far from a station: stranded. Hull at 0: lost.',
    'Win: scan every planet in all 12 systems.',
  ];
  lines.forEach((line, i) => {
    g.fillText(line, VIEW_W / 2 - 290, 232 + i * 32);
  });
  g.fillStyle = PALETTE.dim;
  g.font = '13px system-ui, sans-serif';
  g.fillText('H closes this panel · M toggles mute', VIEW_W / 2 - 290, 540);
  g.textAlign = 'left';
}

// --- main entry: draw one frame of the game state ---
export function render(g, state) {
  const { time } = state;
  // Deep-space backdrop.
  const bg = g.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#05070f');
  bg.addColorStop(1, '#0a1024');
  g.fillStyle = bg;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.drawImage(starfield(state.galaxy.seed), 0, 0);

  const system = state.galaxy.systems[state.systemId];
  const camX = state.ship.x - VIEW_W / 2;
  const camY = state.ship.y - VIEW_H / 2;

  g.save();
  // Parallax: the starfield stays put; the system scrolls with the camera.
  g.translate(-camX, -camY);

  // Orbit guides.
  g.strokeStyle = 'rgba(143, 163, 200, 0.14)';
  g.lineWidth = 1;
  for (const p of system.planets) {
    g.beginPath();
    g.ellipse(1300, 850, p.orbit, p.orbit * 0.62, 0, 0, Math.PI * 2);
    g.stroke();
  }

  // The star: white-hot core fading to its own colour, inside a wide glow.
  const sx = 1300;
  const sy = 850;
  const starGlow = g.createRadialGradient(sx, sy, system.starRadius * 0.4, sx, sy, system.starRadius * 4);
  starGlow.addColorStop(0, system.starColour + '55');
  starGlow.addColorStop(1, system.starColour + '00');
  g.fillStyle = starGlow;
  g.beginPath();
  g.arc(sx, sy, system.starRadius * 4, 0, Math.PI * 2);
  g.fill();
  const starBody = g.createRadialGradient(
    sx - system.starRadius * 0.25, sy - system.starRadius * 0.3, system.starRadius * 0.1,
    sx, sy, system.starRadius,
  );
  starBody.addColorStop(0, '#fffbe8');
  starBody.addColorStop(0.45, system.starColour);
  starBody.addColorStop(1, system.starColour + 'cc');
  g.fillStyle = starBody;
  g.beginPath();
  g.arc(sx, sy, system.starRadius, 0, Math.PI * 2);
  g.fill();

  // Asteroid belt.
  for (const a of system.belt) {
    const ax = 1300 + Math.cos(a.angle + a.speed * time) * a.dist;
    const ay = 850 + Math.sin(a.angle + a.speed * time) * a.dist * 0.72;
    g.fillStyle = '#7a6a58';
    g.beginPath();
    g.arc(ax, ay, a.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.arc(ax - a.r * 0.3, ay - a.r * 0.3, a.r * 0.45, 0, Math.PI * 2);
    g.fill();
  }

  if (system.station) drawStation(g, stationPosition(system), time);

  for (const p of system.planets) {
    const pos = planetPosition(system, p, time);
    const near = state.nearest && state.nearest.planet === p;
    drawPlanet(g, p, pos, time, near);
  }

  // Scan beam while scanning.
  if (state.scan) {
    const pos = planetPosition(system, state.scan.planet, time);
    g.strokeStyle = `rgba(143, 211, 255, ${0.5 + 0.4 * Math.sin(time * 10)})`;
    g.lineWidth = 2;
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(state.ship.x, state.ship.y);
    g.lineTo(pos.x, pos.y);
    g.stroke();
    g.setLineDash([]);
    // Progress ring around the ship.
    g.strokeStyle = PALETTE.scan;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(state.ship.x, state.ship.y, 30, -Math.PI / 2, -Math.PI / 2 + (state.scan.t / state.scan.total) * Math.PI * 2);
    g.stroke();
  }

  // Autopilot destination marker.
  if (state.ship.autopilot) {
    g.strokeStyle = PALETTE.accent;
    g.lineWidth = 2;
    g.setLineDash([5, 5]);
    g.beginPath();
    g.arc(state.ship.autopilot.x, state.ship.autopilot.y, 12, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }

  drawShip(g, state.ship, time);
  g.restore();

  // Screen-space layers.
  drawHud(g, state);
  drawLog(g, state);
  if (state.screen !== 'end') {
    drawPrompt(g, state);
    if (state.detailPlanet) drawScanPanel(g, state);
  }
  if (state.screen === 'map') drawStarmap(g, state);
  if (state.screen === 'help') drawHelp(g);
  if (state.screen === 'title') drawTitle(g, state);
  if (state.screen === 'end') drawEnd(g, state, state.won);
}
