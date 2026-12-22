# Cinder Circuit — Ember Kart Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/joninyeleh/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/joninyeleh/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original kart racer in plain HTML5 canvas and JavaScript. No libraries,
no build step, no network requests: every kart, palm, torch and item box is
drawn in code, and every sound is synthesized with WebAudio.

Eight karts race three laps around a sunset volcanic island — sweepers,
a caldera climb, lava-fall drops, and a hairpin with an orange dirt
**ash shortcut** that cuts the corner if you dare hold the lane. You start
8th on the grid and earn every place: drift through corners and release
for a blue (or orange) mini-turbo, hit the glowing `?` boxes for
comeback-weighted items, and cross the finish first.

## Items

Item boxes respawn and roll by race position — leaders mostly defend,
the back of the pack gets a real way back:

- **Pepper Boost** — a fiery burst of top speed.
- **Bubble Shield** — eats exactly one hit.
- **Ember Seeker** — a homing fireball that spins the kart ahead once.
- **Oil Slick** — dropped behind you; whoever crosses it spins out.

Blue chevron **boost pads** reward the brave racing line, and checkpoint
arches mark each third of the lap.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| Shift (hold + steer) | Drift — release for a mini-turbo |
| Space / E | Use item |
| P / Esc | Pause |
| M | Mute |
| R | Restart race |
| Enter / click | Start, race again |

Pick **Rookie**, **Pro** or **Legend** on the title screen — it changes
rival pace, rubber-banding and how eagerly rivals use their items.
The HUD shows position, lap, race time, best lap, item slot, speed and a
live minimap with all eight karts (the orange stretch is the shortcut).

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Then open that address in a desktop browser. Any static file server
pointed at `game/` works just as well; the game plays fully offline.

Hand-in (make.fun): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored library in `vendor/makefun-game.ts`.

Screenshots are staged from the real game with
`?shot=cover|grid|item|finish&seed=1` (see `shots.json`).

## Layout

- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes the dossier)
- `serve.ts` — tiny static server for local play
- `game/index.html` — page shell; loads `game/src/main.js`
- `game/src/main.js` — race director: state, frame loop, laps, events
- `game/src/track.js` — the circuit: sections, shortcut, minimap geometry
- `game/src/karts.js` — player physics, drift, rival AI, collisions, positions
- `game/src/items.js` — item boxes, comeback roll, seeker/oil/shield/boost
- `game/src/render.js` — pseudo-3D road renderer and all canvas art
- `game/src/hud.js` — HUD, minimap, title, countdown, pause, standings
- `game/src/audio.js` — synthesized engine, jingles, fanfare, music loop
- `game/src/input.js` — keyboard and mouse
- `game/src/config.js` — tuning, racers, items, difficulties
- `game/src/random.js` — seeded RNG and small helpers
- `game/src/fx.js` — track-space particles (sparks, dust, flames, stars)
- `game/src/shots.js` — screenshot staging of real race states
- `screenshots/` — four 1280×720 renders of the game itself
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
