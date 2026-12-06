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

## The four screenshots (each a different moment of one voyage)

1. **Title** — the LANTERNFALL title screen over the flight: the premise, the stakes, press Enter to fly.
2. **Salvage** — a derelict wreck in a debris belt under an ion storm: the wreck's captain speaks. Salvaging her
   ship opens a live transmission with her last log, and the log marks a fuel cache on the chart.
3. **Star chart** — the Drift Cluster with the quest list beside it: find the Lantern (2/3 fragments), decode a
   relay, salvage a wreck, chart 26 systems, sell 50 data, relight the beacon before day 60.
4. **Surface** — landed at a station world: sell data, buy fuel, repair the hull, and fit outfitter upgrades
   (Storm Shielding, Extended Tanks, Long-Range Scanner) that change how the next legs play.

## Systems

- **Flight** — Newtonian thrust, drift and star gravity; fuel burns on every second of thrust; hull dents on
  fast rock strikes and star grazes (`ship-physics.js`).
- **Scanning** — a pulse that sweeps out from the ship and answers every world, belt, storm and wreck it touches;
  fully charting a system pays a data bonus (`scanner.js`).
- **Star chart & quests** — warp costs in fuel and days, fuel-range ring, signal-bearing cones from decoded
  relays, route trace, and a six-quest list with live progress (`star-map.js`, `quests.js`).
- **Hazards** — debris belts, ion storms, derelict wrecks. Each wreck has a named captain and a last log that
  arrives as a transmission when you salvage it (`hazards.js`).
- **Surface economy & outfitter** — mine ice, skim gas giants, salvage crystals, survey biospheres, sell data,
  buy fuel, repair hull; stations sell three permanent upgrades with real effects (`surface.js`).
- **Save** — the voyage autosaves to localStorage on every warp, landing and surface action; the title screen
  offers `[C] Continue` with the saved day and system, and keeps a best-voyage score (`save.js`).
- **Audio** — all sound is synthesized with WebAudio: engine hum, scan ping, warp sweep, discovery chime, low-fuel
  alarm. No audio files (`audio-synth.js`).
- **Seeded galaxy** — 26 systems, original star and world names, deterministic per seed: the same seed always
  grows the same cluster (`galaxy-gen.js`, `rng.js`).
- **End states** — relight the Lantern to win (voyage summary + route map + survey score), or lose the hull, the
  fuel, or the 60 days (`game-state.js`).

## Controls

| Key | Action |
| --- | --- |
| W / Up | Main engine thrust |
| A D / Left Right | Rotate |
| S / Down | Retro brake |
| Space | Scan pulse |
| L | Land / skim when close and slow |
| M | Star chart (click a star to plot, click again or Enter to warp) |
| 1-9 or click | Surface operations (incl. outfitter upgrades at stations) |
| T | Lift off |
| C | Continue the saved voyage (title screen) |

## Layout

- `game/src/galaxy-gen.js`: cluster, star and world generation, original names
- `game/src/ship-physics.js`: thrust, drift, star gravity, fuel burn
- `game/src/scanner.js`: scan pulse and world readouts
- `game/src/star-map.js`: warp costs, fuel range, signal cones
- `game/src/quests.js`: the six-quest list and its live progress
- `game/src/surface.js`: landing, surface operations, station outfitter upgrades
- `game/src/save.js`: autosave, continue, best-voyage record (localStorage)
- `game/src/game-state.js`: run state, scans, warps, win and lose rules
- `game/src/hazards.js`: debris belts, ion storms, derelict salvage, named captains, fuel caches
- `game/src/particles.js`: exhaust sparks, rock-strike grit and salvage glitter (seeded)
- `game/src/render-hazards.js`: drawing for belts, storms and wrecks
- `game/src/render-*.js`, `hud.js`: drawing; `audio-synth.js`: synthesized sound
- `game/src/shots.js`: deterministic screenshot scenes (`?shot=title|cover|scan|chart|surface|salvage|end&seed=1`)
- `main.ts`: copies the game and screenshots to the output and writes `dossier.json`

## License

MIT, see `LICENSE`.
