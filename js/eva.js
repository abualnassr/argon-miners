// js/eva.js — Tactical Rig EVA Voice Callouts & Radio Chirp Synth (EN + العربية)
// Adapted from Tiberium Watch EVA system for Argon Miners 2.0
(function () {
  const STORAGE_KEY = 'argon_eva_enabled';

  class ArgonEVA {
    constructor() {
      this.enabled = true;
      this.lastSpokenAt = 0;
      this.lastKey = '';
      this.minGapMs = 1800;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === '0' || saved === 'false') this.enabled = false;
      } catch (e) {}
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      try {
        localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
      } catch (e) {}
      if (!this.enabled && typeof window !== 'undefined' && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }
    }

    playRadioChirp(urgent = false) {
      const audio = typeof window !== 'undefined' ? window.ArgonAudio : null;
      if (!audio || audio.muted || !audio.ctx || audio.ctx.state !== 'running') return;
      try {
        const ctx = audio.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = urgent ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(urgent ? 880 : 1240, now);
        osc.frequency.exponentialRampToValueAtTime(urgent ? 520 : 1680, now + 0.075);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.06 * (audio.sfxVolume || 0.8), now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(audio.sfxGain || ctx.destination);
        osc.start(now);
        osc.stop(now + 0.095);
      } catch (e) {}
    }

    speak(key, options = {}) {
      if (!this.enabled) return false;
      const now = Date.now();
      const urgent = Boolean(options.urgent);
      if (!urgent && key === this.lastKey && now - this.lastSpokenAt < 4500) return false;
      if (!urgent && now - this.lastSpokenAt < this.minGapMs) return false;

      const i18n = typeof window !== 'undefined' ? window.ArgonI18n : null;
      const text = i18n ? i18n.t(key) : key;
      if (!text) return false;

      this.lastSpokenAt = now;
      this.lastKey = key;

      this.playRadioChirp(urgent);

      // Show crisp tactical subtitle chip if HUD has one
      if (typeof document !== 'undefined') {
        const chip = document.getElementById('eva-subtitle');
        if (chip) {
          chip.textContent = `📡 EVA: ${text}`;
          chip.classList.remove('hidden');
          chip.classList.toggle('urgent', urgent);
          clearTimeout(this._chipTimer);
          this._chipTimer = setTimeout(() => {
            chip.classList.add('hidden');
          }, urgent ? 4600 : 3200);
        }
      }

      // Speak via Web Speech API if available and audio is not muted
      const audioMuted = typeof window !== 'undefined' && window.ArgonAudio && window.ArgonAudio.muted;
      if (
        !audioMuted &&
        typeof window !== 'undefined' &&
        typeof window.speechSynthesis !== 'undefined' &&
        typeof SpeechSynthesisUtterance !== 'undefined'
      ) {
        try {
          if (urgent) window.speechSynthesis.cancel();
          const utt = new SpeechSynthesisUtterance(text);
          const isAr = i18n && i18n.isAr();
          utt.lang = isAr ? 'ar-SA' : 'en-US';
          utt.rate = isAr ? 1.05 : 1.12;
          utt.pitch = isAr ? 0.96 : 0.92;
          const vol = (window.ArgonAudio && typeof window.ArgonAudio.sfxVolume === 'number')
            ? Math.max(0.15, Math.min(1, window.ArgonAudio.sfxVolume))
            : 0.8;
          utt.volume = vol;

          const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
          if (voices && voices.length) {
            const match = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(isAr ? 'ar' : 'en'));
            if (match) utt.voice = match;
          }
          window.speechSynthesis.speak(utt);
        } catch (e) {}
      }
      return true;
    }
  }

  window.ArgonEVA = new ArgonEVA();
})();
