[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wellinprojxk-blip/emberfall-space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wellinprojxk-blip/emberfall-space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# EMBERFALL — Chart the Dying Reach Before the Star Goes Nova

A space exploration game built for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): chart 12 worlds, rescue 3 stranded crews, recover 5 relics, and reach the Jump Gate before the star at the heart of the Reach goes nova.

## How to play

- **WASD / arrows** — thrust and steer (the ship drifts)
- **Mouse hold** — thrust toward the cursor
- **SHIFT** — boost (burns extra fuel)
- **E** — scan a nearby world (hold the ring to chart it)
- **SPACE** — dock near a station
- **Click** — autopilot to the clicked point

Fuel burns on thrust. Gas giants and ice worlds refuel you when charted. Asteroid fields damage the hull. Solar flares are telegraphed 5 seconds ahead — get behind a world. Three relics open a shortcut lane to the Jump Gate. The star pulses, reddens, and the screen closes in as the nova timer falls — the warning never rests on colour alone.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # http://localhost:8080
```

No build step, no network requests — everything is a static file under `game/`.

## Layout

- `game/index.html`, `game/style.css` — page and look
- `game/src/main.js` — boot and game loop
- `game/src/worlds.js` — the 12 worlds, crews, and relics
- `game/src/game.js` — state: fuel, hull, timer, win/lose
- `game/src/render.js` — the map, ship, HUD, and panels
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — the nova's synthesised audio cues (WebAudio, no files)
- `game/src/shots.js` — the four screenshot scenes
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
