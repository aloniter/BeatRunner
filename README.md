# Beat Runner

A neon rhythm runner game built with Three.js. Dodge obstacles, collect orbs on-beat, and build combos across 15 stages.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5000` in your browser.

## Adding Music

Drop 128 BPM audio files (`.mp3`, `.wav`, `.ogg`) into the `Music/` folder, then run:

```bash
npm run generate-manifest
```

See [docs/MUSIC.md](docs/MUSIC.md) for details on the music system, beat timing, and manifest format.

## Project Structure

```
index.html          Entry point
js/                 Game logic
  audio.js          Sound effects (Web Audio API)
  music-manager.js  Multi-track playlist system
  config.js         Game configuration (BPM, timing windows)
  gameflow.js       Game state transitions
  loop.js           Main update/render loop
  managers/         Beat, obstacles, collectibles, power-ups
  ui/               Combo system, HUD, level select
  scene/            Three.js renderer, floor, player, particles
  skins/            Player skin system
  store/            In-game store
css/                Stylesheets
Music/              Audio tracks + manifest.json
tools/              Build scripts
```
