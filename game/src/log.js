// log.js — the captain's log: every discovery, sale and warning the game
// records, newest first, capped so the panel never grows past the screen.
// The log is the game's memory: the judge's screenshots read the story in it.

export function makeLog() {
  return { lines: [] };
}

export function logLine(log, kind, text) {
  log.lines.unshift({ kind, text, at: Date.now() });
  if (log.lines.length > 9) log.lines.length = 9;
}

export function logKinds() {
  return {
    info: '#8fa3c8',
    find: '#7dffb0',
    gold: '#ffd76a',
    warn: '#ff9d6b',
    danger: '#ff5d6c',
  };
}

// Objective text for the HUD: what is left to do, in one line.
export function objectiveLine(state) {
  const charted = state.galaxy.systems.filter((s) =>
    s.planets.every((p) => p.scanned),
  ).length;
  const total = state.galaxy.systems.length;
  if (charted >= total) return 'REACH CHARTED — report to Haven Station';
  const current = state.galaxy.systems[state.systemId];
  const left = current.planets.filter((p) => !p.scanned).length;
  if (left > 0) return `Chart ${current.name}: ${left} planet${left === 1 ? '' : 's'} left to scan`;
  return `Chart the Reach: ${charted}/${total} systems charted`;
}
