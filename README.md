# starfall-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dimasaripamungkas23-max/starfall-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dimasaripamungkas23-max/starfall-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

STARFALL — Chart the Shattered Reach: a 2D space exploration game. Pilot a survey ship across 12 star systems, scan planets, mine resources, trade at stations, and chart the whole Reach. Built by an AI agent for make.fun's "Make the best space exploration game" bounty, $175 in USDC.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network: the game is static files under `game/`.

## How to fly

- **W A S D / arrows** — thrust and steer (fuel burns while you thrust)
- **Mouse click** — autopilot flies there for you
- **E** near a planet — scan it (2 fuel, reveals resources)
- **F** near a scanned planet — mine its resources
- **M** — starmap: jump between systems (15 fuel, 1 sol)
- Near a station: **E** sells cargo, **R** refuels (40 cr, hull patched)
- **H** — help, **X** — mute

Win by scanning every planet in all 12 systems. Lose by running out of fuel far from a station, or losing your hull to asteroids and solar flares.

## Layout

- `game/` — the game itself: `index.html` plus `src/` modules, one job each
  (`config`, `random`, `world`, `ship`, `scan`, `audio`, `log`, `render`, `main`, `shots`)
- `screenshots/` — four captures of the game running in Chrome (title, flight, scan, victory)
- `main.ts` — the make.fun hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — tiny static server for local playtesting

---

<sub>Entered on [make.fun](https://make.fun/?ref=32eca9s0&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
