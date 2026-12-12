// js/endless.js — Endless Descent Roguelite Mode + Deterministic Daily Deep-Core Run
(function () {
  const STATS_KEY = 'argon_endless_stats_v1';

  // Mulberry32 deterministic PRNG for reproducible Daily Runs & custom seeds
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  const UPGRADE_POOL = [
    {
      id: 'drill_speed',
      icon: '⚡',
      title: 'Overclocked Drill',
      titleAr: 'مثقاب فائق السرعة',
      desc: '+20% Dig Speed across all future depths',
      descAr: '+20% سرعة حفر لجميع الأعماق القادمة',
      apply: (u) => { u.drillSpeedMult = +((u.drillSpeedMult || 1) * 1.2).toFixed(2); }
    },
    {
      id: 'thermal_plate',
      icon: '🛡️',
      title: 'Titanium Thermal Plate',
      titleAr: 'درع حراري من التيتانيوم',
      desc: '+1 Thermal Shield at the start of every floor',
      descAr: '+1 درع حراري في بداية كل عمق',
      apply: (u) => { u.bonusShields = (u.bonusShields || 0) + 1; }
    },
    {
      id: 'seismic_rack',
      icon: '🧨',
      title: 'Seismic Munitions Rack',
      titleAr: 'مخزن عبوات زلزالية',
      desc: '+2 Seismic Charges on every floor',
      descAr: '+2 عبوة زلزالية في كل عمق',
      apply: (u) => { u.bonusBombs = (u.bonusBombs || 0) + 2; }
    },
    {
      id: 'flux_magnet',
      icon: '🧲',
      title: 'Argon Flux Magnet',
      titleAr: 'مغناطيس أرجون فائق',
      desc: '+1 Tile Gem Tractor Pull Range',
      descAr: '+1 مدى سحب مغناطيسي لبلورات الأرجون',
      apply: (u) => { u.tractorBonus = (u.tractorBonus || 0) + 1; }
    },
    {
      id: 'chrono_cap',
      icon: '⏳',
      title: 'Chrono Capacitor',
      titleAr: 'مكثّف الإرجاع الزمني',
      desc: '+2 Chrono-Rewinds & +0.15s Boulder Brace',
      descAr: '+2 إرجاع زمني و +0.15 ثانية تثبيت للصخور',
      apply: (u) => {
        u.bonusRewinds = (u.bonusRewinds || 0) + 2;
        u.extraWobble = +((u.extraWobble || 0) + 0.15).toFixed(2);
      }
    },
    {
      id: 'hyper_thrusters',
      icon: '🚀',
      title: 'Hyper-Thrusters',
      titleAr: 'دافعات فائقة',
      desc: '+15% Movement & Boulder Push Speed',
      descAr: '+15% سرعة حركة ودفع الصخور',
      apply: (u) => { u.moveSpeedMult = +((u.moveSpeedMult || 1) * 1.15).toFixed(2); }
    },
    {
      id: 'overdrive_core',
      icon: '💥',
      title: 'Overdrive Core',
      titleAr: 'نواة الطاقة الخارقة',
      desc: '+1 Overdrive Super charge every floor',
      descAr: '+1 شحنة قدرة خارقة إضافية في كل عمق',
      apply: (u) => { u.bonusSuper = (u.bonusSuper || 0) + 1; }
    }
  ];

  // Generate a guaranteed-solvable, fun procedural cavern for a given depth & seed
  function generateDepthLevel(depth, seedStr) {
    const safeDepth = Math.max(1, Math.floor(depth || 1));
    const rand = mulberry32(hashString(`${seedStr}:depth:${safeDepth}`));

    const cols = Math.min(20, 15 + Math.floor((safeDepth - 1) / 3));
    const rows = Math.min(13, 10 + Math.floor((safeDepth - 1) / 4));
    const biomeId = ((Math.floor((safeDepth - 1) / 2)) % 7) + 1;

    // Fill interior with diggable earth and rock perimeter
    const grid = [];
    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) {
        if (y === 0 || y === rows - 1 || x === 0 || x === cols - 1) row.push('#');
        else row.push(':');
      }
      grid.push(row);
    }

    // Place Miner near top-left and Exit near bottom-right
    const mx = 1 + Math.floor(rand() * 2);
    const my = 1 + Math.floor(rand() * 2);
    const ex = cols - 2 - Math.floor(rand() * 2);
    const ey = rows - 2 - Math.floor(rand() * 2);
    grid[my][mx] = 'M';
    grid[ey][ex] = 'X';

    // Carve 2-3 small open pockets so boulders/enemies have room to interact
    const pocketCount = 2 + Math.min(3, Math.floor(safeDepth / 2));
    for (let p = 0; p < pocketCount; p++) {
      const px = 3 + Math.floor(rand() * (cols - 6));
      const py = 2 + Math.floor(rand() * (rows - 4));
      for (let dy = 0; dy <= 1; dy++) {
        for (let dx = 0; dx <= 2; dx++) {
          const tx = px + dx, ty = py + dy;
          if (tx > 1 && tx < cols - 2 && ty > 1 && ty < rows - 2 && grid[ty][tx] === ':') {
            if (Math.abs(tx - mx) + Math.abs(ty - my) > 2) grid[ty][tx] = '.';
          }
        }
      }
    }

    const canPlace = (x, y) => {
      if (x <= 0 || x >= cols - 1 || y <= 0 || y >= rows - 1) return false;
      if (grid[y][x] !== ':') return false;
      if (Math.abs(x - mx) <= 1 && Math.abs(y - my) <= 1) return false;
      if (Math.abs(x - ex) <= 1 && Math.abs(y - ey) <= 1) return false;
      return true;
    };

    // Place rock ribs (keeping clear corridors so never boxed off)
    const rockCount = Math.floor((cols * rows) * 0.065);
    for (let i = 0; i < rockCount * 3; i++) {
      const x = 2 + Math.floor(rand() * (cols - 4));
      const y = 2 + Math.floor(rand() * (rows - 4));
      if (canPlace(x, y) && (x % 2 === 0 || y % 2 === 0)) {
        grid[y][x] = '#';
      }
    }

    // Place boulders (not directly above Miner spawn!)
    const boulderTarget = Math.min(26, 9 + safeDepth * 2);
    let placedBoulders = 0;
    for (let tries = 0; tries < 200 && placedBoulders < boulderTarget; tries++) {
      const x = 1 + Math.floor(rand() * (cols - 2));
      const y = 1 + Math.floor(rand() * (rows - 3));
      if (x === mx && y < my) continue;
      if (canPlace(x, y)) {
        grid[y][x] = 'O';
        placedBoulders++;
      }
    }

    // Place generous Argon Gems (at least gemsRequired + 4 so every floor is fun & fair!)
    const gemsRequired = Math.min(18, 5 + safeDepth);
    const gemTarget = gemsRequired + 4;
    let placedGems = 0;
    for (let tries = 0; tries < 260 && placedGems < gemTarget; tries++) {
      const x = 1 + Math.floor(rand() * (cols - 2));
      const y = 1 + Math.floor(rand() * (rows - 2));
      if (grid[y][x] === ':' && !(x === mx && y === my) && !(x === ex && y === ey)) {
        grid[y][x] = '*';
        placedGems++;
      }
    }

    // Add Nitro & Cracked walls from Depth 2+
    if (safeDepth >= 2) {
      let nitros = Math.min(4, 1 + Math.floor(safeDepth / 2));
      for (let tries = 0; tries < 80 && nitros > 0; tries++) {
        const x = 2 + Math.floor(rand() * (cols - 4));
        const y = 2 + Math.floor(rand() * (rows - 4));
        if (canPlace(x, y)) { grid[y][x] = 'B'; nitros--; }
      }
    }

    // Add enemies into open pockets from Depth 2+
    if (safeDepth >= 2) {
      const pool = safeDepth >= 5 ? ['W', 'H', 'E', 'J'] : (safeDepth >= 3 ? ['W', 'H', 'E'] : ['W']);
      let enemies = Math.min(4, Math.floor(safeDepth / 2));
      for (let y = 2; y < rows - 2 && enemies > 0; y++) {
        for (let x = 2; x < cols - 2 && enemies > 0; x++) {
          if (grid[y][x] === '.' && Math.abs(x - mx) + Math.abs(y - my) >= 5) {
            grid[y][x] = pool[Math.floor(rand() * pool.length)];
            enemies--;
          }
        }
      }
    }

    // Add a bonus Charge pickup or Cryo orb on deeper floors
    if (safeDepth >= 3) {
      for (let tries = 0; tries < 40; tries++) {
        const x = 2 + Math.floor(rand() * (cols - 4));
        const y = 2 + Math.floor(rand() * (rows - 4));
        if (canPlace(x, y)) {
          grid[y][x] = safeDepth % 2 === 0 ? 'C' : 'F';
          break;
        }
      }
    }

    return {
      id: 9000 + safeDepth,
      campaignId: biomeId,
      isEndless: true,
      depth: safeDepth,
      seed: seedStr,
      code: `DEPTH ${safeDepth}`,
      name: `Core Layer ${safeDepth}`,
      subtitle: `Endless Descent • Seed ${seedStr}`,
      tip: 'Chain Argon pickups within 3s for Combo Multipliers & bonus Overdrive charges!',
      gemsRequired: Math.min(gemsRequired, Math.max(1, placedGems)),
      lavaSpeed: Math.max(1.2, 2.4 - safeDepth * 0.08),
      parTime: 28 + safeDepth * 4,
      grid: grid.map(r => r.join(''))
    };
  }

  class ArgonEndless {
    constructor() {
      this.active = false;
      this.isDaily = false;
      this.seed = '';
      this.depth = 1;
      this.totalScore = 0;
      this.upgrades = {};
      this.pickedHistory = [];
      this.stats = this.loadStats();
    }

    loadStats() {
      try {
        const raw = localStorage.getItem(STATS_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return { bestDepth: 0, bestScore: 0, dailyBestDepth: {}, dailyBestScore: {} };
    }

    saveStats() {
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(this.stats));
      } catch (e) {}
    }

    startRun(isDaily = false) {
      this.active = true;
      this.isDaily = Boolean(isDaily);
      this.seed = isDaily ? `DAILY-${getTodayKey()}` : `RUN-${Math.floor(100000 + Math.random() * 899999)}`;
      this.depth = 1;
      this.totalScore = 0;
      this.upgrades = {};
      this.pickedHistory = [];
      return generateDepthLevel(this.depth, this.seed);
    }

    stopRun() {
      this.active = false;
      this.upgrades = {};
    }

    recordDepthClear(floorScore) {
      this.totalScore += (floorScore || 0) + this.depth * 250;
      if (this.depth > (this.stats.bestDepth || 0)) this.stats.bestDepth = this.depth;
      if (this.totalScore > (this.stats.bestScore || 0)) this.stats.bestScore = this.totalScore;
      if (this.isDaily) {
        const day = getTodayKey();
        this.stats.dailyBestDepth[day] = Math.max(this.stats.dailyBestDepth[day] || 0, this.depth);
        this.stats.dailyBestScore[day] = Math.max(this.stats.dailyBestScore[day] || 0, this.totalScore);
      }
      this.saveStats();
    }

    rollUpgradeChoices() {
      const rand = mulberry32(hashString(`${this.seed}:draft:${this.depth}`));
      const pool = UPGRADE_POOL.slice();
      const picks = [];
      while (picks.length < 3 && pool.length > 0) {
        const idx = Math.floor(rand() * pool.length);
        picks.push(pool.splice(idx, 1)[0]);
      }
      return picks;
    }

    applyUpgradeAndAdvance(upgradeId) {
      const up = UPGRADE_POOL.find(u => u.id === upgradeId);
      if (up) {
        up.apply(this.upgrades);
        this.pickedHistory.push(up.id);
      }
      this.depth++;
      return generateDepthLevel(this.depth, this.seed);
    }
  }

  window.ArgonEndless = {
    ArgonEndless,
    UPGRADE_POOL,
    generateDepthLevel,
    getTodayKey,
    instance: new ArgonEndless()
  };
})();
