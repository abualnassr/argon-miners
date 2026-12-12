// js/audio.js — Multi-Track Procedural Web Audio Synthesizer & Sound Effects Engine
(function () {
  const MUSIC_TRACKS = [
    { id: 0, name: 'Crystal Caverns', short: 'T1: Caverns', stepMs: 240, fastMs: 190 },
    { id: 1, name: 'Magma Pulse', short: 'T2: Magma', stepMs: 145, fastMs: 120 },
    { id: 2, name: 'Argon Chiptune', short: 'T3: Arcade', stepMs: 140, fastMs: 118 },
    { id: 3, name: 'Deep Core Chill', short: 'T4: Abyss', stepMs: 290, fastMs: 230 }
  ];

  class ArgonAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicVolume = 0.75;
      this.sfxVolume = 0.85;
      this.masterGain = null;
      this.compressor = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.delayNode = null;
      this.delayFeedback = null;
      this.noiseBuffer = null;

      this.gemCombo = 0;
      this.lastGemTime = 0;
      this.lastExplosionTime = -1;
      this.lastThudTime = -1;
      this.musicTimer = null;
      this.nextNoteTime = 0;
      this.musicStep = 0;
      this.isPlayingMusic = false;
      this.exitOpenMode = false;
      this.currentTrack = 0;
      this.intensity = 0;        // 0..1 adaptive tension (combo / boss / lava / cascades)
      this.activeBiome = 1;
      this._wasPlayingBeforeHide = false;
      this.loadSettings();
      this.bindLifecycleListeners();
    }

    bindLifecycleListeners() {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this._wasPlayingBeforeHide = this.isPlayingMusic;
          if (this.ctx.state === 'running') {
            this.ctx.suspend().catch(() => {});
          }
        } else {
          if (this.ctx.state !== 'running') {
            this.ctx.resume().catch(() => {});
          }
          if (this.isPlayingMusic && this.ctx) {
            this.nextNoteTime = this.ctx.currentTime + 0.05;
          }
        }
      });

      const unlockAudio = () => {
        if (this.ctx && this.ctx.state !== 'running') {
          this.ctx.resume().then(() => {
            if (this.isPlayingMusic && this.ctx) {
              this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.02);
            }
          }).catch(() => {});
        }
      };
      window.addEventListener('touchend', unlockAudio, { passive: true });
      window.addEventListener('click', unlockAudio, { passive: true });
      window.addEventListener('keydown', unlockAudio, { passive: true });
    }

    loadSettings() {
      try {
        const raw = localStorage.getItem('argon_audio_settings');
        if (raw) {
          const cfg = JSON.parse(raw);
          if (cfg && typeof cfg === 'object') {
            if (typeof cfg.musicVolume === 'number' && Number.isFinite(cfg.musicVolume)) {
              this.musicVolume = Math.max(0, Math.min(1, cfg.musicVolume));
            }
            if (typeof cfg.sfxVolume === 'number' && Number.isFinite(cfg.sfxVolume)) {
              this.sfxVolume = Math.max(0, Math.min(1, cfg.sfxVolume));
            }
            if (typeof cfg.muted === 'boolean') this.muted = cfg.muted;
            if (typeof cfg.currentTrack === 'number' && Number.isInteger(cfg.currentTrack)) {
              this.currentTrack = ((cfg.currentTrack % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
            }
          }
        }
      } catch (e) {}
    }

    saveSettings() {
      try {
        localStorage.setItem('argon_audio_settings', JSON.stringify({
          musicVolume: this.musicVolume,
          sfxVolume: this.sfxVolume,
          muted: this.muted,
          currentTrack: this.currentTrack
        }));
      } catch (e) {}
    }

    setMusicVolume(vol) {
      if (!Number.isFinite(vol)) return;
      this.musicVolume = Math.max(0, Math.min(1, vol));
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.38, this.ctx.currentTime, 0.05);
      }
      this.saveSettings();
    }

    setSfxVolume(vol) {
      if (!Number.isFinite(vol)) return;
      this.sfxVolume = Math.max(0, Math.min(1, vol));
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.88, this.ctx.currentTime, 0.05);
      }
      this.saveSettings();
    }

    setExitOpenMode(open) {
      this.exitOpenMode = !!open;
    }

    setIntensity(level, biomeId = null) {
      if (Number.isFinite(level)) {
        this.intensity = Math.max(0, Math.min(1, level));
      }
      if (biomeId !== null && biomeId !== undefined) {
        this.activeBiome = biomeId;
      }
    }

    getTracks() {
      return MUSIC_TRACKS;
    }

    getCurrentTrackInfo() {
      return MUSIC_TRACKS[this.currentTrack] || MUSIC_TRACKS[0];
    }

    resumeIfNeeded() {
      if (this.ctx && this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
    }

    canPlaySfx() {
      return !!(this.ctx && this.ctx.state === 'running' && !this.muted && this.sfxVolume > 0.001);
    }

    autoCleanup(sourceNode, extraNodes = []) {
      sourceNode.onended = () => {
        try { sourceNode.disconnect(); } catch (e) {}
        for (let i = 0; i < extraNodes.length; i++) {
          try { extraNodes[i].disconnect(); } catch (e) {}
        }
      };
    }

    init() {
      if (this.ctx) {
        this.resumeIfNeeded();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.resumeIfNeeded();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.88;

      // Soft limiter/compressor to prevent clipping during chain explosions
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 12;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.12;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.88;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.38;
      this.musicGain.connect(this.masterGain);

      // Cavern Echo / Delay bus for atmospheric music leads
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.27;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.30;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1600;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      this.delayNode.connect(this.musicGain);

      // Generate 1.5s pink/white noise buffer for dirt, gravel, drums & explosions
      const sr = this.ctx.sampleRate;
      const bufLen = Math.max(1024, Math.floor(sr * 1.5));
      this.noiseBuffer = this.ctx.createBuffer(1, bufLen, sr);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 0.8;
      }
    }

    flushDelayTail() {
      if (this.delayFeedback && this.ctx) {
        const now = this.ctx.currentTime;
        this.delayFeedback.gain.cancelScheduledValues(now);
        this.delayFeedback.gain.setValueAtTime(0.0, now);
        this.delayFeedback.gain.setValueAtTime(0.30, now + 0.30);
      }
    }

    toggleMute() {
      this.init();
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.03);
      }
      this.saveSettings();
      return this.muted;
    }

    setTrack(idx) {
      this.init();
      const nextIdx = ((idx % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
      const changed = nextIdx !== this.currentTrack;
      this.currentTrack = nextIdx;
      if (changed) {
        this.musicStep = 0;
        this.flushDelayTail();
        if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.03;
      }
      this.saveSettings();
      if (!this.isPlayingMusic) {
        this.startMusic();
      }
      return this.getCurrentTrackInfo();
    }

    cycleTrack() {
      return this.setTrack(this.currentTrack + 1);
    }

    getTrackInfo() {
      return this.getCurrentTrackInfo();
    }

    startMusic() {
      this.init();
      if (this.isPlayingMusic || !this.ctx) return;
      this.isPlayingMusic = true;
      this.nextNoteTime = this.ctx.currentTime + 0.03;

      // Precision Web Audio lookahead scheduler (eliminates setTimeout tempo drift)
      const LOOKAHEAD_SEC = 0.10;
      const SCHEDULE_MS = 25;

      const scheduler = () => {
        if (!this.isPlayingMusic) return;
        if (this.ctx && this.ctx.state === 'running') {
          const now = this.ctx.currentTime;
          // If tab was backgrounded or resumed late, catch up cleanly without burst-playing missed steps
          if (this.nextNoteTime < now - 0.15) {
            this.nextNoteTime = now + 0.02;
          }
          while (this.nextNoteTime < now + LOOKAHEAD_SEC) {
            const info = this.getCurrentTrackInfo();
            const baseMs = this.exitOpenMode ? info.fastMs : info.stepMs;
            const tempoBoost = 1 - Math.min(0.14, (this.intensity || 0) * 0.14);
            const stepSec = (baseMs * tempoBoost) / 1000;
            if (!this.muted && this.musicVolume > 0.001) {
              const step = this.musicStep++;
              switch (this.currentTrack) {
                case 0:
                  this.playTrack0CrystalCaverns(this.nextNoteTime, step);
                  break;
                case 1:
                  this.playTrack1MagmaPulse(this.nextNoteTime, step);
                  break;
                case 2:
                  this.playTrack2ArgonChiptune(this.nextNoteTime, step);
                  break;
                case 3:
                  this.playTrack3BioluminescentAbyss(this.nextNoteTime, step, stepSec);
                  break;
              }
              // Adaptive Tension Layer: adds driving pulse & high-energy sparkle during Combos / Bosses / Magma!
              if (this.intensity >= 0.35 && step % 2 === 1 && this.noiseBuffer) {
                const src = this.ctx.createBufferSource();
                src.buffer = this.noiseBuffer;
                const hp = this.ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(6200, this.nextNoteTime);
                const hg = this.ctx.createGain();
                hg.gain.setValueAtTime(0.001, this.nextNoteTime);
                hg.gain.linearRampToValueAtTime(0.055 * this.intensity, this.nextNoteTime + 0.003);
                hg.gain.exponentialRampToValueAtTime(0.0008, this.nextNoteTime + 0.045);
                src.connect(hp); hp.connect(hg); hg.connect(this.musicGain);
                this.autoCleanup(src, [hp, hg]);
                src.start(this.nextNoteTime, 0.2, 0.05);
              }
              if (this.intensity >= 0.65 && step % 4 === 3) {
                const surgeScale = [587.33, 659.25, 783.99, 880.0, 1046.5];
                const f = surgeScale[(step >> 2) % surgeScale.length];
                this.synthNote(this.nextNoteTime, f, 'triangle', 0.08 * this.intensity, 0.14, 3400, true);
              }
            } else {
              this.musicStep++;
            }
            this.nextNoteTime += stepSec;
          }
        }
        this.musicTimer = setTimeout(scheduler, SCHEDULE_MS);
      };
      scheduler();
    }

    stopMusic() {
      this.isPlayingMusic = false;
      if (this.musicTimer) {
        clearTimeout(this.musicTimer);
        this.musicTimer = null;
      }
      this.flushDelayTail();
    }

    // ==================== TRACK 1: CRYSTAL CAVERNS (Dorian Synth & Echoing Chimes) ====================
    playTrack0CrystalCaverns(now, step) {
      const bassNotes = [73.42, 73.42, 65.41, 82.41, 73.42, 73.42, 87.31, 98.00]; // D2, C2, E2, F2, G2
      const arpNotes = [293.66, 349.23, 440.00, 523.25, 493.88, 440.00, 349.23, 329.63];

      if (step % 4 === 0) {
        const bFreq = bassNotes[Math.floor(step / 4) % bassNotes.length];
        this.synthNote(now, bFreq, 'sawtooth', 0.34, 0.85, 220, false);
      }

      if (step % 2 === 0 || this.exitOpenMode) {
        const idx = (step * 3 + Math.floor(step / 8)) % arpNotes.length;
        const freq = arpNotes[idx] * (this.exitOpenMode && step % 4 === 2 ? 1.5 : 1);
        this.synthNote(now, freq, 'triangle', 0.13, 0.42, 2400, true);
      }

      if (step % 4 === 2) {
        this.synthHat(now, 0.04, 0.05);
      }
    }

    // ==================== TRACK 2: MAGMA PULSE (Driving Darksynth / Industrial Groove) ====================
    playTrack1MagmaPulse(now, step) {
      // E Phrygian Dominant / Darksynth rolling 16th bass: E2, F2, G2, A2, G2, F2
      const rootProg = [82.41, 82.41, 87.31, 98.00, 82.41, 82.41, 73.42, 87.31];
      const bar = Math.floor(step / 8) % rootProg.length;
      const baseFreq = rootProg[bar];
      const octaveMult = step % 2 === 1 ? 2 : 1;

      // Rolling synthwave bass on every step
      this.synthNote(now, baseFreq * octaveMult, 'sawtooth', 0.24, 0.13, this.exitOpenMode ? 680 : 440, false);

      // Kick on 0, 4; Snare on 2, 6
      if (step % 4 === 0) {
        this.synthKick(now, 0.36);
      } else if (step % 4 === 2) {
        this.synthSnare(now, 0.16);
      } else {
        this.synthHat(now, 0.045, 0.035);
      }

      // Brassy synth lead stabs
      const leadNotes = [329.63, 349.23, 392.00, 440.00, 493.88, 392.00, 349.23, 329.63];
      if (step % 4 === 0 || (step % 8 === 6)) {
        const lFreq = leadNotes[(Math.floor(step / 2) + bar) % leadNotes.length];
        this.synthNote(now, lFreq, 'sawtooth', 0.12, 0.28, 1800, true);
        this.synthNote(now, lFreq * 1.006, 'square', 0.08, 0.28, 1800, false);
      }
    }

    // ==================== TRACK 3: ARGON CHIPTUNE (Upbeat 16-Bit Arcade Adventure) ====================
    playTrack2ArgonChiptune(now, step) {
      // Bouncy A-minor / C-major arcade bass
      const bassRoots = [110.00, 110.00, 87.31, 87.31, 130.81, 130.81, 98.00, 123.47];
      const bar = Math.floor(step / 4) % bassRoots.length;
      const bRoot = bassRoots[bar];
      const bFreq = step % 2 === 0 ? bRoot : bRoot * 1.5;
      this.synthNote(now, bFreq, 'triangle', 0.26, 0.12, 1500, false);

      // Heroic square-wave melody
      const melody = [
        440.00, 0, 523.25, 659.25, 587.33, 523.25, 493.88, 440.00,
        349.23, 0, 440.00, 523.25, 659.25, 587.33, 523.25, 493.88,
        523.25, 0, 659.25, 783.99, 880.00, 783.99, 659.25, 523.25,
        587.33, 659.25, 587.33, 493.88, 440.00, 0, 392.00, 440.00
      ];
      const mNote = melody[step % melody.length];
      if (mNote > 0) {
        const pitch = this.exitOpenMode ? mNote * 1.122 : mNote;
        this.synthNote(now, pitch, 'square', 0.11, 0.14, 2600, true);
      }

      // Arcade percussion
      if (step % 4 === 0) this.synthKick(now, 0.25);
      if (step % 4 === 2) this.synthHat(now, 0.08, 0.06);
    }

    // ==================== TRACK 4: BIOLUMINESCENT ABYSS (Deep Space Chillwave & Marimba) ====================
    playTrack3BioluminescentAbyss(now, step, stepSec = 0.29) {
      // Warm F Lydian / D minor9 chords every 8 steps
      const chords = [
        [174.61, 220.00, 261.63, 329.63], // Fmaj7
        [146.83, 220.00, 261.63, 349.23], // Dm7
        [196.00, 246.94, 293.66, 392.00], // G6
        [130.81, 196.00, 246.94, 329.63]  // Cmaj7
      ];
      const chordIdx = Math.floor(step / 8) % chords.length;
      const chord = chords[chordIdx];

      if (step % 8 === 0) {
        // Lush slow pad swell scaled to bar length so chords never clash in exitOpenMode
        const padDur = Math.min(2.2, stepSec * 7.6);
        const attackDur = Math.min(0.45, padDur * 0.25);
        chord.forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = i === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq * (i === 0 ? 0.5 : 1), now);
          g.gain.setValueAtTime(0.0005, now);
          g.gain.linearRampToValueAtTime(i === 0 ? 0.22 : 0.08, now + attackDur);
          g.gain.exponentialRampToValueAtTime(0.0005, now + padDur);
          osc.connect(g);
          g.connect(this.musicGain);
          this.autoCleanup(osc, [g]);
          osc.start(now);
          osc.stop(now + padDur + 0.03);
        });
      }

      // Wooden FM Marimba / Kalimba echoing plucks
      const pluckNotes = [523.25, 659.25, 587.33, 440.00, 659.25, 783.99, 880.00, 659.25];
      if (step % 2 === 0 || (this.exitOpenMode && step % 3 === 1)) {
        const pFreq = pluckNotes[(step + chordIdx * 2) % pluckNotes.length];
        this.synthNote(now, pFreq, 'sine', 0.14, 0.24, 2000, true);
      }
    }

    // ==================== SYNTHESIS BUILDING BLOCKS ====================
    synthNote(now, freq, type, peakGain, duration, cutoff, sendToDelay) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(cutoff, now);

      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(peakGain, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, now + duration);

      osc.connect(flt);
      flt.connect(g);
      g.connect(this.musicGain);
      if (sendToDelay && this.delayNode) {
        g.connect(this.delayNode);
      }
      this.autoCleanup(osc, [flt, g]);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    synthKick(now, gainVal = 0.35) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.11);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);
      osc.connect(g);
      g.connect(this.musicGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    synthSnare(now, gainVal = 0.15) {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.setValueAtTime(500, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.musicGain);
      this.autoCleanup(src, [flt, g]);
      src.start(now, 0.1, 0.12);
    }

    synthHat(now, gainVal = 0.05, dur = 0.04) {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.setValueAtTime(4200, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.musicGain);
      this.autoCleanup(src, [flt, g]);
      src.start(now, 0.3, dur + 0.01);
    }

    // ==================== GAMEPLAY SOUND EFFECTS (BIOME FOLEY + ADAPTIVE) ====================
    playDig(biomeOverride = null) {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const b = biomeOverride || this.activeBiome || 1;

      // Biome-tuned noise filter & tonal foley
      const foley = {
        1: { noiseF: 440,  q: 1.4, oscType: 'triangle', f0: 145, f1: 58  }, // Terracotta crunch
        2: { noiseF: 1450, q: 3.2, oscType: 'sine',     f0: 520, f1: 280 }, // Cobalt crystal snap
        3: { noiseF: 680,  q: 1.8, oscType: 'sawtooth', f0: 130, f1: 52  }, // Obsidian basalt crack
        4: { noiseF: 360,  q: 2.6, oscType: 'sine',     f0: 210, f1: 115 }, // Bio-Spore pop
        5: { noiseF: 1800, q: 4.5, oscType: 'square',   f0: 390, f1: 220 }, // Brass Foundry clink
        6: { noiseF: 280,  q: 2.2, oscType: 'sine',     f0: 165, f1: 240 }, // Abyssal bubble-pop
        7: { noiseF: 2200, q: 3.8, oscType: 'triangle', f0: 660, f1: 310 }  // Astral phase-chirp
      }[b] || { noiseF: 440, q: 1.4, oscType: 'triangle', f0: 145, f1: 58 };

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(foley.noiseF + Math.random() * 140, now);
        flt.Q.value = foley.q;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(src, [flt, g]);
        src.start(now, Math.random() * 0.5, 0.09);
      }

      const osc = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc.type = foley.oscType;
      osc.frequency.setValueAtTime(foley.f0 * (0.94 + Math.random() * 0.12), now);
      osc.frequency.exponentialRampToValueAtTime(foley.f1, now + 0.075);
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(b === 5 ? 0.14 : 0.24, now + 0.004);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g2);
      g2.connect(this.sfxGain);
      this.autoCleanup(osc, [g2]);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    playCascade(count = 2) {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const n = Math.min(notes.length, Math.max(2, count));
      for (let i = 0; i < n; i++) {
        const t = now + i * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(osc, [g]);
        osc.start(t);
        osc.stop(t + 0.25);
      }
    }

    playStep() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.045);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playPush() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(260, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.36, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(src, [flt, g]);
        src.start(now, 0.1, 0.15);
      }
      const osc = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.linearRampToValueAtTime(68, now + 0.13);
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.18, now + 0.006);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g2);
      g2.connect(this.sfxGain);
      this.autoCleanup(osc, [g2]);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playWobble() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(175, now + 0.035);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playBoulderThud(intensity = 1) {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastThudTime < 0.035) return;
      this.lastThudTime = now;

      const safeInt = Math.max(0.1, Math.min(2.0, Number.isFinite(intensity) ? intensity : 1));

      // Punchy Sub-bass thump
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(64 * Math.min(1.2, safeInt), now);
      sub.frequency.exponentialRampToValueAtTime(22, now + 0.2);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(Math.min(0.65, 0.42 * safeInt), now + 0.004);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      sub.connect(subG);
      subG.connect(this.sfxGain);
      this.autoCleanup(sub, [subG]);
      sub.start(now);
      sub.stop(now + 0.23);

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(98 * Math.min(1.2, safeInt), now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.50, 0.32 * safeInt), now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.18);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(320, now);
        const gn = this.ctx.createGain();
        gn.gain.setValueAtTime(0.001, now);
        gn.gain.linearRampToValueAtTime(0.22, now + 0.004);
        gn.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        src.connect(flt);
        flt.connect(gn);
        gn.connect(this.sfxGain);
        this.autoCleanup(src, [flt, gn]);
        src.start(now, 0.2, 0.11);
      }
    }

    playGemCollect() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastGemTime < 2.2) {
        this.gemCombo = Math.min(this.gemCombo + 1, 10);
      } else {
        this.gemCombo = 0;
      }
      this.lastGemTime = now;

      const scale = [587.33, 659.25, 698.46, 783.99, 880.00, 1046.50, 1174.66, 1318.51, 1396.91, 1567.98, 1760.00];
      const baseFreq = scale[this.gemCombo % scale.length];

      [1, 1.5].forEach((mult, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        const t = now + idx * 0.035;
        osc.frequency.setValueAtTime(baseFreq * mult, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.30 : 0.18, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(osc, [g]);
        osc.start(t);
        osc.stop(t + 0.38);
      });

      // Crystalline high sparkle ping (anchored at now + 0.03 to avoid click)
      const ping = this.ctx.createOscillator();
      const pingG = this.ctx.createGain();
      ping.type = 'sine';
      const pt = now + 0.03;
      ping.frequency.setValueAtTime(baseFreq * 2.5, pt);
      ping.frequency.exponentialRampToValueAtTime(baseFreq * 3.0, pt + 0.25);
      pingG.gain.setValueAtTime(0.001, pt);
      pingG.gain.linearRampToValueAtTime(0.16, pt + 0.015);
      pingG.gain.exponentialRampToValueAtTime(0.001, pt + 0.27);
      ping.connect(pingG);
      pingG.connect(this.sfxGain);
      this.autoCleanup(ping, [pingG]);
      ping.start(pt);
      ping.stop(pt + 0.28);
    }

    playPowerupChime() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const notes = [392.00, 523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.24, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        osc.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(osc, [g]);
        osc.start(t);
        osc.stop(t + 0.40);
      });
    }

    playExitUnlock() {
      this.init();
      this.exitOpenMode = true;
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const notes = [293.66, 440.00, 587.33, 739.99, 880.00];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.07;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.26, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(osc, [g]);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }

    playExplosion() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastExplosionTime < 0.04) return;
      this.lastExplosionTime = now;

      // Heavy Subterranean Sub-Bass Shockwave (60Hz down to 18Hz)
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(60, now);
      sub.frequency.exponentialRampToValueAtTime(18, now + 0.65);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.65, now + 0.005);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      sub.connect(subGain);
      subGain.connect(this.sfxGain);
      this.autoCleanup(sub, [subGain]);
      sub.start(now);
      sub.stop(now + 0.72);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(850, now);
        flt.frequency.exponentialRampToValueAtTime(90, now + 0.55);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.52, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(src, [flt, g]);
        src.start(now, 0, 0.6);
      }
      const osc = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
      g2.gain.setValueAtTime(0.001, now);
      g2.gain.linearRampToValueAtTime(0.36, now + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g2);
      g2.connect(this.sfxGain);
      this.autoCleanup(osc, [g2]);
      osc.start(now);
      osc.stop(now + 0.5);
    }

    playWispBurst() {
      this.playExplosion();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      [587.33, 880, 1174.66, 1567.98].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + 0.04 + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(osc, [g]);
        osc.start(t);
        osc.stop(t + 0.42);
      });
    }

    playLaserZap() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    playLavaSpread() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.linearRampToValueAtTime(185, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playSwitchToggle() {
      this.init();
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.04);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    playDeath() {
      this.init();
      this.exitOpenMode = false;
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      this.playExplosion();
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + 0.05;
      osc.frequency.setValueAtTime(310, t);
      osc.frequency.linearRampToValueAtTime(72, t + 0.50);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.26, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.53);
      osc.connect(g);
      g.connect(this.sfxGain);
      this.autoCleanup(osc, [g]);
      osc.start(t);
      osc.stop(t + 0.55);
    }

    playWin() {
      this.init();
      this.exitOpenMode = false;
      if (!this.canPlaySfx()) return;
      const now = this.ctx.currentTime;
      const notes = [293.66, 369.99, 440.00, 587.33, 739.99, 880.00, 1174.66];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.065;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(g);
        g.connect(this.sfxGain);
        this.autoCleanup(osc, [g]);
        osc.start(t);
        osc.stop(t + 0.68);
      });
    }
  }

  window.ArgonAudio = new ArgonAudio();
})();
