// js/ghost.js — Speedrun Holographic Ghost Replay Recorder, #ghost= Link Sharing & 1-Click Daily Scorecards
(function () {
  const GHOST_STORAGE_KEY = 'argon_ghosts_v1';
  const MAX_FRAMES = 600;

  function toUrlB64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromUrlB64(token) {
    const pad = token.replace(/-/g, '+').replace(/_/g, '/');
    const b64 = pad + '==='.slice((pad.length + 3) % 4);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(out);
  }

  class ArgonGhost {
    constructor() {
      this.saved = this.loadAll();
      this.recording = [];       // Array of [timeCentis, x, y]
      this.activeGhost = null;   // { levelId, robotId, time, frames: [[t, x, y], ...] }
      this.lastX = -1;
      this.lastY = -1;
      this.currentLevelId = null;
      this.currentRobotId = 'robot1';
    }

    loadAll() {
      try {
        const raw = localStorage.getItem(GHOST_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (e) {}
      return {};
    }

    saveAll() {
      try {
        localStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(this.saved));
      } catch (e) {}
    }

    beginRun(levelId, robotId, startX, startY, sharedGhostOverride = null) {
      this.currentLevelId = levelId;
      this.currentRobotId = robotId || 'robot1';
      this.recording = [[0, startX, startY]];
      this.lastX = startX;
      this.lastY = startY;

      if (sharedGhostOverride && sharedGhostOverride.levelId === levelId) {
        this.activeGhost = sharedGhostOverride;
      } else {
        this.activeGhost = this.saved[String(levelId)] || null;
      }
    }

    recordTick(elapsedSec, x, y) {
      if (x === this.lastX && y === this.lastY) return;
      if (this.recording.length >= MAX_FRAMES) return;
      this.lastX = x;
      this.lastY = y;
      this.recording.push([Math.round(elapsedSec * 100), x, y]);
    }

    finishRun(elapsedSec) {
      if (this.currentLevelId === null || this.currentLevelId === undefined) return { isNewBest: false };
      const key = String(this.currentLevelId);
      const prev = this.saved[key];
      const roundedTime = +elapsedSec.toFixed(2);
      const entry = {
        levelId: this.currentLevelId,
        robotId: this.currentRobotId,
        time: roundedTime,
        frames: this.recording.slice()
      };
      if (!prev || roundedTime < prev.time) {
        this.saved[key] = entry;
        this.saveAll();
        return { isNewBest: true, ghost: entry };
      }
      return { isNewBest: false, ghost: prev };
    }

    sampleAt(elapsedSec) {
      const g = this.activeGhost;
      if (!g || !g.frames || g.frames.length === 0) return null;
      const tC = elapsedSec * 100;
      const frames = g.frames;
      if (tC <= frames[0][0]) {
        return { x: frames[0][1], y: frames[0][2], robotId: g.robotId, finished: false };
      }
      const last = frames[frames.length - 1];
      if (tC >= last[0]) {
        return { x: last[1], y: last[2], robotId: g.robotId, finished: true };
      }
      // Binary search for bracketing keyframes
      let lo = 0, hi = frames.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (frames[mid][0] <= tC) lo = mid;
        else hi = mid;
      }
      const a = frames[lo];
      const b = frames[hi];
      const span = Math.max(1, b[0] - a[0]);
      const frac = Math.max(0, Math.min(1, (tC - a[0]) / span));
      return {
        x: a[1] + (b[1] - a[1]) * frac,
        y: a[2] + (b[2] - a[2]) * frac,
        robotId: g.robotId,
        finished: false
      };
    }

    encodeGhostHash(ghostObj) {
      const g = ghostObj || this.saved[String(this.currentLevelId)];
      if (!g || !g.frames || !g.frames.length) return null;
      // Compact delta-encoded payload for short URLs
      const compact = {
        l: g.levelId,
        r: g.robotId,
        t: g.time,
        f: g.frames.slice(0, 260)
      };
      return `#ghost=${toUrlB64(JSON.stringify(compact))}`;
    }

    decodeGhostHash(hashStr) {
      if (!hashStr || typeof hashStr !== 'string') return null;
      const m = hashStr.match(/#ghost=([A-Za-z0-9_\-+=]+)/);
      if (!m) return null;
      try {
        const data = JSON.parse(fromUrlB64(m[1]));
        if (!data || typeof data.l !== 'number' || !Array.isArray(data.f) || data.f.length === 0) return null;
        return {
          levelId: data.l,
          robotId: data.r || 'robot1',
          time: Number(data.t) || 0,
          frames: data.f
        };
      } catch (e) {
        return null;
      }
    }

    buildDailyScorecard({ seed, depth, score, maxCombo, robotName, mutators, url }) {
      const hearts = '💎'.repeat(Math.min(7, Math.max(1, depth)));
      const mutLine = mutators && mutators.length ? ` | ☠️ ${mutators.join(', ')}` : '';
      const lines = [
        `⛏️ ARGON MINERS — ${seed || 'ENDLESS DESCENT'}`,
        `${hearts} Depth ${depth} | ⭐ ${score.toLocaleString()} pts`,
        `🔥 Max Combo ×${Math.max(1, maxCombo || 1)} | 🤖 ${robotName || 'Rusty'}${mutLine}`,
        url || 'https://abualnassr.github.io/argon-miners/'
      ];
      return lines.join('\n');
    }
  }

  window.ArgonGhost = new ArgonGhost();
})();
