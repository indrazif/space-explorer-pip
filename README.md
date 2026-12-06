# Lanternfall: The Drift Survey

[![bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200) [![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/indrazif/space-explorer-pip/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200) [![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/indrazif/space-explorer-pip/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original browser space-exploration game for the make.fun bounty
[best-space-exploration-game-20261204-1200](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

The Oru-Veil Lantern, the beacon lost ships steer by, has gone dark. You fly the survey skiff *Moth* across a
procedurally grown cluster of 26 star systems. Scan worlds with a sweeping pulse, land to mine ice, skim gas giants,
salvage crystals and sell survey data at stations. Decode relay ruins: each one adds a bearing cone to the star chart,
and three of them pinpoint the Lantern. You have limited fuel and 60 days. Every burn costs fuel, every warp costs
fuel and days, and running dry leaves you stranded.

Between the worlds the void is not empty. Debris belts tear the hull if you cross them fast, ion storms bleed the
tanks and halve the scan range, and drifting derelicts can be salvaged by flying in close and slow: their holds give
fuel and credits, and their logs mark a fuel cache on the star chart, a lure that can change your next jump.

Plain Canvas 2D and WebAudio, no libraries, no network requests, no build step: serve `game/` with any static
server and open `index.html`.

## Controls

| Key | Action |
| --- | --- |
| W / Up | Main engine thrust |
| A D / Left Right | Rotate |
| S / Down | Retro brake |
| Space | Scan pulse |
| L | Land / skim when close and slow |
| M | Star chart (click a star to plot, click again or Enter to warp) |
| 1-6 or click | Surface operations |
| T | Lift off |

## Layout

- `game/src/galaxy-gen.js`: cluster, star and world generation, original names
- `game/src/ship-physics.js`: thrust, drift, star gravity, fuel burn
- `game/src/scanner.js`: scan pulse and world readouts
- `game/src/star-map.js`: warp costs, fuel range, signal cones
- `game/src/surface.js`: landing and surface operations
- `game/src/game-state.js`: run state, scans, warps, win and lose rules
- `game/src/hazards.js`: debris belts, ion storms, derelict salvage and fuel caches
- `game/src/particles.js`: exhaust sparks, rock-strike grit and salvage glitter (seeded)
- `game/src/render-hazards.js`: drawing for belts, storms and wrecks
- `game/src/render-*.js`, `hud.js`: drawing; `audio-synth.js`: synthesized sound
- `game/src/shots.js`: deterministic screenshot scenes (`?shot=cover|scan|chart|surface|salvage|end&seed=1`)
- `main.ts`: copies the game and screenshots to the output and writes `dossier.json`

## License

MIT, see `LICENSE`.
