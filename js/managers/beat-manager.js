// ========================================
// BEAT SYNC - Rhythm System
// ========================================
const BeatManager = {
    lastBeatTime: 0,
    beatCount: 0,
    intensity: 1,
    currentElapsed: 0,     // Track elapsed for timing queries
    spawnFlag: false,      // Set true on beats that should trigger obstacle spawn

    // Audio-game sync constants
    DRIFT_CHECK_BEATS: 16,   // Check drift every 16 beats (~7.5s at 128 BPM)
    MAX_DRIFT_MS: 30,        // Correct if drift exceeds 30ms

    update(elapsed) {
        this.currentElapsed = elapsed;
        this.spawnFlag = false;
        const beatInterval = CONFIG.BEAT_INTERVAL;
        const timeSinceBeat = elapsed - this.lastBeatTime;

        if (timeSinceBeat >= beatInterval) {
            this.onBeat();
            this.lastBeatTime = elapsed;
            this.beatCount++;

            // Periodic drift correction against audio playback
            if (this.beatCount > 0 && this.beatCount % this.DRIFT_CHECK_BEATS === 0) {
                this._checkDrift();
            }
        }

        // Calculate beat phase (0-1)
        const phase = timeSinceBeat / beatInterval;
        this.intensity = Math.max(0, 1 - phase * 0.6);

        // Update visuals
        this.updateVisuals();
    },

    /**
     * Get time distance from nearest beat (0 = exactly on beat)
     * Returns value in seconds, always positive
     */
    getTimeSinceNearestBeat() {
        const beatInterval = CONFIG.BEAT_INTERVAL;
        const timeSinceLast = this.currentElapsed - this.lastBeatTime;
        const timeToNext = beatInterval - timeSinceLast;
        return Math.min(Math.abs(timeSinceLast), Math.abs(timeToNext));
    },

    /**
     * Check if current moment is "on beat" within tolerance
     */
    isOnBeat(tolerance) {
        return this.getTimeSinceNearestBeat() <= tolerance;
    },

    /**
     * Get collection rating based on timing relative to beat
     * @returns {'perfect'|'good'|null}
     */
    getCollectionRating() {
        const timeDiff = this.getTimeSinceNearestBeat();
        if (timeDiff <= CONFIG.COMBO_PERFECT_WINDOW) return 'perfect';
        if (timeDiff <= CONFIG.COMBO_GOOD_WINDOW) return 'good';
        return null;
    },

    onBeat() {
        if (!GameState.isPlaying) return;

        // Beat indicator
        beatIndicator.classList.add('pulse');
        setTimeout(() => beatIndicator.classList.remove('pulse'), 80);

        // Camera micro-shake
        this.shakeCamera();

        // Sound
        playBeatSound();

        // Subtle flash with current disco ball color
        let flashColor = '#ff00ff';
        if (discoBallGroup && discoBallGroup.visible && discoBallCore && discoBallCore.material) {
            const color = discoBallCore.material.emissive;
            flashColor = `#${color.getHexString()}`;
        }
        flashScreen(0.04, flashColor);

        // Speed increase with plateaus (slower ramp at higher speeds)
        if (GameState.speed < CONFIG.MAX_SPEED) {
            let speedMultiplier;
            if (GameState.speed < 34) {
                speedMultiplier = 0.08;       // Normal ramp (28-34)
            } else if (GameState.speed < 40) {
                speedMultiplier = 0.04;       // Slower ramp (34-40)
            } else if (GameState.speed < 48) {
                speedMultiplier = 0.02;       // Very slow ramp (40-48)
            } else {
                speedMultiplier = 0.01;       // Crawl to max (48-55)
            }
            GameState.speed += CONFIG.SPEED_INCREMENT * speedMultiplier;
        }

        // Enhanced disco ball beat response
        if (discoBallGroup && discoBallGroup.visible) {
            // Scale pulse
            discoBallGroup.scale.set(1.1, 1.1, 1.1);
            setTimeout(() => {
                if (discoBallGroup) discoBallGroup.scale.set(1, 1, 1);
            }, 90);
        }

        // Rainbow orb beat response
        if (rainbowOrbGroup && rainbowOrbGroup.visible) {
            // Change rainbow orb color every 3 beats (faster than disco's 4 beats)
            if (this.beatCount % 3 === 0) {
                rainbowOrbColorIndex = (rainbowOrbColorIndex + 1) % 7; // 7 colors
                rainbowOrbColorTransition = 0;
            }
        }

        // Beat-synced obstacle spawning flag
        // Spawn interval decreases with difficulty (every 4 beats -> every 2 beats)
        const spawnInterval = this.getBeatSpawnInterval();
        if (this.beatCount > 0 && this.beatCount % spawnInterval === 0) {
            this.spawnFlag = true;
        }
    },

    /**
     * Get beat spawn interval based on difficulty/distance
     */
    getBeatSpawnInterval() {
        const d = GameState.distance;
        if (d < 200) return 5;   // Easy: every 5 beats (~2.3s)
        if (d < 500) return 4;   // Medium: every 4 beats (~1.9s)
        if (d < 800) return 3;   // Hard: every 3 beats (~1.4s)
        return 2;                 // Expert: every 2 beats (~0.9s)
    },

    updateVisuals() {
        // Update floor materials
        const emissiveIntensity = 0.15 + this.intensity * 0.25;
        floorTiles.forEach(tile => {
            const floorMesh = tile.children[0];
            if (floorMesh && floorMesh.material) {
                floorMesh.material.emissiveIntensity = emissiveIntensity;
            }
        });

        // Player glow
        if (playerGlow && playerGlow.material) {
            playerGlow.material.opacity = 0.2 + this.intensity * 0.2;
        }

        // Disco ball - traditional silver appearance with subtle beat response
        if (discoBallGroup && discoBallGroup.visible) {
            const SILVER_COLOR = 0xc0c0c0; // Traditional disco ball silver

            // Apply static silver to all components
            if (discoBallCore && discoBallCore.material) {
                discoBallCore.material.emissive.setHex(SILVER_COLOR);
                discoBallCore.material.emissiveIntensity = 0.8 + this.intensity * 0.4; // Subtle pulse
            }

            if (discoBallTiles && discoBallTiles.material) {
                discoBallTiles.material.emissive.setHex(SILVER_COLOR);
                discoBallTiles.material.emissiveIntensity = 0.6 + this.intensity * 0.3;
            }

            if (discoBallInnerGlow && discoBallInnerGlow.material) {
                discoBallInnerGlow.material.color.setHex(0xe8e8e8); // Light silver glow
                discoBallInnerGlow.material.opacity = 0.2 + this.intensity * 0.15;
            }

            if (discoBallOuterGlow && discoBallOuterGlow.material) {
                discoBallOuterGlow.material.color.setHex(0xffffff); // White bloom
                discoBallOuterGlow.material.opacity = 0.12 + this.intensity * 0.1;
            }

            if (discoBallBeams && discoBallBeams.material) {
                discoBallBeams.material.color.setHex(0xe8e8e8);
                discoBallBeams.material.opacity = 0.3 + this.intensity * 0.2;
            }

            if (discoBallSparkles && discoBallSparkles.material) {
                discoBallSparkles.material.color.setHex(0xffffff); // White sparkles
                discoBallSparkles.material.opacity = 0.8 + this.intensity * 0.2;
            }
        }

        // Enhanced rainbow orb visuals
        if (rainbowOrbGroup && rainbowOrbGroup.visible) {
            // Smooth color transition (0.5 second transition time)
            rainbowOrbColorTransition = Math.min(rainbowOrbColorTransition + 0.016, 0.5);

            // Use 7-color rainbow palette (defined in rainbow-orb.js)
            const RAINBOW_COLORS = [
                { hex: 0xff0000 }, // red
                { hex: 0xff7f00 }, // orange
                { hex: 0xffff00 }, // yellow
                { hex: 0x00ff00 }, // green
                { hex: 0x0000ff }, // blue
                { hex: 0x4b0082 }, // indigo
                { hex: 0x9400d3 }  // violet
            ];

            const currentColor = RAINBOW_COLORS[rainbowOrbColorIndex];
            const nextColor = RAINBOW_COLORS[(rainbowOrbColorIndex + 1) % RAINBOW_COLORS.length];
            const t = Math.min(rainbowOrbColorTransition / 0.5, 1);

            // Smooth color interpolation
            const lerpedColor = new THREE.Color(currentColor.hex).lerp(
                new THREE.Color(nextColor.hex),
                t
            );

            // Apply to core
            if (rainbowOrbCore && rainbowOrbCore.material) {
                rainbowOrbCore.material.emissive.copy(lerpedColor);
                rainbowOrbCore.material.emissiveIntensity = 1.2 + this.intensity * 0.6;
            }

            // Apply to inner glow
            if (rainbowOrbInnerGlow && rainbowOrbInnerGlow.material) {
                rainbowOrbInnerGlow.material.color.copy(lerpedColor);
                rainbowOrbInnerGlow.material.opacity = 0.45 + this.intensity * 0.2;
            }

            // Apply to outer glow
            if (rainbowOrbOuterGlow && rainbowOrbOuterGlow.material) {
                rainbowOrbOuterGlow.material.color.copy(lerpedColor);
                rainbowOrbOuterGlow.material.opacity = 0.25 + this.intensity * 0.15;
            }

            // Apply to trail particles
            if (rainbowOrbTrails && rainbowOrbTrails.material) {
                rainbowOrbTrails.material.color.copy(lerpedColor);
                rainbowOrbTrails.material.opacity = 0.85 + this.intensity * 0.15;
            }
        }
    },

    shakeCamera() {
        const shakeAmount = 0.06;
        camera.position.y = 6 + (Math.random() - 0.5) * shakeAmount;

        setTimeout(() => {
            camera.position.y = 6;
        }, 40);
    },

    // ========================================
    // AUDIO-GAME SYNC
    // ========================================

    /**
     * Align beat timing to when audio actually started playing.
     * Called from gameflow when audio.play() promise resolves.
     * Safe because first beat fires at ~469ms, but this runs at ~50-100ms.
     * @param {number} audioStartTimestamp - performance.now() when audio began
     */
    syncToAudioStart(audioStartTimestamp) {
        GameState.gameStartTime = audioStartTimestamp;
        this.lastBeatTime = 0;
        this.beatCount = 0;
        this.currentElapsed = 0;
    },

    /**
     * Realign beat phase when a track switch occurs during gameplay.
     * Since all tracks are 128 BPM, snaps gameStartTime so that the
     * current moment falls on a beat boundary (matching new track's t=0).
     * @param {number} trackSwitchTimestamp - performance.now() when new track starts
     */
    syncToTrackSwitch(trackSwitchTimestamp) {
        const beatInterval = CONFIG.BEAT_INTERVAL;
        const elapsed = (trackSwitchTimestamp - GameState.gameStartTime) / 1000;

        // Snap gameStartTime so trackSwitchTimestamp falls on a beat boundary
        const beatsSoFar = Math.round(elapsed / beatInterval);
        GameState.gameStartTime = trackSwitchTimestamp - (beatsSoFar * beatInterval * 1000);
        this.lastBeatTime = beatsSoFar * beatInterval;
    },

    /**
     * Lightweight drift correction — compares expected audio position
     * vs actual audio.currentTime and adjusts if drift exceeds threshold.
     */
    _checkDrift() {
        if (typeof MusicManager === 'undefined' || !MusicManager.isPlaying) return;
        const audioTime = MusicManager.getAudioTime();
        if (audioTime < 0) return;

        const drift = audioTime - this.currentElapsed;
        if (Math.abs(drift) > this.MAX_DRIFT_MS / 1000) {
            GameState.gameStartTime -= drift * 1000;
            if (DEBUG) console.log('BeatManager: drift corrected ' + (drift * 1000).toFixed(1) + 'ms');
        }
    },

    reset() {
        this.lastBeatTime = 0;
        this.beatCount = 0;
        this.intensity = 1;
        this.currentElapsed = 0;
        this.spawnFlag = false;
        rainbowOrbColorIndex = 0;
        rainbowOrbColorTransition = 0;
    }
};
