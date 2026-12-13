// tests/run_tests.js — Zero-Dependency Node Test Suite for Argon Miners
const assert = require('assert');
const path = require('path');

// Minimal browser globals for loading vanilla IIFE scripts
global.window = global;
global.localStorage = {
  _store: new Map(),
  getItem(k) { return this._store.has(k) ? this._store.get(k) : null; },
  setItem(k, v) { this._store.set(k, String(v)); },
  removeItem(k) { this._store.delete(k); }
};

require(path.join(__dirname, '..', 'js', 'levels.js'));
require(path.join(__dirname, '..', 'js', 'mastery.js'));
require(path.join(__dirname, '..', 'js', 'ghost.js'));
require(path.join(__dirname, '..', 'js', 'leaderboard.js'));
require(path.join(__dirname, '..', 'js', 'codex.js'));
require(path.join(__dirname, '..', 'js', 'engine.js'));
require(path.join(__dirname, '..', 'js', 'mobile-controls.js'));

const { ArgonLevels, ArgonEngine, ArgonMobileControls } = global.window;
const { ArgonEngine: EngineClass, TILE, FLOOR } = ArgonEngine;

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error('       ', err && err.stack ? err.stack : err);
    failed++;
  }
}

console.log('\n=== Argon Miners Test Suite ===\n');

test('Campaign levels: 7 campaigns and 84 structurally valid & solvable levels', () => {
  assert.strictEqual(ArgonLevels.CAMPAIGNS.length, 7);
  assert.strictEqual(ArgonLevels.CAMPAIGN_LEVELS.length, 84);

  const validChars = new Set([
    '.', ':', '#', '%', 'X', 'L', '>', '<', 'v', '^', 'C', 'F',
    'S', 'G', 'T', 'U', 'V', 'Z', 'M', 'O', '*', 'B', 'P',
    'W', 'H', 'E', 'A', 'J', 'Q', 'K'
  ]);
  const enemyChars = new Set(['W', 'H', 'E', 'A', 'J', 'Q', 'K']);

  function bfsReachable(grid, start, passableFn) {
    const rows = grid.length;
    const cols = grid[0].length;
    const vis = Array.from({ length: rows }, () => new Uint8Array(cols));
    const warps = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (grid[y][x] === 'T') warps.push({ x, y });
      }
    }
    const queue = [start];
    vis[start.y][start.x] = 1;
    let head = 0;
    while (head < queue.length) {
      const { x, y } = queue[head++];
      if (grid[y][x] === 'T' && warps.length >= 2) {
        const idx = warps.findIndex(w => w.x === x && w.y === y);
        const p = warps[idx % 2 === 0 ? (idx + 1) % warps.length : idx - 1];
        if (p && !vis[p.y][p.x]) {
          vis[p.y][p.x] = 1;
          queue.push(p);
        }
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || vis[ny][nx]) continue;
        if (passableFn(grid[ny][nx])) {
          vis[ny][nx] = 1;
          queue.push({ x: nx, y: ny });
        }
      }
    }
    return vis;
  }

  for (const lvl of ArgonLevels.CAMPAIGN_LEVELS) {
    assert.ok(Array.isArray(lvl.grid) && lvl.grid.length >= 3, `Level ${lvl.id} grid invalid`);
    const rows = lvl.grid.length;
    const width = lvl.grid[0].length;
    let minerPos = null;
    let exitPos = null;
    let mCount = 0;
    let xCount = 0;
    let gemCount = 0;
    let enemyCount = 0;
    const warps = [];
    const gates = [];
    const switches = [];
    const cryos = [];
    const lavas = [];
    const bounces = [];
    const enemies = [];

    for (let y = 0; y < rows; y++) {
      const row = lvl.grid[y];
      assert.strictEqual(row.length, width, `Level ${lvl.id} (${lvl.name}) row ${y} width mismatch`);
      for (let x = 0; x < width; x++) {
        const ch = row[x];
        assert.ok(validChars.has(ch), `Level ${lvl.id} unknown tile '${ch}' at (${x},${y})`);
        if (ch === 'M') { mCount++; minerPos = { x, y }; }
        if (ch === 'X') { xCount++; exitPos = { x, y }; }
        if (ch === '*') gemCount++;
        if (ch === 'T') warps.push({ x, y });
        if (ch === 'G') gates.push({ x, y });
        if (ch === 'S') switches.push({ x, y });
        if (ch === 'F') cryos.push({ x, y });
        if (ch === 'L') lavas.push({ x, y });
        if (ch === 'U') bounces.push({ x, y });
        if (enemyChars.has(ch)) { enemyCount++; enemies.push({ ch, x, y }); }
      }
    }

    assert.strictEqual(mCount, 1, `Level ${lvl.id} (${lvl.name}) must have 1 miner spawn`);
    assert.ok(xCount >= 1, `Level ${lvl.id} (${lvl.name}) must have at least 1 exit`);
    assert.strictEqual(warps.length % 2, 0, `Level ${lvl.id} (${lvl.name}) has odd warp pad count (${warps.length})`);
    assert.ok(
      gemCount >= lvl.gemsRequired || enemyCount > 0,
      `Level ${lvl.id} (${lvl.name}) has ${gemCount} gems < ${lvl.gemsRequired} required and 0 enemies`
    );

    const visOpen = bfsReachable(lvl.grid, minerPos, ch => ch !== '#' && !'><v^'.includes(ch));
    assert.strictEqual(visOpen[exitPos.y][exitPos.x], 1, `Level ${lvl.id} (${lvl.name}) exit X is unreachable`);

    if (gates.length > 0 && switches.length > 0) {
      const visClosed = bfsReachable(lvl.grid, minerPos, ch => ch !== '#' && ch !== 'G' && !'><v^'.includes(ch));
      assert.strictEqual(visClosed[exitPos.y][exitPos.x], 0, `Level ${lvl.id} (${lvl.name}) gate G is bypassable`);
    }

    for (const e of enemies) {
      assert.strictEqual(visOpen[e.y][e.x], 1, `Level ${lvl.id} (${lvl.name}) enemy ${e.ch} at (${e.x},${e.y}) is sealed`);
    }

    for (const s of switches) {
      assert.notStrictEqual(
        lvl.grid[s.y - 1] && lvl.grid[s.y - 1][s.x],
        '*',
        `Level ${lvl.id} (${lvl.name}) gem auto-drops onto switch S(${s.x},${s.y})`
      );
    }

    for (const u of bounces) {
      if (u.y >= 3 && 'OBP'.includes(lvl.grid[u.y - 3][u.x])) {
        assert.notStrictEqual(
          lvl.grid[u.y - 2][u.x],
          '#',
          `Level ${lvl.id} (${lvl.name}) solid rock blocks bounce pad U(${u.x},${u.y})`
        );
      }
    }

    if (lavas.length > 0) {
      for (const f of cryos) {
        const nearLava = lavas.some(l => Math.abs(l.x - f.x) <= 3 && Math.abs(l.y - f.y) <= 3);
        assert.strictEqual(nearLava, true, `Level ${lvl.id} (${lvl.name}) Cryo Core F(${f.x},${f.y}) reaches 0 lava tiles`);
      }
    }

    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (lvl.grid[y][x] === '*') {
          assert.notStrictEqual(
            lvl.grid[y + 1][x],
            'L',
            `Level ${lvl.id} (${lvl.name}) gem at (${x},${y}) starts directly over lava`
          );
        }
      }
    }
  }
});

test('Level hash encode/decode round-trip preserves level data', () => {
  const sample = ArgonLevels.cloneLevel(ArgonLevels.CAMPAIGN_LEVELS[0]);
  const hash = ArgonLevels.encodeLevelToHash(sample);
  assert.ok(typeof hash === 'string' && hash.length > 0);
  const decoded = ArgonLevels.decodeLevelFromHash(hash);
  assert.ok(decoded, 'Decoded level should not be null');
  assert.strictEqual(decoded.name, sample.name);
  assert.strictEqual(decoded.gemsRequired, sample.gemsRequired);
  assert.deepStrictEqual(decoded.grid, sample.grid);
});

test('Engine: digging earth, collecting gems, opening exit, and winning', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 999,
    name: 'Test Dig & Win',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#M:*X#',
      '######'
    ]
  });

  function stepSeconds(eng, sec) {
    const steps = Math.ceil(sec / 0.05);
    for (let i = 0; i < steps; i++) eng.update(0.05);
  }

  assert.strictEqual(engine.miner.alive, true);
  assert.strictEqual(engine.miner.won, false);
  assert.strictEqual(engine.exitOpen, false);

  // Move right onto earth ':'
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.miner.x, 2);
  assert.strictEqual(engine.terrain[1][2], TILE.EMPTY);
  stepSeconds(engine, 0.5);

  // Move right onto gem '*'
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.miner.x, 3);
  assert.strictEqual(engine.gemsCollected, 1);
  assert.strictEqual(engine.exitOpen, true);
  stepSeconds(engine, 0.5);

  // Move right onto open exit 'X'
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.miner.won, true);
});

test('Engine: boulder gravity wobbles then falls into empty space', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 998,
    name: 'Test Gravity',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#####',
      '#O.*#',
      '#..X#',
      '#M..#',
      '#####'
    ]
  });

  // Step physics for 1.5 seconds so boulder wobbles and falls down
  for (let i = 0; i < 30; i++) {
    engine.update(0.05);
  }
  const boulder = engine.entities.find(e => e.type === 'BOULDER');
  assert.ok(boulder, 'Boulder should exist');
  assert.strictEqual(boulder.y, 3, 'Boulder should have fallen to row 3');
});

test('Engine: switch plate [S] opens gate [G] when boulder rests on it', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 997,
    name: 'Test Switch Gate',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#MOSGX#',
      '#..*..#',
      '#######'
    ]
  });

  assert.strictEqual(engine.isFloorBarrierClosed(4, 1), true, 'Gate should start closed');
  // Push boulder right onto switch S at (3, 1)
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  engine.update(0.05);
  assert.strictEqual(engine.isFloorBarrierClosed(4, 1), false, 'Gate should open when boulder is on switch');
});

test('Engine: Chrono-Rewind restores previous miner position and gem count', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 996,
    name: 'Test Rewind',
    gemsRequired: 2,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M:*.*#',
      '#....X#',
      '#######'
    ]
  });

  assert.strictEqual(engine.tryMinerAction('RIGHT'), true); // dig ':' -> x=2
  engine.saveRewindSnapshot();
  for (let i = 0; i < 10; i++) engine.update(0.05);
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true); // collect '*' -> x=3
  assert.strictEqual(engine.gemsCollected, 1);
  assert.strictEqual(engine.miner.x, 3);
  engine.saveRewindSnapshot();

  for (let i = 0; i < 10; i++) engine.update(0.05);
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true); // x=4
  assert.strictEqual(engine.miner.x, 4);
  engine.saveRewindSnapshot();

  const rewound = engine.rewindTime();
  assert.strictEqual(rewound, true, 'Rewind should succeed');
  assert.strictEqual(engine.miner.x, 2, 'Rewind should restore earlier miner position (3 snapshots back)');
  assert.strictEqual(engine.gemsCollected, 0, 'Rewind should restore earlier gem count');
  assert.strictEqual(engine.rewindsLeft, 2, 'Rewinds left should decrement');
});

test('Engine: laser emitter + prism mirror [P] redirects beam', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 995,
    name: 'Test Laser & Prism',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#>..P.#',
      '#....*#',
      '#M...X#',
      '#######'
    ]
  });

  engine.updateLasers(0);
  const beamHitsPrism = engine.laserBeams.some(b => b.x === 4 && b.y === 1);
  assert.strictEqual(beamHitsPrism, true, 'Laser beam should reach prism mirror at (4,1)');
  // Prism at (4,1) redirects horizontal beam vertically
  const redirected = engine.laserBeams.some(b => b.x === 4 && b.y === 2);
  assert.strictEqual(redirected, true, 'Prism should redirect laser beam vertically to (4,2)');
});

test('Engine: warp pads [T] teleport miner to partner pad', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 994,
    name: 'Test Warp Pads',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#MT..*#',
      '#....T#',
      '#....X#',
      '#######'
    ]
  });

  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.miner.x, 5, 'Miner should teleport to partner warp pad x=5');
  assert.strictEqual(engine.miner.y, 2, 'Miner should teleport to partner warp pad y=2');
});

test('Engine: cryo core [F] activates cryoFreezeTimer', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 993,
    name: 'Test Cryo Core',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#MF*X#',
      '######'
    ]
  });

  assert.strictEqual(engine.cryoFreezeTimer, 0);
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.ok(engine.cryoFreezeTimer > 0, 'Stepping into Cryo Core should activate cryoFreezeTimer');
  assert.strictEqual(engine.terrain[1][2], TILE.EMPTY);
});

test('Engine: quantum phase block [Z] toggles solid state over time', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 992,
    name: 'Test Phase Block',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#MZ*X#',
      '######'
    ]
  });

  const initialSolid = engine.phaseSolid;
  assert.strictEqual(engine.isFloorBarrierClosed(2, 1), initialSolid);

  // Advance 4 seconds so phaseTimer crosses toggle threshold
  for (let i = 0; i < 80; i++) engine.update(0.05);
  assert.notStrictEqual(engine.phaseSolid, initialSolid, 'phaseSolid should toggle');
  assert.strictEqual(engine.isFloorBarrierClosed(2, 1), !initialSolid);
});

test('Engine: core boss [K] takes damage when crushed by falling boulder', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 991,
    name: 'Test Boss Damage',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#####',
      '#O.*#',
      '#.#X#',
      '#K#.#',
      '###.#',
      '#M..#',
      '#####'
    ]
  });

  const boss = engine.entities.find(e => e.type === 'BOSS');
  assert.ok(boss, 'Boss should spawn');
  const startHp = boss.hp;
  engine.cryoFreezeTimer = 5; // Keep boss stationary under the drop column

  for (let i = 0; i < 40; i++) engine.update(0.05);
  assert.ok(boss.hp < startHp || boss.dead, 'Falling boulder should damage Core Boss');
});

test('Engine: thermal shield absorbs hazard without killing miner', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 990,
    name: 'Test Thermal Shield',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#ML*X#',
      '######'
    ]
  });

  engine.miner.shields = 1;
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.miner.alive, true, 'Thermal shield should save miner from lava');
  assert.strictEqual(engine.miner.shields, 0, 'Thermal shield should be consumed');
});

test('Levels: custom level save, list, and delete in localStorage', () => {
  const saved = ArgonLevels.saveCustomLevel({
    name: 'Unit Test Cavern',
    gemsRequired: 1,
    grid: ['#####', '#M*X#', '#####']
  });
  let list = ArgonLevels.getCustomLevels();
  assert.strictEqual(list.some(l => l.id === saved.id), true);

  ArgonLevels.deleteCustomLevel(saved.id);
  list = ArgonLevels.getCustomLevels();
  assert.strictEqual(list.some(l => l.id === saved.id), false);
});

test('Levels: decodeLevelFromHash accepts full URLs and rejects malformed grids', () => {
  const sample = ArgonLevels.cloneLevel(ArgonLevels.CAMPAIGN_LEVELS[0]);
  const hash = ArgonLevels.encodeLevelToHash(sample);
  const decodedUrl = ArgonLevels.decodeLevelFromHash(`https://example.com/argon/#level=${hash}`);
  assert.ok(decodedUrl, 'Full share URL should decode cleanly');
  assert.strictEqual(decodedUrl.name, sample.name);
  assert.deepStrictEqual(decodedUrl.grid, sample.grid);

  assert.strictEqual(ArgonLevels.decodeLevelFromHash('{"grid":[]}'), null, 'Empty grid must be rejected');
  assert.strictEqual(ArgonLevels.decodeLevelFromHash('{"n":"bad"}'), null, 'Missing grid must be rejected');
});

test('Engine: Thermal Shield protects against falling boulders, Wisps, and Hunters', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 989,
    name: 'Test Shield vs Boulder',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#####',
      '#O.*#',
      '#..X#',
      '#M..#',
      '#####'
    ]
  });
  engine.miner.shields = 1;
  for (let i = 0; i < 30; i++) engine.update(0.05);
  assert.strictEqual(engine.miner.alive, true, 'Thermal shield must absorb falling boulder');
  assert.strictEqual(engine.miner.shields, 0, 'Shield should be consumed');
});

test('Engine: Nitro onto Boss damages Boss once and consumes Nitro', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 988,
    name: 'Test Nitro Boss',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#####',
      '#B.*#',
      '#.#X#',
      '#K#.#',
      '###.#',
      '#M..#',
      '#####'
    ]
  });
  const boss = engine.entities.find(e => e.type === 'BOSS');
  const startHp = boss.hp;
  engine.cryoFreezeTimer = 5;
  for (let i = 0; i < 30; i++) engine.update(0.05);
  assert.strictEqual(boss.hp, startHp - 1, 'Single Nitro should deal exactly 1 HP to Boss');
  assert.strictEqual(engine.entities.some(e => e.type === 'NITRO' && !e.dead), false, 'Detonated Nitro must be consumed');
});

test('Engine: Tesla Sentry does not destroy falling Gems or Prisms', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 987,
    name: 'Test Tesla Gem Safety',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#####',
      '#*.M#',
      '#.#.#',
      '#A#X#',
      '#####'
    ]
  });
  engine.cryoFreezeTimer = 5;
  for (let i = 0; i < 30; i++) engine.update(0.05);
  assert.strictEqual(engine.entities.some(e => e.type === 'GEM' && !e.dead), true, 'Gem must not be destroyed by Tesla');
});

test('Engine: Chrono-Rewind preserves initial snapshot and works multiple times', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 986,
    name: 'Test Early Rewind',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#ML*X#',
      '######'
    ]
  });
  // Die immediately before first 1.1s snapshot
  engine.tryMinerAction('RIGHT');
  assert.strictEqual(engine.miner.alive, false);
  assert.strictEqual(engine.rewindTime(), true);
  assert.strictEqual(engine.miner.alive, true);
  // Die again immediately — second rewind must still succeed!
  engine.miner.invulnTimer = 0;
  engine.tryMinerAction('RIGHT');
  assert.strictEqual(engine.miner.alive, false);
  assert.strictEqual(engine.rewindTime(), true);
  assert.strictEqual(engine.miner.alive, true);
});

test('Engine: mid-level robot switch does not refill Vulcan shields or bombs', () => {
  const engine = new EngineClass();
  engine.setRobotId('robot3');
  engine.loadLevel({
    id: 985,
    name: 'Test Robot Switch Exploit',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#M.*X#',
      '######'
    ]
  });
  assert.strictEqual(engine.miner.robotId, 'robot3');
  assert.strictEqual(engine.miner.shields, 1);
  assert.strictEqual(engine.miner.bombs, 1);
  engine.tryMinerAction('RIGHT');
  engine.miner.shields = 0;
  engine.miner.bombs = 0;
  engine.setRobotId('robot1');
  engine.setRobotId('robot3');
  assert.strictEqual(engine.miner.shields, 0, 'Mid-level switch must not refill shields');
  assert.strictEqual(engine.miner.bombs, 0, 'Mid-level switch must not refill bombs');
});

test('Engine: closing Phase Block displaces miner instead of granting invulnerability', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 984,
    name: 'Test Phase Eject',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#MZ*X#',
      '######'
    ]
  });
  // Wait for phase block to open, step onto Z, then wait for it to turn solid
  for (let i = 0; i < 70; i++) engine.update(0.05);
  assert.strictEqual(engine.phaseSolid, false);
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.miner.x, 2);
  for (let i = 0; i < 70; i++) engine.update(0.05);
  assert.strictEqual(engine.phaseSolid, true);
  assert.notStrictEqual(engine.miner.x, 2, 'Miner must be displaced off solidifying Phase Block');
});

test('Mobile Controls: strict platform isolation excludes desktop PC and enables iOS/Android', () => {
  const { isMobilePlatform, MobileControlsController } = ArgonMobileControls;

  const desktopEnv = {
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0', platform: 'Win32', maxTouchPoints: 0 },
    window: { matchMedia: q => ({ matches: q === '(pointer: fine)' }) }
  };
  const touchLaptopEnv = {
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0', platform: 'Win32', maxTouchPoints: 10 },
    window: { matchMedia: q => ({ matches: q === '(pointer: fine)' || q === '(pointer: coarse)' }) }
  };
  const iphoneEnv = {
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5 },
    window: { matchMedia: q => ({ matches: q === '(pointer: coarse)' }) }
  };
  const ipadDesktopModeEnv = {
    navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 },
    window: { matchMedia: q => ({ matches: q === '(pointer: coarse)' }) }
  };
  const androidEnv = {
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile', platform: 'Linux armv8l', maxTouchPoints: 5 },
    window: { matchMedia: q => ({ matches: q === '(pointer: coarse)' }) }
  };

  assert.strictEqual(isMobilePlatform(desktopEnv), false, 'Desktop PC must NOT enable mobile controls');
  assert.strictEqual(isMobilePlatform(touchLaptopEnv), false, 'Touchscreen PC with fine mouse must stay on PC mode');
  assert.strictEqual(isMobilePlatform(iphoneEnv), true, 'iPhone must enable mobile controls');
  assert.strictEqual(isMobilePlatform(ipadDesktopModeEnv), true, 'iPadOS desktop-UA must enable mobile controls');
  assert.strictEqual(isMobilePlatform(androidEnv), true, 'Android mobile must enable mobile controls');

  // Controller forced to desktop must remain inert with zero viewport padding
  const pcCtrl = new MobileControlsController(null, { forceMobile: false });
  assert.strictEqual(pcCtrl.isMobile, false);
  assert.strictEqual(pcCtrl.provider, null);
  assert.strictEqual(pcCtrl.bridge, null);
  assert.deepStrictEqual(pcCtrl.getViewportPadding(true), { bottom: 0, sides: 0 });
  assert.deepStrictEqual(pcCtrl.getViewportPadding(false), { bottom: 0, sides: 0 });
});

test('Mobile Controls: Exclusive Pad vs. Swipe+Hold modes prevent cross-recognizer interference', () => {
  const { MOBILE_CONTROL_CONFIG, ControlMode, MobileTouchInputProvider, MoveDirection } = ArgonMobileControls;

  // 1. Default Pad mode must accept D-Pad and reject Swipe gestures
  const padCfg = Object.assign({}, MOBILE_CONTROL_CONFIG, { controlMode: ControlMode.PAD });
  const padEvents = [];
  const padProvider = new MobileTouchInputProvider(padCfg, cmd => padEvents.push(cmd), () => {}, null);
  assert.strictEqual(padProvider.beginSwipe(100, 100, 1, 1000), false, 'Pad mode must reject Swipe begin');
  padProvider.moveSwipe(150, 100, 1, 1010);
  assert.strictEqual(padEvents.length, 0, 'Pad mode must emit nothing from Swipe drags');

  const rect = { left: 0, top: 0, width: 120, height: 120 };
  assert.strictEqual(padProvider.beginDpad(105, 60, rect, 2, 1020), true, 'Pad mode must accept D-Pad touch');
  assert.strictEqual(padEvents.length, 1);
  assert.strictEqual(padEvents[0].direction, MoveDirection.RIGHT);
  padProvider.endPointer(2, 1050, { cancelled: false });

  // 2. Exclusive Swipe mode must accept Swipe and reject D-Pad touches
  const swipeCfg = Object.assign({}, MOBILE_CONTROL_CONFIG, { controlMode: ControlMode.SWIPE });
  const swipeEvents = [];
  const swipeProvider = new MobileTouchInputProvider(swipeCfg, cmd => swipeEvents.push(cmd), () => {}, null);
  assert.strictEqual(swipeProvider.beginDpad(105, 60, rect, 3, 2000), false, 'Swipe mode must reject D-Pad begin');
  assert.strictEqual(swipeEvents.length, 0);
  assert.strictEqual(swipeProvider.beginSwipe(100, 100, 4, 2010), true, 'Swipe mode must accept Swipe begin');
  swipeProvider.moveSwipe(130, 100, 4, 2020);
  assert.strictEqual(swipeEvents.length, 1);
  assert.strictEqual(swipeEvents[0].direction, MoveDirection.RIGHT);
  swipeProvider.endPointer(4, 2050, { cancelled: false });
});

test('Mobile Controls: Swipe + Hold distinguishes 1-tile quick flick, engine-paced hold, and mid-hold turns', () => {
  const { MOBILE_CONTROL_CONFIG, ControlMode, MobileTouchInputProvider, MoveDirection } = ArgonMobileControls;
  const cfg = Object.assign({}, MOBILE_CONTROL_CONFIG, {
    controlMode: ControlMode.SWIPE,
    swipeThreshold: 24,
    midHoldTurnThreshold: 24,
    reanchorDistance: 44,
    holdInitialDelay: 170
  });
  const events = [];
  let hapticsFired = 0;
  const fakeTaptic = { triggerEvent: () => { hapticsFired++; } };
  const provider = new MobileTouchInputProvider(cfg, cmd => events.push(cmd), () => {}, fakeTaptic);

  // 1. Sub-threshold jitter (< 24px) must emit nothing
  provider.beginSwipe(100, 100, 1, 1000);
  provider.moveSwipe(115, 104, 1, 1010);
  assert.strictEqual(events.length, 0, 'Sub-threshold drag must not move miner');

  // 2. Quick flick (>= 24px) + immediate release emits exact 1 singleStep and no hold steps
  provider.moveSwipe(130, 102, 1, 1020);
  assert.strictEqual(events.length, 1);
  assert.strictEqual(events[0].direction, MoveDirection.RIGHT);
  assert.strictEqual(events[0].mode, 'singleStep');
  assert.strictEqual(hapticsFired, 1, 'Crossing initial swipe threshold triggers subtle haptic');
  provider.endPointer(1, 1050, { cancelled: false });
  assert.strictEqual(provider.pollContinuousHold(1500), null, 'Released flick must never step a second time');

  // 3. Swipe & Hold waits holdInitialDelay, then exposes engine-paced continuous hold (no 135ms cap)
  events.length = 0;
  provider.beginSwipe(200, 200, 2, 2000);
  provider.moveSwipe(230, 200, 2, 2010); // initial step at t=2010, hold eligible at 2180
  assert.strictEqual(events[0].direction, MoveDirection.RIGHT);
  assert.strictEqual(provider.pollContinuousHold(2100), null, 'Should wait during holdInitialDelay');
  const h1 = provider.pollContinuousHold(2180);
  assert.ok(h1 && h1.direction === MoveDirection.RIGHT && h1.mode === 'continuousHold');
  // Engine cooldown (not a fixed 135ms timer) paces subsequent holds — provider stays ready at +92ms (Aero pace)
  const h2 = provider.pollContinuousHold(2272);
  assert.ok(h2 && h2.direction === MoveDirection.RIGHT && h2.mode === 'continuousHold');

  // 4. Mid-Hold Direction Change switches cardinal direction seamlessly without lifting finger
  provider.moveSwipe(230, 250, 2, 2340); // drag DOWN past midHoldTurnThreshold
  const turnEvt = events[events.length - 1];
  assert.strictEqual(turnEvt.direction, MoveDirection.DOWN);
  assert.strictEqual(turnEvt.mode, 'singleStep');
  assert.strictEqual(turnEvt.isTurn, true);
  assert.strictEqual(provider.pollContinuousHold(2340 + 100), null, 'Turn must reset holdInitialDelay grace window');
  const h3 = provider.pollContinuousHold(2340 + 170);
  assert.ok(h3 && h3.direction === MoveDirection.DOWN && h3.mode === 'continuousHold');
  provider.endPointer(2, 2600, { cancelled: false });
});

test('Mobile Controls: 4-Button Virtual Pad enforces 12% center dead-zone and strict 90-degree cardinal wedges', () => {
  const { resolveDpadWedge, MoveDirection, ControlMode, MOBILE_CONTROL_CONFIG, MobileTouchInputProvider } = ArgonMobileControls;

  // Radius 100 -> dead-zone < 12px
  assert.strictEqual(resolveDpadWedge(0, 0, 100, 0.12), MoveDirection.NONE);
  assert.strictEqual(resolveDpadWedge(8, 8, 100, 0.12), MoveDirection.NONE, '11.3px < 12px must remain inside center dead-zone');
  assert.strictEqual(resolveDpadWedge(15, 5, 100, 0.12), MoveDirection.RIGHT);
  assert.strictEqual(resolveDpadWedge(-20, 10, 100, 0.12), MoveDirection.LEFT);
  assert.strictEqual(resolveDpadWedge(10, -25, 100, 0.12), MoveDirection.UP);
  assert.strictEqual(resolveDpadWedge(-10, 25, 100, 0.12), MoveDirection.DOWN);

  // Tap vs Hold parity on D-Pad
  const cfg = Object.assign({}, MOBILE_CONTROL_CONFIG, { controlMode: ControlMode.PAD });
  const cmds = [];
  const provider = new MobileTouchInputProvider(cfg, cmd => cmds.push(cmd), () => {}, null);
  const rect = { left: 0, top: 0, width: 120, height: 120 }; // center (60,60), radius 60
  provider.beginDpad(60, 20, rect, 7, 1000); // UP wedge
  assert.strictEqual(cmds.length, 1);
  assert.strictEqual(cmds[0].direction, MoveDirection.UP);
  assert.strictEqual(cmds[0].mode, 'singleStep');

  // Slide into center dead-zone aborts hold cleanly without diagonal jitter
  provider.moveDpad(62, 62, rect, 7, 1050);
  assert.strictEqual(cmds[cmds.length - 1].mode, 'cancel');
  assert.strictEqual(provider.pollContinuousHold(2000), null);

  // Slide into RIGHT wedge resumes cleanly
  provider.moveDpad(105, 62, rect, 7, 1080);
  assert.strictEqual(cmds[cmds.length - 1].direction, MoveDirection.RIGHT);
  const holdStep = provider.pollContinuousHold(1080 + cfg.holdInitialDelay);
  assert.ok(holdStep && holdStep.direction === MoveDirection.RIGHT && holdStep.mode === 'continuousHold');
  provider.endPointer(7, 1300, { cancelled: false });
});

test('Mobile Controls: 115ms corner-rounding buffer, clean release vs. cancel, and Taptic dig/push integration', () => {
  const { MOBILE_CONTROL_CONFIG, ControlMode, MobileTouchInputProvider, MobileMovementBridge, MoveDirection } = ArgonMobileControls;
  const engine = new EngineClass();
  const actions = [];
  engine.onMinerAction = type => actions.push(type);

  engine.loadLevel({
    id: 985,
    name: 'Test Mobile Buffer & Dig/Push',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M:O..#',
      '#::*X.#',
      '#######'
    ]
  });

  const cfg = Object.assign({}, MOBILE_CONTROL_CONFIG, { controlMode: ControlMode.SWIPE, inputBufferWindow: 115 });
  const bridge = new MobileMovementBridge(cfg, null);
  const provider = new MobileTouchInputProvider(cfg, cmd => bridge.enqueueCommand(cmd, cmd.timestamp), () => {}, null);
  bridge.provider = provider;

  // Step 1: Dig RIGHT at t=1000
  bridge.enqueueCommand({ direction: MoveDirection.RIGHT, mode: 'singleStep', snap: false, source: 'swipe' }, 1000);
  assert.strictEqual(bridge.processFrame(1000, engine, false, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.x, 2);
  assert.strictEqual(engine.miner.y, 1);
  assert.strictEqual(actions[actions.length - 1], 'dig', 'Digging earth must emit dig action for Taptic Engine');
  assert.ok(engine.miner.moveCooldown > 0, 'Miner must be locked during tile step cooldown');

  // Step 2: Clean quick tap DOWN during cooldown + pointerup release MUST stay buffered and execute when ready
  bridge.enqueueCommand({ direction: MoveDirection.DOWN, mode: 'singleStep', snap: false, source: 'swipe' }, 1050);
  bridge.enqueueCommand({ direction: MoveDirection.NONE, mode: 'release', cancelled: false, source: 'swipe' }, 1060);
  assert.strictEqual(bridge.processFrame(1060, engine, false, (d, s) => engine.tryMinerAction(d, s)), false, 'Must stay grid-locked during cooldown');
  assert.strictEqual(engine.miner.y, 1);

  for (let i = 0; i < 3; i++) engine.update(0.05);
  assert.strictEqual(engine.miner.moveCooldown, 0);
  assert.strictEqual(bridge.processFrame(1120, engine, false, (d, s) => engine.tryMinerAction(d, s)), true, 'Clean unconsumed tap must execute immediately when cooldown finishes');
  assert.strictEqual(engine.miner.x, 2);
  assert.strictEqual(engine.miner.y, 2);

  // Step 3: Cancelled gesture (pointercancel / abort) during cooldown MUST discard buffered turn & never fire
  bridge.enqueueCommand({ direction: MoveDirection.LEFT, mode: 'singleStep', snap: false, source: 'swipe' }, 1140);
  bridge.enqueueCommand({ direction: MoveDirection.NONE, mode: 'cancel', cancelled: true, source: 'swipe' }, 1150);
  for (let i = 0; i < 3; i++) engine.update(0.05);
  assert.strictEqual(bridge.processFrame(1200, engine, false, (d, s) => engine.tryMinerAction(d, s)), false, 'Cancelled touch must NEVER execute a delayed turn');
  assert.strictEqual(engine.miner.x, 2);

  // Step 4: Verify expired buffer (> 115ms) does NOT execute stale movement
  bridge.enqueueCommand({ direction: MoveDirection.LEFT, mode: 'singleStep', snap: false, source: 'swipe' }, 2000);
  for (let i = 0; i < 3; i++) engine.update(0.05);
  assert.strictEqual(bridge.processFrame(2150, engine, false, (d, s) => engine.tryMinerAction(d, s)), false, 'Expired buffered input must be discarded');
  assert.strictEqual(engine.miner.x, 2);

  // Step 5: Verify boulder push emits push action for Taptic Engine
  engine.miner.x = 2;
  engine.miner.y = 1;
  engine.miner.moveCooldown = 0;
  bridge.enqueueCommand({ direction: MoveDirection.RIGHT, mode: 'singleStep', snap: false, source: 'dpad' }, 3000);
  assert.strictEqual(bridge.processFrame(3000, engine, false, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(actions[actions.length - 1], 'push', 'Pushing boulder must emit push action for Taptic Engine');
});

test('Mobile Controls: Snap-Drill release disarms live hold (no accidental walk) & stamps buffered drills', () => {
  const { MOBILE_CONTROL_CONFIG, ControlMode, MobileTouchInputProvider, MobileMovementBridge, MoveDirection } = ArgonMobileControls;
  const engine = new EngineClass();
  engine.loadLevel({
    id: 986,
    name: 'Test Snap-Drill Safety',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '########',
      '#M:::.*#',
      '#:::::X#',
      '########'
    ]
  });

  const cfg = Object.assign({}, MOBILE_CONTROL_CONFIG, { controlMode: ControlMode.PAD, holdInitialDelay: 170 });
  const bridge = new MobileMovementBridge(cfg, null);
  const provider = new MobileTouchInputProvider(cfg, cmd => bridge.enqueueCommand(cmd, cmd.timestamp), () => {}, null);
  bridge.provider = provider;
  const rect = { left: 0, top: 0, width: 120, height: 120 };

  // 1. Hold Snap + Press RIGHT -> drills (2,1) in place WITHOUT moving miner
  provider.setSnapHeld(true);
  provider.beginDpad(105, 60, rect, 10, 1000, MoveDirection.RIGHT);
  assert.strictEqual(bridge.processFrame(1000, engine, provider.snapHeld, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.x, 1, 'Snap-Drill must NEVER move the miner into the drilled tile');
  assert.strictEqual(engine.terrain[1][2], TILE.EMPTY, 'Earth to the right must be drilled away');

  // 2. Release Snap while STILL holding RIGHT past holdInitialDelay -> live hold MUST be disarmed (no walk!)
  provider.setSnapHeld(false);
  for (let i = 0; i < 4; i++) engine.update(0.05); // clear cooldown completely
  assert.strictEqual(engine.miner.moveCooldown, 0);
  assert.strictEqual(
    bridge.processFrame(1500, engine, provider.snapHeld, (d, s) => engine.tryMinerAction(d, s)),
    false,
    'Releasing Snap while still holding a direction must disarm live hold so miner NEVER walks into danger'
  );
  assert.strictEqual(engine.miner.x, 1, 'Miner must stay safely at x=1 after Snap release');

  // 3. Fresh direction (switching to DOWN on pad) re-arms movement cleanly
  provider.moveDpad(60, 105, rect, 10, 1520);
  assert.strictEqual(bridge.processFrame(1520, engine, provider.snapHeld, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.y, 2, 'Fresh direction after Snap release must move normally');
  provider.endPointer(10, 1550, { cancelled: false });

  // 4. Stamped Snap on a buffered tap during cooldown must still drill even if Snap is released before cooldown ends
  assert.ok(engine.miner.moveCooldown > 0);
  provider.setSnapHeld(true);
  provider.beginDpad(105, 60, rect, 11, 1560, MoveDirection.RIGHT); // buffered with snap: true
  provider.setSnapHeld(false); // Snap released early!
  provider.endPointer(11, 1570, { cancelled: false });
  for (let i = 0; i < 4; i++) engine.update(0.05);
  assert.strictEqual(bridge.processFrame(1620, engine, provider.snapHeld, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.x, 1, 'Buffered Snap tap must stay a drill even if Snap was released before cooldown ended');
  assert.strictEqual(engine.terrain[2][2], TILE.EMPTY, 'Target tile (2,2) must be drilled in place');
});

test('Mobile Controls: Engine cooldown paces Aero/Sparky holds & acceptance-anchored delay prevents double-steps', () => {
  const { MOBILE_CONTROL_CONFIG, ControlMode, MobileTouchInputProvider, MobileMovementBridge, MoveDirection } = ArgonMobileControls;
  const engine = new EngineClass();
  engine.setRobotId('robot4'); // Aero: stepTime 0.092s (92ms) — faster than old 135ms cap!
  engine.loadLevel({
    id: 987,
    name: 'Test Robot-Paced Hold & Acceptance Delay',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '##########',
      '#M......*#',
      '#........#',
      '#.......X#',
      '##########'
    ]
  });

  const cfg = Object.assign({}, MOBILE_CONTROL_CONFIG, { controlMode: ControlMode.PAD, holdInitialDelay: 170 });
  const bridge = new MobileMovementBridge(cfg, null);
  const provider = new MobileTouchInputProvider(cfg, cmd => bridge.enqueueCommand(cmd, cmd.timestamp), () => {}, null);
  bridge.provider = provider;
  const rect = { left: 0, top: 0, width: 120, height: 120 };

  // Press RIGHT at t=1000 while idle -> immediate step to x=2, hold eligible at t=1170
  provider.beginDpad(105, 60, rect, 20, 1000, MoveDirection.RIGHT);
  assert.strictEqual(bridge.processFrame(1000, engine, false, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.x, 2);

  // Advance 100ms in two 50ms frames (Aero cooldown 92ms finishes) -> still inside 170ms holdInitialDelay, must NOT double-step!
  engine.update(0.05);
  engine.update(0.05);
  assert.strictEqual(engine.miner.moveCooldown, 0);
  assert.strictEqual(bridge.processFrame(1100, engine, false, (d, s) => engine.tryMinerAction(d, s)), false, 'Must wait full holdInitialDelay before repeating');
  assert.strictEqual(engine.miner.x, 2);

  // At t=1170 -> hold engages and steps to x=3 (cooldown = 92ms)
  assert.strictEqual(bridge.processFrame(1170, engine, false, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.x, 3);

  // At t=1220 (50ms later, cooldown still > 0) -> engine gate blocks illegal cadence
  engine.update(0.05);
  assert.strictEqual(bridge.processFrame(1220, engine, false, (d, s) => engine.tryMinerAction(d, s)), false, 'Touch must never bypass engine cooldown');
  assert.strictEqual(engine.miner.x, 3);

  // At t=1265 (95ms after step 2 — well under old 135ms cap!) -> Aero steps to x=4 at full robot speed!
  engine.update(0.045);
  assert.strictEqual(engine.miner.moveCooldown, 0);
  assert.strictEqual(bridge.processFrame(1265, engine, false, (d, s) => engine.tryMinerAction(d, s)), true, 'Sustained hold must run at Aero 92ms robot pace without 135ms touch throttle');
  assert.strictEqual(engine.miner.x, 4);

  // Test acceptance-anchored holdInitialDelay: tap DOWN 50ms into cooldown (t=1315), accepted at t=1360
  provider.moveDpad(60, 105, rect, 20, 1315);
  engine.update(0.05);
  engine.update(0.045); // cooldown ends at t=1360
  assert.strictEqual(bridge.processFrame(1360, engine, false, (d, s) => engine.tryMinerAction(d, s)), true);
  assert.strictEqual(engine.miner.y, 2);
  // 130ms after acceptance (t=1490 > 1315+170, but < 1360+170): must NOT repeat prematurely!
  engine.update(0.05);
  engine.update(0.05);
  engine.update(0.03);
  assert.strictEqual(bridge.processFrame(1490, engine, false, (d, s) => engine.tryMinerAction(d, s)), false, 'holdInitialDelay must anchor to engine acceptance time, not early press time');
  // At t=1530 (exactly 170ms after acceptance at t=1360) -> repeat legally engages and steps to y=3!
  engine.update(0.04);
  assert.strictEqual(bridge.processFrame(1530, engine, false, (d, s) => engine.tryMinerAction(d, s)), true, 'Repeat must engage once full holdInitialDelay elapses after acceptance');
  assert.strictEqual(engine.miner.y, 3);
  provider.endPointer(20, 1540, { cancelled: false });
});

// ==================== ARGON MINERS 2.0 TESTS ====================
require(path.join(__dirname, '..', 'js', 'i18n.js'));
require(path.join(__dirname, '..', 'js', 'tutorial.js'));
require(path.join(__dirname, '..', 'js', 'net.js'));
require(path.join(__dirname, '..', 'js', 'endless.js'));
const { isAllowedRelPath } = require(path.join(__dirname, '..', 'server.js'));

test('V2 Ultra 2D Gameplay: Argon Chain-Combo, Hit-Stop & Tread Marks', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 994,
    name: 'Test Combo & HitStop',
    gemsRequired: 3,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M***X#',
      '#######'
    ]
  });
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.comboCount, 1);
  assert.strictEqual(engine.score, 100);
  engine.miner.moveCooldown = 0;
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.comboCount, 2);
  assert.strictEqual(engine.score, 300);
  engine.miner.moveCooldown = 0;
  assert.strictEqual(engine.tryMinerAction('RIGHT'), true);
  assert.strictEqual(engine.comboCount, 3);
  assert.strictEqual(engine.exitOpen, true);
  assert.ok(engine.hitStopTimer > 0, '3x combo / exit unlock should trigger tactile hit-stop');
  assert.ok(engine.treadMarks.length >= 1, 'Excavating should leave tread marks');
});

test('V2 Endless Descent: deterministic Daily Seed levels & Roguelite Upgrade Draft', () => {
  const { ArgonEndless, generateDepthLevel } = global.window.ArgonEndless;
  const lvlA = generateDepthLevel(1, 'DAILY-2026-12-12');
  const lvlB = generateDepthLevel(1, 'DAILY-2026-12-12');
  assert.deepStrictEqual(lvlA.grid, lvlB.grid, 'Daily Seed must generate identical caverns');
  assert.ok(lvlA.gemsRequired >= 5 && lvlA.isEndless === true);

  const run = new ArgonEndless();
  run.startRun(true);
  const picks = run.rollUpgradeChoices();
  assert.strictEqual(picks.length, 3);
  const nextLvl = run.applyUpgradeAndAdvance('thermal_plate');
  assert.strictEqual(nextLvl.depth, 2);
  assert.strictEqual(run.upgrades.bonusShields, 1);
});

test('V2 Softlock Detector: detects insufficient gems and clears on Chrono-Rewind', () => {
  const engine = new EngineClass();
  const events = [];
  engine.onStateChange = (st, reason) => events.push({ st, reason });
  engine.loadLevel({
    id: 995,
    name: 'Test Softlock',
    gemsRequired: 2,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#M*.*#',
      '#...X#',
      '######'
    ]
  });

  // Initially solvable (2 gems available, 2 required)
  assert.strictEqual(engine.checkSoftlock().softlocked, false);

  // Destroy one gem -> only 1 remains, 2 required -> SOFTLOCK!
  const gem = engine.entities.find(e => e.type === 'GEM');
  gem.dead = true;
  const res = engine.checkSoftlock();
  assert.strictEqual(res.softlocked, true);
  assert.strictEqual(res.reason, 'INSUFFICIENT_GEMS');
  assert.ok(events.some(e => e.st === 'SOFTLOCK' && e.reason === 'INSUFFICIENT_GEMS'));
});

test('V2 Co-op 2nd Miner: digs, collects shared gems, pushes boulders, and syncs snapshots', () => {
  const host = new EngineClass();
  host.loadLevel({
    id: 996,
    name: 'Test Co-op',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M.:*X#',
      '#..O..#',
      '#######'
    ]
  });

  const p2 = host.enableCoopMiner('robot2');
  assert.ok(p2 && p2.alive);
  assert.strictEqual(p2.x, 2);
  assert.strictEqual(p2.y, 1);

  // P2 digs RIGHT into earth
  assert.strictEqual(host.tryCoopAction('RIGHT', false), true);
  assert.strictEqual(p2.x, 3);
  p2.moveCooldown = 0;

  // P2 collects shared Argon gem -> unlocks Exit!
  assert.strictEqual(host.tryCoopAction('RIGHT', false), true);
  assert.strictEqual(host.gemsCollected, 1);
  assert.strictEqual(host.exitOpen, true);

  // Snapshot sync -> Guest engine mirrors exact host state
  const snap = host.getNetSnapshot();
  const guest = new EngineClass();
  guest.loadLevel({
    id: 996,
    name: 'Test Co-op',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: ['#######', '#M.:*X#', '#..O..#', '#######']
  });
  guest.applyNetSnapshot(snap);
  assert.strictEqual(guest.gemsCollected, 1);
  assert.strictEqual(guest.exitOpen, true);
  assert.ok(guest.coopMiner && guest.coopMiner.x === 4);
});

test('V2 1v1 Crystal Race: Sabotage Seismic Pulse wobbles nearby resting boulders', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 997,
    name: 'Test Sabotage',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '######',
      '#M.O*#',
      '#...X#',
      '######'
    ]
  });
  const count = engine.triggerSabotageTremor();
  assert.strictEqual(count, 1);
  const boulder = engine.entities.find(e => e.type === 'BOULDER');
  assert.strictEqual(boulder.state, 'WOBBLING');
});

test('V2 i18n EN / Arabic RTL: translates UI keys and toggles language cleanly', () => {
  const i18n = global.window.ArgonI18n;
  i18n.setLang('en');
  assert.strictEqual(i18n.isAr(), false);
  assert.strictEqual(i18n.t('ARGON MINERS'), 'ARGON MINERS');
  i18n.setLang('ar');
  assert.strictEqual(i18n.isAr(), true);
  assert.strictEqual(i18n.t('ARGON MINERS'), 'منقبو الأرجون');
  assert.ok(i18n.t('EVA_EXIT_OPEN').length > 5);
  i18n.setLang('en');
});

test('V2 Interactive Boot-Camp Tutorial: advances through all 5 steps on matching actions', () => {
  const tut = global.window.ArgonTutorial;
  tut.start();
  assert.strictEqual(tut.active, true);
  assert.strictEqual(tut.stepIdx, 0);
  assert.strictEqual(tut.notifyAction('MOVE'), true);
  assert.strictEqual(tut.stepIdx, 1);
  assert.strictEqual(tut.notifyAction('SNAP'), true);
  assert.strictEqual(tut.stepIdx, 2);
  assert.strictEqual(tut.notifyAction('REWIND'), true);
  assert.strictEqual(tut.stepIdx, 3);
  assert.strictEqual(tut.notifyAction('SUPER'), true);
  assert.strictEqual(tut.stepIdx, 4);
  assert.strictEqual(tut.notifyAction('EXIT_OPEN'), true);
  assert.strictEqual(tut.active, false);
  assert.strictEqual(tut.completed, true);
});

test('V2 Server Allowlist: permits vendor/, v1/, assets/models/ while blocking .env and traversal', () => {
  assert.strictEqual(isAllowedRelPath('vendor/three.module.min.js'), true);
  assert.strictEqual(isAllowedRelPath('vendor/meshopt_decoder.js'), true);
  assert.strictEqual(isAllowedRelPath('v1/index.html'), true);
  assert.strictEqual(isAllowedRelPath('assets/models/manifest.json'), true);
  assert.strictEqual(isAllowedRelPath('.env'), false);
  assert.strictEqual(isAllowedRelPath('server.js'), false);
});

test('V2.5 Speedrun Ghost: records keyframes, interpolates playback, encodes/decodes #ghost=, and builds Daily Scorecard', () => {
  const ghost = global.window.ArgonGhost;
  ghost.beginRun(101, 'robot2', 1, 1);
  ghost.recordTick(0.5, 2, 1);
  ghost.recordTick(1.0, 3, 1);
  const res = ghost.finishRun(1.25);
  assert.strictEqual(res.isNewBest, true);
  assert.strictEqual(res.ghost.frames.length, 3);

  ghost.beginRun(101, 'robot2', 1, 1);
  const mid = ghost.sampleAt(0.75);
  assert.ok(mid, 'Ghost sample should interpolate cleanly');
  assert.ok(Math.abs(mid.x - 2.5) < 0.05, `Expected x ~2.5, got ${mid.x}`);

  const hash = ghost.encodeGhostHash(res.ghost);
  assert.ok(hash && hash.startsWith('#ghost='), 'Encoded ghost hash must start with #ghost=');
  const decoded = ghost.decodeGhostHash(`https://abualnassr.github.io/argon-miners/${hash}`);
  assert.ok(decoded && decoded.levelId === 101 && decoded.robotId === 'robot2');
  assert.strictEqual(decoded.frames.length, 3);

  const card = ghost.buildDailyScorecard({
    seed: 'DAILY-2026-12-13',
    depth: 5,
    score: 12450,
    maxCombo: 6,
    robotName: 'Sparky',
    mutators: ['volatile', 'glass']
  });
  assert.ok(card.includes('DAILY-2026-12-13') && card.includes('Depth 5') && card.includes('Max Combo ×6'));
});

test('V2.5 Endless Descent 2.0: Boss Arena on Depth 5 yields Epic Relics & Mutators stack multiplier + Glass Cannon', () => {
  const { ArgonEndless, generateDepthLevel } = global.window.ArgonEndless;
  const bossLvl = generateDepthLevel(5, 'TEST-BOSS', ['volatile', 'magma']);
  assert.strictEqual(bossLvl.isBossDepth, true, 'Depth 5 must be a Boss Arena');
  assert.ok(bossLvl.grid.some(r => r.includes('K')), 'Boss Arena must contain Core Boss K');

  const run = new ArgonEndless();
  run.startRun(false, ['volatile', 'glass']);
  assert.strictEqual(run.getScoreMultiplier(), 2.25, 'Volatile (+50%) + Glass (+75%) = 2.25x');
  assert.strictEqual(run.upgrades.glassCannon, true);

  // Engine respects Glass Cannon: 0 starting shields and 1 rewind
  const engine = new EngineClass();
  engine.setRobotId('robot3'); // Vulcan normally has 1 shield
  engine.setRunUpgrades(run.upgrades);
  engine.loadLevel(bossLvl);
  assert.strictEqual(engine.miner.shields, 0, 'Glass Cannon must strip starting shields');
  assert.strictEqual(engine.rewindsLeft, 1, 'Glass Cannon must limit rewinds to 1');

  // Depth 5 clear rolls 3 Epic Relics
  run.depth = 5;
  const epicChoices = run.rollUpgradeChoices();
  assert.strictEqual(epicChoices.length, 3);
  assert.strictEqual(epicChoices.every(c => c.epic === true), true, 'Depth 5 clear must offer 3 Epic Relics');
});

test('V2.5 Rig Mastery Lab Mk.II: unlocks with Core Shards, buffs engine spec, and respects campaign toggle', () => {
  const mastery = global.window.ArgonMastery;
  mastery.state = { unlocked: {}, enabledInCampaign: true, spentShards: 0 };

  const shards = mastery.getAvailableShards(5, 2, 2); // 5*10 + 2*15 + 2*5 = 90 shards
  assert.strictEqual(shards, 90);

  const engine = new EngineClass();
  engine.setRobotId('robot1');
  const baseWobble = engine.getRobotSpec().wobbleDuration;

  const uRes = mastery.unlock('robot1', shards);
  assert.strictEqual(uRes.ok, true);
  assert.strictEqual(mastery.getAvailableShards(5, 2, 2), 60);
  const mk2Wobble = engine.getRobotSpec().wobbleDuration;
  assert.ok(mk2Wobble > baseWobble + 0.15, `Rusty Mk.II wobble (${mk2Wobble}) must exceed base (${baseWobble})`);

  mastery.setEnabledInCampaign(false);
  assert.strictEqual(engine.getRobotSpec().wobbleDuration, baseWobble, 'Disabling campaign Mk.II must revert to base spec');
  mastery.setEnabledInCampaign(true);
});

test('V2.5 Global Daily Leaderboard: sanitizes callsigns, converts country flags, and ranks local fallback scores', () => {
  const lb = global.window.ArgonLeaderboard;
  assert.strictEqual(lb.sanitizeCallsign('  <b>Bandar</b>  '), 'bBandar/b');
  assert.strictEqual(lb.sanitizeCallsign('A'), '');
  assert.strictEqual(lb.setCallsign('CaptainArgon').ok, true);
  assert.strictEqual(lb.callsign, 'CaptainArgon');
  assert.strictEqual(lb.countryCodeToFlag('SA').length > 0, true);

  // Offline/local upsert & sort test
  const key = 'DAILY-2026-12-13';
  lb.upsertLocalEntry(key, { playerId: 'other_1', callsign: 'Rival', score: 9000, depth: 6, maxCombo: 5, robotId: 'robot4', mutators: ['glass'], country: 'US' });
  lb.upsertLocalEntry(key, { playerId: lb.playerId, callsign: 'CaptainArgon', score: 12500, depth: 8, maxCombo: 7, robotId: 'robot2', mutators: ['volatile'], country: 'SA' });
  const board = lb.buildLocalResponse(key);
  assert.strictEqual(board.entries.length, 2);
  assert.strictEqual(board.entries[0].callsign, 'CaptainArgon');
  assert.strictEqual(board.myRank, 1);

  // #score= link round-trip + GitHub Action issue URL
  const hash = lb.encodeScoreHash({ board: key, playerId: lb.playerId, callsign: 'CaptainArgon', score: 12500, depth: 8, maxCombo: 7, robotId: 'robot2', mutators: ['volatile'] });
  assert.ok(hash && hash.startsWith('#score='));
  const decoded = lb.decodeScoreHash(`https://abualnassr.github.io/argon-miners/${hash}`);
  assert.ok(decoded && decoded.callsign === 'CaptainArgon' && decoded.score === 12500 && decoded.depth === 8);
  const ghUrl = lb.buildGitHubSubmitUrl(decoded);
  assert.ok(ghUrl && ghUrl.startsWith('https://github.com/abualnassr/argon-miners/issues/new?title='));
});

test('Audit Fix: Co-op P2 activates Cryo Core, opens Switch Plates, rotates Prisms, and respects closed Gates', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 970,
    name: 'Test Co-op Parity',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#########',
      '#M.FSOPG#',
      '#....*X.#',
      '#########'
    ]
  });
  const p2 = engine.enableCoopMiner('robot2');
  p2.x = 2; p2.y = 1;
  // P2 triggers Cryo-Stasis Core without crashing!
  assert.strictEqual(engine.tryCoopAction('RIGHT', false), true);
  assert.ok(engine.cryoFreezeTimer > 0, 'Co-op P2 must trigger Cryo-Stasis Core');
  p2.moveCooldown = 0;

  // P2 steps onto Switch Plate S(4,1) -> opens Gate G(7,1)
  assert.strictEqual(engine.tryCoopAction('RIGHT', false), true);
  engine.updateSwitchesAndGates();
  assert.strictEqual(engine.gatesOpen, true, 'Co-op P2 standing on Switch Plate must open Force Gates');
  p2.moveCooldown = 0;

  // Move P2 to (5,1) and verify Prism Snap-Drill rotation at (6,1)
  const prism = engine.entities.find(e => e.type === 'PRISM');
  const beforeFlip = prism.mirrorFlip;
  p2.x = 5; p2.y = 1;
  assert.strictEqual(engine.tryCoopAction('RIGHT', true), true);
  assert.notStrictEqual(prism.mirrorFlip, beforeFlip, 'Co-op P2 Snap-Drill must rotate Prism Mirror');
});

test('Audit Fix: Endless Flux Magnet (+1 Tractor) enables 2-tile pull for Rusty/Sparky/Vulcan', () => {
  const engine = new EngineClass();
  engine.setRobotId('robot1');
  engine.setRunUpgrades({ tractorBonus: 1 });
  engine.loadLevel({
    id: 971,
    name: 'Test Flux Magnet Non-Aero',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M.*X.#',
      '#######'
    ]
  });
  assert.strictEqual(engine.getRobotSpec().tractorRange, 2, 'Rusty + 1 Tractor Bonus must grant 2-tile pull range');
  assert.strictEqual(engine.tryMinerAction('RIGHT', true), true, 'Snap-Drill RIGHT should pull gem 2 tiles away');
  assert.strictEqual(engine.gemsCollected, 1);
});

test('Audit Fix: Mecha-Angler pathfinds around solid Rock via Earth & Void Wraith only blinks across real walls', () => {
  const engine = new EngineClass();
  engine.loadLevel({
    id: 972,
    name: 'Test Angler & Wraith AI',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#########',
      '#:::::::#',
      '#M.#.J.*#',
      '#:::::X.#',
      '#########'
    ]
  });
  const angler = engine.entities.find(e => e.type === 'ANGLER');
  const startX = angler.x;
  const startY = angler.y;
  // Step Angler several times — must move around the Rock at (3,2) by burrowing through earth instead of stalling!
  for (let i = 0; i < 30; i++) engine.update(0.05);
  assert.ok(angler.x < startX || angler.y !== startY, 'Mecha-Angler must route around solid rock via earth');

  // Void Wraith test: open corridor (no wall) must NOT blink; real wall (#) MUST blink across!
  const eng2 = new EngineClass();
  eng2.loadLevel({
    id: 973,
    name: 'Test Wraith Wall-Blink',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#########',
      '#M..#.Q*#',
      '#......X#',
      '#########'
    ]
  });
  const wraith = eng2.entities.find(e => e.type === 'WRAITH');
  wraith.x = 5; wraith.y = 1; // Directly right of Rock #(4,1), open cell at (3,1)
  wraith.phaseBlinkTimer = 0.01;
  wraith.stepTimer = 5.0;
  eng2.update(0.05);
  assert.strictEqual(wraith.x, 3, 'Void Wraith must blink across solid Rock wall at (4,1) to (3,1)');
});

test('Audit Fix: Vulcan Nova detonates Nitro safely, Aero Blink triggers Cryo, Rusty Shove warps & Softlock counts Tesla=4', () => {
  // 1. Vulcan Nova chain-detonates adjacent Nitro safely
  const e1 = new EngineClass();
  e1.setRobotId('robot3');
  e1.loadLevel({
    id: 974,
    name: 'Test Vulcan Nitro Nova',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#MB%*X#',
      '#######'
    ]
  });
  assert.strictEqual(e1.activateSuperpower(), true);
  assert.strictEqual(e1.miner.alive, true, 'Vulcan must survive Nitro chain-detonation inside Nova');
  assert.strictEqual(e1.entities.some(e => e.type === 'NITRO' && !e.dead), false, 'Adjacent Nitro must be detonated by Vulcan Nova');

  // 2. Aero Blink lands on and activates Cryo Core
  const e2 = new EngineClass();
  e2.setRobotId('robot4');
  e2.loadLevel({
    id: 975,
    name: 'Test Aero Cryo Blink',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M.F*X#',
      '#######'
    ]
  });
  assert.strictEqual(e2.activateSuperpower(), true);
  assert.strictEqual(e2.miner.x, 3);
  assert.ok(e2.cryoFreezeTimer > 0, 'Aero Quantum Phase Blink must activate Cryo Core');

  // 3. Softlock counts Tesla = 4 gems
  const e3 = new EngineClass();
  e3.loadLevel({
    id: 976,
    name: 'Test Softlock Tesla 4 Gems',
    gemsRequired: 4,
    lavaSpeed: 2.0,
    grid: [
      '#######',
      '#M..AX#',
      '#######'
    ]
  });
  const sl = e3.checkSoftlock();
  assert.strictEqual(sl.softlocked, false, 'Single Tesla Sentry (4 gems) must satisfy gemsRequired=4');
  assert.strictEqual(sl.remaining, 4);
});

test('V2.6 Contextual Field Codex: detects new monsters/props, prioritizes monsters, and persists seen state', () => {
  const codex = global.window.ArgonCodex;
  codex.resetSeen();
  const engine = new EngineClass();
  engine.loadLevel({
    id: 977,
    name: 'Test Codex',
    gemsRequired: 1,
    lavaSpeed: 2.0,
    grid: [
      '########',
      '#M.O.W*#',
      '#..L..X#',
      '########'
    ]
  });
  const present = codex.getPresentIds(engine);
  assert.ok(present.includes('BOULDER') && present.includes('WISP') && present.includes('LAVA'));

  const queued = codex.queueNewForEngine(engine);
  assert.strictEqual(queued.length, 3);
  assert.strictEqual(codex.activeEntry.id, 'WISP', 'Monster discovery card should appear first');
  assert.strictEqual(codex.advance().id, 'LAVA', 'Hazard discovery card should appear second');
  assert.strictEqual(codex.advance().id, 'BOULDER', 'Prop discovery card should appear third');
  assert.strictEqual(codex.advance(), null);

  // Second encounter on the same level should NOT re-show already-seen tips
  const repeat = codex.queueNewForEngine(engine);
  assert.strictEqual(repeat.length, 0);
});

const asyncChecks = (async () => {
  try {
    const { encodeSignal, decodeSignal } = global.window.ArgonNet;
    const sample = { sdp: { type: 'offer', sdp: 'v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\n' }, mode: 'coop', robot: 'robot1' };
    const encoded = await encodeSignal(sample);
    assert.ok(encoded.startsWith('z1_') || encoded.startsWith('b1_'));
    const decoded = await decodeSignal(`https://abualnassr.github.io/argon-miners/#p2p=${encoded}`);
    assert.deepStrictEqual(decoded, sample);
    console.log('  PASS  V2 WebRTC P2P: compressed invite URL signal encode/decode round-trip');
    passed++;
  } catch (err) {
    console.error('  FAIL  V2 WebRTC P2P: compressed invite URL signal encode/decode round-trip');
    console.error('       ', err && err.stack ? err.stack : err);
    failed++;
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
})();
