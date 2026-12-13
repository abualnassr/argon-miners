// js/leaderboard.js — 100% GitHub-Native Global Daily & All-Time Leaderboard + #score= Friend Sharing
(function () {
  const PLAYER_ID_KEY = 'argon_player_id_v1';
  const CALLSIGN_KEY = 'argon_callsign_v1';
  const CACHE_KEY = 'argon_leaderboard_cache_v1';
  const LAST_RUN_KEY = 'argon_last_endless_run_v1';
  const GITHUB_REPO = 'abualnassr/argon-miners';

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

  function sanitizeCallsign(raw) {
    const cleaned = String(raw || '')
      .replace(/[<>&"'`\r\n\t]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16);
    return cleaned.length >= 2 ? cleaned : '';
  }

  function countryCodeToFlag(code) {
    if (!code || typeof code !== 'string' || code.length !== 2) return '';
    const up = code.toUpperCase();
    const a = up.charCodeAt(0);
    const b = up.charCodeAt(1);
    if (a < 65 || a > 90 || b < 65 || b > 90) return '';
    return String.fromCodePoint(127397 + a, 127397 + b);
  }

  class ArgonLeaderboard {
    constructor() {
      this.playerId = this.loadOrCreatePlayerId();
      this.callsign = this.loadCallsign();
      this.localBoards = this.loadLocalCache();
      this.lastRun = this.loadLastRun();
    }

    getTodayBoardKey() {
      if (window.ArgonEndless && typeof window.ArgonEndless.getTodayKey === 'function') {
        return `DAILY-${window.ArgonEndless.getTodayKey()}`;
      }
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `DAILY-${y}-${m}-${day}`;
    }

    loadOrCreatePlayerId() {
      try {
        const existing = localStorage.getItem(PLAYER_ID_KEY);
        if (existing && existing.length >= 6) return existing;
      } catch (e) {}
      const id = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      try { localStorage.setItem(PLAYER_ID_KEY, id); } catch (e) {}
      return id;
    }

    loadCallsign() {
      try {
        const saved = localStorage.getItem(CALLSIGN_KEY);
        const clean = sanitizeCallsign(saved);
        if (clean) return clean;
      } catch (e) {}
      return `Miner-${this.playerId.slice(-4).toUpperCase()}`;
    }

    setCallsign(raw) {
      const clean = sanitizeCallsign(raw);
      if (!clean) return { ok: false, callsign: this.callsign };
      this.callsign = clean;
      try { localStorage.setItem(CALLSIGN_KEY, clean); } catch (e) {}
      return { ok: true, callsign: clean };
    }

    loadLocalCache() {
      try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (e) {}
      return {};
    }

    saveLocalCache() {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(this.localBoards));
      } catch (e) {}
    }

    loadLastRun() {
      try {
        const raw = localStorage.getItem(LAST_RUN_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return null;
    }

    saveLastRun(runObj) {
      this.lastRun = runObj;
      try { localStorage.setItem(LAST_RUN_KEY, JSON.stringify(runObj)); } catch (e) {}
    }

    upsertLocalEntry(boardKey, entry) {
      const list = Array.isArray(this.localBoards[boardKey]) ? this.localBoards[boardKey].slice() : [];
      const idx = list.findIndex(e => e.playerId === entry.playerId);
      if (idx >= 0) {
        if (entry.score >= list[idx].score) list[idx] = entry;
        else list[idx].callsign = entry.callsign;
      } else {
        list.push(entry);
      }
      list.sort((a, b) => (b.score - a.score) || (b.depth - a.depth));
      this.localBoards[boardKey] = list.slice(0, 25);
      this.saveLocalCache();
    }

    mergeEntries(remoteList, localList) {
      const map = new Map();
      for (const e of (remoteList || [])) {
        if (e && e.playerId) map.set(e.playerId, Object.assign({ verified: true }, e));
      }
      for (const e of (localList || [])) {
        if (!e || !e.playerId) continue;
        const prev = map.get(e.playerId);
        if (!prev || e.score > prev.score) {
          map.set(e.playerId, Object.assign({}, e));
        }
      }
      const merged = Array.from(map.values());
      merged.sort((a, b) => (b.score - a.score) || (b.depth - a.depth));
      return merged.slice(0, 25);
    }

    buildResponse(boardKey, list, source = 'local') {
      const entries = (list || []).map((e, i) => Object.assign({ rank: i + 1 }, e));
      const mine = entries.find(e => e.playerId === this.playerId) || null;
      return {
        ok: true,
        source,
        board: boardKey,
        totalPlayers: entries.length,
        myRank: mine ? mine.rank : null,
        myEntry: mine,
        entries
      };
    }

    buildLocalResponse(boardKey) {
      const list = Array.isArray(this.localBoards[boardKey]) ? this.localBoards[boardKey] : [];
      return this.buildResponse(boardKey, list, 'local');
    }

    async fetchBoard(boardKey) {
      const key = boardKey || this.getTodayBoardKey();
      const localList = Array.isArray(this.localBoards[key]) ? this.localBoards[key] : [];

      if (typeof fetch !== 'function' || (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')) {
        return this.buildResponse(key, localList, 'local');
      }

      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 4500) : null;
        const res = await fetch(`data/leaderboard.json?t=${Date.now()}`, {
          cache: 'no-store',
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const remoteList = (data && data.boards && Array.isArray(data.boards[key])) ? data.boards[key] : [];
        const merged = this.mergeEntries(remoteList, localList);
        return this.buildResponse(key, merged, 'global');
      } catch (e) {
        return this.buildResponse(key, localList, 'local');
      }
    }

    async submitScore({ boardKey, score, depth, maxCombo, robotId, mutators, callsign }) {
      const key = boardKey || this.getTodayBoardKey();
      const name = sanitizeCallsign(callsign) || this.callsign;
      if (callsign) this.setCallsign(name);

      const entry = {
        board: key,
        playerId: this.playerId,
        callsign: name,
        score: Math.max(0, Math.floor(Number(score) || 0)),
        depth: Math.max(1, Math.floor(Number(depth) || 1)),
        maxCombo: Math.max(1, Math.floor(Number(maxCombo) || 1)),
        robotId: robotId || 'robot1',
        mutators: Array.isArray(mutators) ? mutators : [],
        country: ''
      };

      this.saveLastRun(entry);
      this.upsertLocalEntry(key, entry);
      if (key !== 'ALLTIME') this.upsertLocalEntry('ALLTIME', entry);

      return this.fetchBoard(key);
    }

    buildGitHubSubmitUrl(entryOverride = null) {
      const e = entryOverride || this.lastRun;
      if (!e) return null;
      const payload = {
        board: e.board || this.getTodayBoardKey(),
        callsign: sanitizeCallsign(e.callsign) || this.callsign,
        score: e.score || 0,
        depth: e.depth || 1,
        maxCombo: e.maxCombo || 1,
        robotId: e.robotId || 'robot1',
        mutators: Array.isArray(e.mutators) ? e.mutators : []
      };
      const title = `[SCORE] ${payload.board} — ${payload.callsign} (${payload.score.toLocaleString()} pts, D${payload.depth})`;
      const body = [
        'Click **Submit new issue** below — the Argon Miners GitHub Action will automatically verify your score, publish it to the live Global Leaderboard, and close this issue in ~20 seconds!',
        '',
        '```json',
        JSON.stringify(payload, null, 2),
        '```'
      ].join('\n');
      return `https://github.com/${GITHUB_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    }

    encodeScoreHash(entryOverride = null) {
      const e = entryOverride || this.lastRun;
      if (!e) return null;
      const compact = {
        b: e.board || this.getTodayBoardKey(),
        p: e.playerId || this.playerId,
        c: sanitizeCallsign(e.callsign) || this.callsign,
        s: Math.max(0, Math.floor(Number(e.score) || 0)),
        d: Math.max(1, Math.floor(Number(e.depth) || 1)),
        x: Math.max(1, Math.floor(Number(e.maxCombo) || 1)),
        r: e.robotId || 'robot1',
        m: Array.isArray(e.mutators) ? e.mutators : []
      };
      return `#score=${toUrlB64(JSON.stringify(compact))}`;
    }

    decodeScoreHash(hashStr) {
      if (!hashStr || typeof hashStr !== 'string') return null;
      const m = hashStr.match(/#score=([A-Za-z0-9_\-+=]+)/);
      if (!m) return null;
      try {
        const d = JSON.parse(fromUrlB64(m[1]));
        if (!d || typeof d.s !== 'number' || !d.b) return null;
        return {
          board: String(d.b).toUpperCase(),
          playerId: String(d.p || ('friend_' + Math.random().toString(36).slice(2, 8))),
          callsign: sanitizeCallsign(d.c) || 'Friend Miner',
          score: Math.max(0, Math.min(9999999, Math.floor(d.s))),
          depth: Math.max(1, Math.min(250, Math.floor(Number(d.d) || 1))),
          maxCombo: Math.max(1, Math.min(99, Math.floor(Number(d.x) || 1))),
          robotId: d.r || 'robot1',
          mutators: Array.isArray(d.m) ? d.m : []
        };
      } catch (err) {
        return null;
      }
    }
  }

  window.ArgonLeaderboard = new ArgonLeaderboard();
  window.ArgonLeaderboard.sanitizeCallsign = sanitizeCallsign;
  window.ArgonLeaderboard.countryCodeToFlag = countryCodeToFlag;
})();
