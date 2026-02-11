// ========================================
// MUSIC MANAGER - Multi-Track Playlist System
// ========================================
const MusicManager = {
    // State
    tracks: [],
    currentIndex: 0,
    isPlaying: false,
    volume: 0.4,
    initialized: false,
    ready: false,          // True after manifest loaded and first track set
    pendingPlay: false,    // Queue play if manifest hasn't loaded yet

    // Audio elements (dual for crossfade)
    audioA: null,
    audioB: null,
    activeAudio: null,
    nextAudio: null,

    // Crossfade
    crossfadeTimer: null,
    CROSSFADE_MS: 150,

    // Sync callback — called with performance.now() timestamp when a new track starts playing
    onSyncCallback: null,

    // UI
    ui: null,

    // ========================================
    // INITIALIZATION
    // ========================================
    init() {
        if (this.initialized) return;

        // Load saved volume
        const savedVol = Storage.getNumber(Storage.KEYS.MUSIC_VOLUME, 0.4);
        this.volume = Math.max(0, Math.min(1, savedVol));

        // Load saved track index
        this.currentIndex = Storage.getNumber(Storage.KEYS.MUSIC_TRACK, 0);

        // Setup dual audio elements
        this.audioA = document.getElementById('bg-music');
        if (!this.audioA) {
            this.audioA = document.createElement('audio');
            this.audioA.id = 'bg-music';
            document.body.appendChild(this.audioA);
        }
        this.audioB = document.createElement('audio');
        this.audioB.preload = 'auto';
        document.body.appendChild(this.audioB);

        this.activeAudio = this.audioA;
        this.nextAudio = this.audioB;

        // Auto-advance on track end
        this.audioA.addEventListener('ended', () => this._onTrackEnded(this.audioA));
        this.audioB.addEventListener('ended', () => this._onTrackEnded(this.audioB));

        // Fetch manifest and build playlist
        this._loadManifest();

        this.initialized = true;
    },

    async _loadManifest() {
        try {
            const resp = await fetch('Music/manifest.json');
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            this.tracks = data.tracks || [];

            if (this.tracks.length === 0) {
                console.warn('MusicManager: No tracks in manifest');
                return;
            }

            // Clamp saved index
            if (this.currentIndex >= this.tracks.length) {
                this.currentIndex = 0;
            }

            // Load first track
            this._loadTrack(this.activeAudio, this.currentIndex);
            this.activeAudio.volume = this.volume;

            // Preload next
            this._preloadNext();

            this.ready = true;

            // Create UI
            this.createUI();
            this.updateUI();

            // If play was requested before manifest loaded, start now
            if (this.pendingPlay) {
                this.pendingPlay = false;
                this.restart();
            }
        } catch (e) {
            console.error('MusicManager: Failed to load manifest:', e);
        }
    },

    // ========================================
    // PLAYBACK CONTROLS
    // ========================================
    play() {
        if (!this.activeAudio) return Promise.resolve();
        if (!this.ready) { this.pendingPlay = true; return Promise.resolve(); }
        if (this.tracks.length === 0) return Promise.resolve();
        this.activeAudio.volume = this.volume;
        const p = this.activeAudio.play().catch(e => console.log('Music play:', e));
        this.isPlaying = true;
        this.updateUI();
        return p || Promise.resolve();
    },

    pause() {
        if (this.activeAudio) this.activeAudio.pause();
        this.isPlaying = false;
        this.pendingPlay = false;
        this.updateUI();
    },

    restart() {
        if (!this.activeAudio) return Promise.resolve();
        if (!this.ready) { this.pendingPlay = true; return Promise.resolve(); }
        if (this.tracks.length === 0) return Promise.resolve();
        this.activeAudio.currentTime = 0;
        this.activeAudio.volume = this.volume;
        const p = this.activeAudio.play().catch(e => console.log('Music play:', e));
        this.isPlaying = true;
        this.updateUI();
        return p || Promise.resolve();
    },

    next() {
        if (this.tracks.length <= 1) return;
        const nextIndex = (this.currentIndex + 1) % this.tracks.length;
        this._switchToTrack(nextIndex);
    },

    prev() {
        if (this.tracks.length <= 1) return;
        const prevIndex = (this.currentIndex - 1 + this.tracks.length) % this.tracks.length;
        this._switchToTrack(prevIndex);
    },

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.activeAudio) this.activeAudio.volume = this.volume;
        Storage.set(Storage.KEYS.MUSIC_VOLUME, String(this.volume));
        this.updateUI();
    },

    // ========================================
    // TRACK SWITCHING & CROSSFADE
    // ========================================
    _switchToTrack(newIndex) {
        if (newIndex === this.currentIndex) return;

        const wasPlaying = this.isPlaying;
        this.currentIndex = newIndex;
        Storage.set(Storage.KEYS.MUSIC_TRACK, String(this.currentIndex));

        // Load new track into the inactive audio element
        this._loadTrack(this.nextAudio, this.currentIndex);
        this.nextAudio.currentTime = 0;

        if (wasPlaying) {
            this._crossfade(this.activeAudio, this.nextAudio, () => {
                this._swapAudioElements();
                this._preloadNext();
            });
        } else {
            // Not playing — just swap silently
            this.activeAudio.pause();
            this._swapAudioElements();
            this._preloadNext();
        }

        this.updateUI();
    },

    _crossfade(fromAudio, toAudio, callback) {
        // Cancel any active crossfade
        if (this.crossfadeTimer) {
            clearInterval(this.crossfadeTimer);
            this.crossfadeTimer = null;
        }

        const steps = Math.max(1, Math.ceil(this.CROSSFADE_MS / 16));
        let step = 0;
        const startVol = fromAudio.volume;

        toAudio.volume = 0;
        const playPromise = toAudio.play().catch(e => console.log('Crossfade play:', e));

        // Notify when new track actually starts outputting audio
        if (playPromise && this.onSyncCallback) {
            playPromise.then(() => {
                if (this.onSyncCallback) this.onSyncCallback(performance.now());
            });
        }

        this.crossfadeTimer = setInterval(() => {
            step++;
            const progress = Math.min(step / steps, 1);
            fromAudio.volume = startVol * (1 - progress);
            toAudio.volume = this.volume * progress;

            if (step >= steps) {
                clearInterval(this.crossfadeTimer);
                this.crossfadeTimer = null;
                fromAudio.pause();
                fromAudio.volume = this.volume;
                this.isPlaying = true;
                if (callback) callback();
            }
        }, 16);
    },

    _swapAudioElements() {
        const temp = this.activeAudio;
        this.activeAudio = this.nextAudio;
        this.nextAudio = temp;
    },

    _loadTrack(audioEl, index) {
        if (index < 0 || index >= this.tracks.length) return;
        const track = this.tracks[index];
        audioEl.src = track.file;
    },

    _preloadNext() {
        if (this.tracks.length <= 1) return;
        const nextIndex = (this.currentIndex + 1) % this.tracks.length;
        this._loadTrack(this.nextAudio, nextIndex);
        this.nextAudio.load();
    },

    _onTrackEnded(audioEl) {
        // Only advance if this is the currently active audio element
        if (audioEl === this.activeAudio) {
            this.next();
        }
    },

    // ========================================
    // GETTERS
    // ========================================
    getCurrentTrackName() {
        if (this.tracks.length === 0) return 'No Music';
        return this.tracks[this.currentIndex]?.name || 'Unknown';
    },

    getAudioTime() {
        if (!this.activeAudio || !this.isPlaying) return -1;
        return this.activeAudio.currentTime;
    },

    // ========================================
    // UI MODE
    // ========================================
    setMode(mode) {
        if (!this.ui) return;
        this.ui.classList.remove('compact', 'hidden');
        if (mode === 'gameplay') {
            this.ui.classList.add('compact');
        } else if (mode === 'hidden') {
            this.ui.classList.add('hidden');
        }
        // 'menu' mode = no extra class (full controls)
    },

    // ========================================
    // UI CREATION
    // ========================================
    createUI() {
        if (this.ui) return; // Already created

        this.ui = document.createElement('div');
        this.ui.id = 'music-controller';
        this.ui.className = 'music-controller';
        this.ui.innerHTML = `
            <div class="music-track-name" id="music-track-name">Loading...</div>
            <div class="music-controls">
                <button class="music-btn" id="music-prev" aria-label="Previous track">&#9198;</button>
                <button class="music-btn" id="music-play" aria-label="Play/Pause">&#9208;</button>
                <button class="music-btn" id="music-next" aria-label="Next track">&#9197;</button>
            </div>
            <div class="music-volume-wrap">
                <input type="range" id="music-volume" min="0" max="100"
                       value="${Math.round(this.volume * 100)}"
                       class="music-volume-slider" aria-label="Volume">
            </div>
            <button class="music-btn music-btn-skip" id="music-skip" aria-label="Next track">&#9197;</button>
        `;
        document.body.appendChild(this.ui);

        // Event listeners
        document.getElementById('music-prev').addEventListener('click', (e) => {
            e.stopPropagation();
            this.prev();
        });
        document.getElementById('music-play').addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.isPlaying) this.pause(); else this.play();
        });
        document.getElementById('music-next').addEventListener('click', (e) => {
            e.stopPropagation();
            this.next();
        });
        document.getElementById('music-skip').addEventListener('click', (e) => {
            e.stopPropagation();
            this.next();
        });
        document.getElementById('music-volume').addEventListener('input', (e) => {
            e.stopPropagation();
            this.setVolume(Number(e.target.value) / 100);
        });

        // Prevent gameplay input from propagating through music controls
        this.ui.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
        this.ui.addEventListener('touchend', e => e.stopPropagation(), { passive: true });
        this.ui.addEventListener('mousedown', e => e.stopPropagation());
    },

    updateUI() {
        const nameEl = document.getElementById('music-track-name');
        if (nameEl) nameEl.textContent = this.getCurrentTrackName();

        const playBtn = document.getElementById('music-play');
        if (playBtn) playBtn.innerHTML = this.isPlaying ? '&#9208;' : '&#9654;';

        const volSlider = document.getElementById('music-volume');
        if (volSlider) volSlider.value = Math.round(this.volume * 100);
    }
};
