# Music System

## Adding Songs

1. Drop `.mp3`, `.wav`, or `.ogg` files into the `Music/` folder.
2. Run: `npm run generate-manifest`
3. The game will automatically pick up the new tracks.

Display names are derived from filenames: extensions are stripped, dashes/underscores become spaces, and trailing numeric IDs are removed.

## BPM

All tracks **must be 128 BPM**. The beat system uses a fixed 128 BPM clock (`CONFIG.BPM` in `js/config.js`). Tracks at a different tempo will feel out of sync with the beat indicator, obstacle spawning, and combo timing windows.

## How Beat Timing Works

The `BeatManager` (in `js/managers/beat-manager.js`) is driven by **game elapsed time** (`performance.now()`), not by audio playback position. This means:

- Switching songs mid-game has **zero impact** on beat accuracy.
- PERFECT (80ms) and GOOD (180ms) timing windows remain stable regardless of which track is playing.
- The beat clock resets when a new game/stage starts via `BeatManager.reset()`.

Music and beat timing are intentionally decoupled for maximum stability.

## Manifest Format

`Music/manifest.json` (auto-generated, do not edit manually):

```json
{
  "bpm": 128,
  "tracks": [
    {
      "file": "Music/Track Name.mp3",
      "name": "Track Name",
      "size": 1234567
    }
  ]
}
```

## In-Game Controls

- **Start screen**: Full controller (song name, prev/next, play/pause, volume slider)
- **During gameplay**: Compact view (song name + skip button)
- **Game over**: Controller hidden

Volume is persisted to `localStorage` (`beat-runner-music-volume`).

## Crossfade

Track switching uses a 150ms volume crossfade between two `<audio>` elements to avoid gaps or pops. The next track is preloaded in the background.
