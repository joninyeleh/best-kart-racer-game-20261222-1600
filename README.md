# Cinder Circuit — Ember Kart Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/joninyeleh/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/joninyeleh/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A pseudo-3D canvas kart racer with WebAudio synth, drift mechanics, AI racing line, and item system.

## Controls

| Key | Action |
|-----|--------|
| ← → or A/D | Steer left/right |
| ↑ | Accelerate |
| ↓ | Brake/Reverse |
| Shift | Drift |
| Esc | Pause |

## Features

- **Pseudo-3D road rendering** - Mode-7 style canvas scaling for depth illusion
- **WebAudio synth** - All sound generated procedurally, no external assets
- **Drift mechanics** - Shift to drift, mini-turbo on release (blue/orange sparks)
- **AI racing line** - Rubber-banding AI karts with per-kart skill
- **Item system** - Position-weighted roll: Pepper Boost, Bubble Shield, Ember Seeker, Oil Slick
- **Hit/spin mechanic** - Invulnerability frames after collision
- **HUD** - Lap, speed, item, timer display
- **Minimap** - Kart positions overview
- **Countdown lights** - 3-2-1-GO sequence before race start
- **Screenshot capture** - F2 key or toolbar button

## How to Run

```bash
# Install dependencies if needed
npm install

# Start the static server
node serve.ts

# Open in browser
open http://localhost:8080

# Or with custom port
node serve.ts --port 3000
```

Press F2 to take screenshots during gameplay.

## Game Design

- **Track**: Cinder Circuit - a looping circuit with 4 turns, elevation changes
- **Karts**: 4 AI opponents + player, each with unique skill level
- **Items**: 4 types with position-based weighting
- **Laps**: 3 laps per race
- **Difficulty**: Rubber-banding keeps races competitive
