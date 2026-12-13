// js/engine.js — Real-Time Grid Physics & Hazard Simulation Engine
(function () {
  const TILE = {
    EMPTY: '.',
    EARTH: ':',
    ROCK: '#',
    CRACKED: '%',
    EXIT: 'X',
    LAVA: 'L',
    LASER_R: '>',
    LASER_L: '<',
    LASER_D: 'v',
    LASER_U: '^',
    CHARGE_PICKUP: 'C',
    CRYO: 'F'
  };

  const FLOOR = {
    NONE: 0,
    SWITCH: 'S',
    GATE: 'G',
    WARP: 'T',
    BOUNCE: 'U',
    GEYSER: 'V',
    PHASE: 'Z'
  };

  const ENT_TYPE = {
    BOULDER: 'BOULDER',
    GEM: 'GEM',
    NITRO: 'NITRO',
    PRISM: 'PRISM',
    WISP: 'WISP',
    HUNTER: 'HUNTER',
    CREEPER: 'CREEPER',
    TESLA: 'TESLA',
    ANGLER: 'ANGLER',
    WRAITH: 'WRAITH',
    BOSS: 'BOSS'
  };

  const DIRS = {
    UP: { dx: 0, dy: -1, idx: 0, angle: -Math.PI / 2 },
    RIGHT: { dx: 1, dy: 0, idx: 1, angle: 0 },
    DOWN: { dx: 0, dy: 1, idx: 2, angle: Math.PI / 2 },
    LEFT: { dx: -1, dy: 0, idx: 3, angle: Math.PI }
  };

  const DIR_ARRAY = [DIRS.UP, DIRS.RIGHT, DIRS.DOWN, DIRS.LEFT];

  // Timings (in seconds)
  const WOBBLE_DURATION = 0.26;
  const ROLL_WOBBLE_DURATION = 0.20;
  const FALL_STEP_TIME = 0.11;
  const WISP_STEP_TIME = 0.22;
  const HUNTER_STEP_TIME = 0.265;
  const CREEPER_STEP_TIME = 0.30;
  const TESLA_STEP_TIME = 0.32;
  const ANGLER_STEP_TIME = 0.34;
  const WRAITH_STEP_TIME = 0.26;
  const BOSS_STEP_TIME = 0.36;
  const MAX_PARTICLES = 320;

  const ROBOT_SPECS = {
    robot1: {
      id: 'robot1',
      name: 'Rusty',
      title: 'Brass-Hat Clamper',
      perkShort: 'Fast Push + Long Wobble',
      perkDesc: 'Power Clamps push boulders at full walking speed. Hard-Hat Brace delays overhead boulder drops (0.45s vs 0.26s). Super [F]: Hydraulic Mega-Shove!',
      superName: 'Hydraulic Mega-Shove',
      color: '#ffab00',
      stepTime: 0.115,
      digTime: 0.115,
      pushTime: 0.115,
      wobbleDuration: 0.45,
      canDrillCracked: false,
      startingBombs: 0,
      startingShields: 0,
      tractorRange: 0
    },
    robot2: {
      id: 'robot2',
      name: 'Sparky',
      title: 'Drill-Mole Bot',
      perkShort: 'Fast Dig + Drill Cracked Walls',
      perkDesc: 'High-Torque Spiral Drill excavates earth 25% faster and drills Cracked Walls (%). Super [F]: 3-Tile Turbo Tunnel Bore!',
      superName: 'Turbo Tunnel Bore',
      color: '#00e676',
      stepTime: 0.115,
      digTime: 0.086,
      pushTime: 0.155,
      wobbleDuration: 0.26,
      canDrillCracked: true,
      startingBombs: 0,
      startingShields: 0,
      tractorRange: 0
    },
    robot3: {
      id: 'robot3',
      name: 'Vulcan',
      title: 'Magma Forge Bot',
      perkShort: '1 Thermal Shield + 1 Charge',
      perkDesc: 'Starts every stratum with 1 Thermal Shield and +1 Seismic Charge. Super [F]: Safe 3×3 Magma Forge Nova + Shield!',
      superName: 'Magma Forge Nova',
      color: '#ff5252',
      stepTime: 0.115,
      digTime: 0.115,
      pushTime: 0.145,
      wobbleDuration: 0.26,
      canDrillCracked: false,
      startingBombs: 1,
      startingShields: 1,
      tractorRange: 0
    },
    robot4: {
      id: 'robot4',
      name: 'Aero',
      title: 'Argon Cyber-Bot',
      perkShort: '+20% Speed + Gem Tractor',
      perkDesc: 'Ion Thrusters move 20% faster and Shift+Dir pulls Gems from 2 tiles away. Super [F]: Quantum Phase Blink + 5×5 Magnet!',
      superName: 'Quantum Phase Blink',
      color: '#00e5ff',
      stepTime: 0.092,
      digTime: 0.105,
      pushTime: 0.155,
      wobbleDuration: 0.26,
      canDrillCracked: false,
      startingBombs: 0,
      startingShields: 0,
      tractorRange: 2
    }
  };

  class ArgonEngine {
    constructor() {
      this.selectedRobot = 'robot1';
      this.onMinerAction = null;
      this.runUpgrades = null; // Roguelite carry-over modifiers for Endless Descent
      this.resetState();
    }

    getRobotSpec() {
      const base = ROBOT_SPECS[this.selectedRobot] || ROBOT_SPECS.robot1;
      const up = this.runUpgrades || {};
      const mk2 = (typeof window !== 'undefined' && window.ArgonMastery && window.ArgonMastery.getModsForRobot)
        ? (window.ArgonMastery.getModsForRobot(this.selectedRobot) || {})
        : {};
      if (!this.runUpgrades && !Object.keys(mk2).length) return base;
      const digMult = (up.drillSpeedMult || 1.0) * (mk2.drillSpeedMult || 1.0);
      const moveMult = (up.moveSpeedMult || 1.0) * (mk2.moveSpeedMult || 1.0);
      const glass = Boolean(up.glassCannon);
      const tractorBonus = (up.tractorBonus || 0) + (mk2.tractorBonus || 0);
      // Base 1-tile Snap-Drill is standard; +1 Tractor Range gives 2-tile pull for non-Aero rigs and 3-tile pull for Aero!
      const effectiveTractor = (base.tractorRange || 0) > 0
        ? base.tractorRange + tractorBonus
        : (tractorBonus > 0 ? 1 + tractorBonus : 0);
      return {
        ...base,
        stepTime: Math.max(0.060, base.stepTime / moveMult),
        digTime: Math.max(0.052, base.digTime / digMult),
        pushTime: Math.max(0.072, base.pushTime / moveMult),
        wobbleDuration: base.wobbleDuration + (up.extraWobble || 0) + (mk2.extraWobble || 0),
        startingBombs: (base.startingBombs || 0) + (up.bonusBombs || 0) + (mk2.bonusBombs || 0),
        startingShields: glass ? 0 : (base.startingShields || 0) + (up.bonusShields || 0) + (mk2.bonusShields || 0),
        tractorRange: effectiveTractor
      };
    }

    setRunUpgrades(upgrades) {
      this.runUpgrades = upgrades ? { ...upgrades } : null;
    }

    setRobotId(id) {
      if (!ROBOT_SPECS[id]) return this.getRobotSpec();
      const prevId = this.selectedRobot;
      this.selectedRobot = id;
      const nextSpec = this.getRobotSpec();

      if (this.miner) {
        this.miner.robotId = id;
        // Only swap starting loadout before the player has acted in this stratum
        // (prevents mid-level infinite shield / seismic charge exploits)
        if (id !== prevId && this.miner.alive && !this.hasPlayerActed) {
          this.miner.bombs = nextSpec.startingBombs;
          this.miner.shields = nextSpec.startingShields;
        }
      }
      return nextSpec;
    }

    resetState() {
      this.cols = 16;
      this.rows = 11;
      this.terrain = [];
      this.floor = [];
      this.terrainVersion = 0;
      this.entities = [];
      this.nextEntityId = 1;
      this.placedBombs = [];
      this.laserBeams = []; // Array of { x, y, dir }
      this.particles = [];
      this.floatingTexts = [];
      this.shockwaves = [];

      const spec = this.getRobotSpec();
      this.miner = {
        x: 1,
        y: 1,
        rx: 1,
        ry: 1,
        robotId: this.selectedRobot,
        dir: DIRS.RIGHT,
        facingAngle: 0,
        alive: true,
        won: false,
        moveCooldown: 0,
        isDrilling: 0,
        drillTargetX: 0,
        drillTargetY: 0,
        holdingWeight: false,
        bombs: spec ? spec.startingBombs : 0,
        shields: spec ? spec.startingShields : 0,
        superCharges: 1 + (this.runUpgrades && this.runUpgrades.bonusSuper ? this.runUpgrades.bonusSuper : 0),
        invulnTimer: 0,
        squashX: 1,
        squashY: 1
      };

      this.hasPlayerActed = false;
      this.gemsCollected = 0;
      this.gemsRequired = 5;
      this.exitOpen = false;
      this.gatesOpen = false;
      this.hasSwitches = false;
      this.warpPads = [];
      this.cryoFreezeTimer = 0;
      this.phaseTimer = 0;
      this.phaseSolid = true;
      this.campaignBiome = 1;
      this.elapsedTime = 0;
      this.lavaTimer = 0;
      this.lavaSpeed = 2.0;
      this.screenShake = 0;
      this.screenFlash = 0;
      this.recoilX = 0;
      this.recoilY = 0;
      this.hitStopTimer = 0;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.maxCombo = 0;
      this.score = 0;
      this.treadMarks = []; // Recent rover excavation trail { x, y, life, maxLife }
      this.nearMissTimer = 0;
      this.deathReason = '';
      this.levelMeta = null;
      this.rewindHistory = [];
      this.rewindSnapshotTimer = 0;
      this.rewindsLeft = (this.runUpgrades && this.runUpgrades.glassCannon)
        ? 1
        : 3 + (this.runUpgrades && this.runUpgrades.bonusRewinds ? this.runUpgrades.bonusRewinds : 0);
      this.rewindsUsed = 0;
      this.softlockState = { softlocked: false, reason: null, remaining: 0 };
      this._softlockTimer = 0;
      this.coopMiner = null;
      this.netPings = [];
    }

    triggerHitStop(sec = 0.038, recoilDx = 0, recoilDy = 0) {
      this.hitStopTimer = Math.max(this.hitStopTimer || 0, Math.min(0.085, sec));
      this.recoilX += recoilDx;
      this.recoilY += recoilDy;
    }

    pushTreadMark(x, y) {
      if (!this.treadMarks) this.treadMarks = [];
      this.treadMarks.push({ x, y, life: 7.5, maxLife: 7.5 });
      if (this.treadMarks.length > 48) this.treadMarks.shift();
    }

    setTerrainTile(x, y, tile) {
      if (!this.inBounds(x, y)) return;
      if (this.terrain[y][x] !== tile) {
        this.terrain[y][x] = tile;
        this.terrainVersion++;
      }
    }

    syncAudioExitMode() {
      if (window.ArgonAudio) {
        if (typeof window.ArgonAudio.setExitOpenMode === 'function') {
          window.ArgonAudio.setExitOpenMode(this.exitOpen);
        } else {
          window.ArgonAudio.exitOpenMode = this.exitOpen;
        }
      }
    }

    playAbilityChime() {
      if (window.ArgonAudio) {
        if (typeof window.ArgonAudio.playPowerupChime === 'function') {
          window.ArgonAudio.playPowerupChime();
        } else {
          window.ArgonAudio.playSwitchToggle();
        }
      }
    }

    loadLevel(levelObj) {
      this.resetState();
      this.levelMeta = levelObj;
      const gridLines = levelObj.grid || [];
      this.rows = gridLines.length;
      this.cols = gridLines[0] ? gridLines[0].length : 16;
      const parsedReq = Number(levelObj.gemsRequired);
      this.gemsRequired =
        levelObj.gemsRequired !== undefined && levelObj.gemsRequired !== null && Number.isFinite(parsedReq)
          ? Math.max(0, Math.floor(parsedReq))
          : 5;
      const parsedLava = Number(levelObj.lavaSpeed);
      this.lavaSpeed = Number.isFinite(parsedLava) && parsedLava > 0 ? parsedLava : 2.0;
      this.campaignBiome = Number(levelObj.campaignId) || 1;

      for (let y = 0; y < this.rows; y++) {
        this.terrain[y] = [];
        this.floor[y] = [];
        const rowStr = gridLines[y] || '';
        for (let x = 0; x < this.cols; x++) {
          const ch = rowStr[x] || '#';
          this.terrain[y][x] = TILE.EMPTY;
          this.floor[y][x] = FLOOR.NONE;

          switch (ch) {
            case '#':
              this.terrain[y][x] = TILE.ROCK;
              break;
            case ':':
              this.terrain[y][x] = TILE.EARTH;
              break;
            case '%':
              this.terrain[y][x] = TILE.CRACKED;
              break;
            case 'X':
              this.terrain[y][x] = TILE.EXIT;
              break;
            case 'L':
              this.terrain[y][x] = TILE.LAVA;
              break;
            case '>':
            case '<':
            case 'v':
            case '^':
              this.terrain[y][x] = ch;
              break;
            case 'C':
              this.terrain[y][x] = TILE.CHARGE_PICKUP;
              break;
            case 'F':
              this.terrain[y][x] = TILE.CRYO;
              break;
            case 'S':
              this.floor[y][x] = FLOOR.SWITCH;
              this.hasSwitches = true;
              break;
            case 'G':
              this.floor[y][x] = FLOOR.GATE;
              break;
            case 'T':
              this.floor[y][x] = FLOOR.WARP;
              this.warpPads.push({ x, y });
              break;
            case 'U':
              this.floor[y][x] = FLOOR.BOUNCE;
              break;
            case 'V':
              this.floor[y][x] = FLOOR.GEYSER;
              break;
            case 'Z':
              this.floor[y][x] = FLOOR.PHASE;
              break;
            case 'M':
              this.miner.x = x;
              this.miner.y = y;
              this.miner.rx = x;
              this.miner.ry = y;
              break;
            case 'O':
              this.spawnEntity(ENT_TYPE.BOULDER, x, y);
              break;
            case '*':
              this.spawnEntity(ENT_TYPE.GEM, x, y);
              break;
            case 'B':
              this.spawnEntity(ENT_TYPE.NITRO, x, y);
              break;
            case 'P':
              this.spawnEntity(ENT_TYPE.PRISM, x, y);
              break;
            case 'W':
              this.spawnEntity(ENT_TYPE.WISP, x, y);
              break;
            case 'H':
              this.spawnEntity(ENT_TYPE.HUNTER, x, y);
              break;
            case 'E':
              this.spawnEntity(ENT_TYPE.CREEPER, x, y);
              break;
            case 'A':
              this.spawnEntity(ENT_TYPE.TESLA, x, y);
              break;
            case 'J':
              this.spawnEntity(ENT_TYPE.ANGLER, x, y);
              break;
            case 'Q':
              this.spawnEntity(ENT_TYPE.WRAITH, x, y);
              break;
            case 'K':
              this.spawnEntity(ENT_TYPE.BOSS, x, y);
              break;
            default:
              this.terrain[y][x] = TILE.EMPTY;
              break;
          }
        }
      }

      this.terrainVersion++;
      if (this.gemsRequired === 0) {
        this.exitOpen = true;
      }
      this.syncAudioExitMode();
      this.updateSwitchesAndGates();
      this.updateLasers(0, true);
      this.saveRewindSnapshot();
    }

    spawnEntity(type, x, y) {
      const bossMaxHp = this.campaignBiome >= 7 ? 5 : 3;
      const ent = {
        id: this.nextEntityId++,
        type,
        x,
        y,
        rx: x,
        ry: y,
        state: 'RESTING', // 'RESTING' | 'WOBBLING' | 'FALLING'
        wobbleTimer: 0,
        fallTimer: 0,
        fallDistance: 0,
        rollDir: 0,
        rotation: 0,
        targetRotation: 0,
        mirrorFlip: false, // For 45-deg Prism Mirror ('/' vs '\')
        userRotated: false,
        stepCount: 0, // For Spore Creeper regrowing earth
        phaseBlinkTimer: 2.4, // For Void Wraith teleportation
        dirIdx: type === ENT_TYPE.WISP || type === ENT_TYPE.CREEPER ? 0 : 2,
        stepTimer: Math.random() * 0.08,
        laserHitTimer: 0,
        frozenTimer: 0,
        hp: type === ENT_TYPE.BOSS ? bossMaxHp : 1,
        maxHp: type === ENT_TYPE.BOSS ? bossMaxHp : 1,
        alerted: false,
        dead: false
      };
      this.entities.push(ent);
      return ent;
    }

    findPartnerWarpPad(wx, wy) {
      if (this.warpPads.length < 2) return null;
      const idx = this.warpPads.findIndex(p => p.x === wx && p.y === wy);
      if (idx === -1) return null;
      const partnerIdx = idx % 2 === 0 ? (idx + 1) % this.warpPads.length : idx - 1;
      return this.warpPads[partnerIdx] || null;
    }

    isFloorBarrierClosed(x, y) {
      if (!this.inBounds(x, y)) return true;
      const fl = this.floor[y][x];
      if (fl === FLOOR.GATE && !this.gatesOpen) return true;
      if (fl === FLOOR.PHASE && this.phaseSolid && !this.gatesOpen) return true;
      return false;
    }

    isInGeyserStream(x, y) {
      for (let dy = 0; dy <= 4; dy++) {
        const gy = y + dy;
        if (!this.inBounds(x, gy)) break;
        if (dy > 0) {
          const t = this.terrain[gy][x];
          if (t !== TILE.EMPTY && t !== TILE.LAVA && this.floor[gy][x] !== FLOOR.GEYSER) {
            break;
          }
          if (this.isFloorBarrierClosed(x, gy)) break;
        }
        if (this.floor[gy][x] === FLOOR.GEYSER) {
          return true;
        }
      }
      return false;
    }

    isHeavyObjectType(type) {
      return (
        type === ENT_TYPE.BOULDER ||
        type === ENT_TYPE.GEM ||
        type === ENT_TYPE.NITRO ||
        type === ENT_TYPE.PRISM
      );
    }

    isEnemyType(type) {
      return (
        type === ENT_TYPE.WISP ||
        type === ENT_TYPE.HUNTER ||
        type === ENT_TYPE.CREEPER ||
        type === ENT_TYPE.TESLA ||
        type === ENT_TYPE.ANGLER ||
        type === ENT_TYPE.WRAITH ||
        type === ENT_TYPE.BOSS
      );
    }

    triggerCryoCore(fx, fy) {
      if (this.inBounds(fx, fy) && this.terrain[fy][fx] === TILE.CRYO) {
        this.setTerrainTile(fx, fy, TILE.EMPTY);
      }
      this.cryoFreezeTimer = 7.0;
      this.screenShake = Math.max(this.screenShake, 0.38);
      this.screenFlash = 0.45;
      this.shockwaves.push({ x: fx + 0.5, y: fy + 0.5, r: 0.2, maxR: 4.6, alpha: 1, color: '#00e5ff' });
      this.spawnSparkleParticles(fx, fy, '#80d8ff', 28);
      this.addFloatingText(fx, fy, '❄️ CRYO-STASIS! MAGMA PETRIFIED!', '#80d8ff');
      this.playAbilityChime();

      // Petrify nearby Lava within a 3-tile radius (7x7) into diggable Earth!
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const tx = fx + dx;
          const ty = fy + dy;
          if (!this.inBounds(tx, ty)) continue;
          if (this.terrain[ty][tx] === TILE.LAVA) {
            this.setTerrainTile(tx, ty, TILE.EARTH);
            this.spawnSparkleParticles(tx, ty, '#00e5ff', 6);
          }
        }
      }

      // Freeze all enemies for 4.5s
      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (!e.dead && this.isEnemyType(e.type)) {
          e.frozenTimer = 4.5;
        }
      }
    }

    inBounds(x, y) {
      return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
    }

    getEntityAt(x, y) {
      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (!e.dead && e.x === x && e.y === y) return e;
      }
      return null;
    }

    getEntitiesAt(x, y) {
      const list = [];
      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (!e.dead && e.x === x && e.y === y) list.push(e);
      }
      return list;
    }

    clearLavaAt(x, y) {
      if (this.inBounds(x, y) && this.terrain[y][x] === TILE.LAVA) {
        this.setTerrainTile(x, y, TILE.EMPTY);
        this.spawnLavaSplash(x, y);
      }
    }

    isLaserEmitter(t) {
      return t === TILE.LASER_R || t === TILE.LASER_L || t === TILE.LASER_D || t === TILE.LASER_U;
    }

    displaceMinerFromClosedBarrier() {
      if (!this.miner.alive || this.miner.won) return;
      const mx = this.miner.x;
      const my = this.miner.y;
      if (!this.isFloorBarrierClosed(mx, my)) return;

      // Try pushing the miner gently to an adjacent safe empty/exit tile
      for (let i = 0; i < DIR_ARRAY.length; i++) {
        const d = DIR_ARRAY[i];
        const nx = mx + d.dx;
        const ny = my + d.dy;
        if (!this.inBounds(nx, ny)) continue;
        if (this.isFloorBarrierClosed(nx, ny)) continue;
        const t = this.terrain[ny][nx];
        if (t !== TILE.EMPTY && !(t === TILE.EXIT && this.exitOpen)) continue;
        const ent = this.getEntityAt(nx, ny);
        if (ent && ent.type !== ENT_TYPE.GEM) continue;

        if (ent && ent.type === ENT_TYPE.GEM) {
          this.collectGem(ent);
        }
        this.miner.x = nx;
        this.miner.y = ny;
        this.shockwaves.push({ x: mx + 0.5, y: my + 0.5, r: 0.1, maxR: 1.6, alpha: 1, color: '#00e5ff' });
        this.addFloatingText(nx, ny, '⚡ BARRIER EJECT!', '#80d8ff');
        if (t === TILE.EXIT && this.exitOpen) {
          this.winLevel();
        }
        return;
      }

      // Completely boxed in inside a closing barrier
      if (this.tryUseThermalShield('BARRIER', mx, my)) {
        // Shield blasts an adjacent earth tile open if available so miner isn't trapped
        for (let i = 0; i < DIR_ARRAY.length; i++) {
          const d = DIR_ARRAY[i];
          const nx = mx + d.dx;
          const ny = my + d.dy;
          if (!this.inBounds(nx, ny) || this.isFloorBarrierClosed(nx, ny)) continue;
          if (this.terrain[ny][nx] === TILE.EARTH && !this.getEntityAt(nx, ny)) {
            this.setTerrainTile(nx, ny, TILE.EMPTY);
            this.miner.x = nx;
            this.miner.y = ny;
            return;
          }
        }
        return;
      }
      this.killMiner('Crushed inside a closing energy barrier!');
    }

    handleMinerFloorTriggers(dir) {
      if (!this.miner.alive || this.miner.won) return;
      const mx = this.miner.x;
      const my = this.miner.y;

      // 1. Bounce Mushroom Pad (U)
      if (this.floor[my][mx] === FLOOR.BOUNCE && dir) {
        const bx = mx + dir.dx;
        const by = my + dir.dy;
        if (this.inBounds(bx, by) && !this.isFloorBarrierClosed(bx, by)) {
          const bTerrain = this.terrain[by][bx];
          const bEnt = this.getEntityAt(bx, by);
          if (
            (bTerrain === TILE.EMPTY || (bTerrain === TILE.EXIT && this.exitOpen)) &&
            (!bEnt || bEnt.type === ENT_TYPE.GEM)
          ) {
            if (bEnt && bEnt.type === ENT_TYPE.GEM) {
              this.collectGem(bEnt);
            }
            this.shockwaves.push({ x: mx + 0.5, y: my + 0.5, r: 0.1, maxR: 1.7, alpha: 1, color: '#00e676' });
            this.spawnSparkleParticles(mx, my, '#00e676', 12);
            this.miner.x = bx;
            this.miner.y = by;
            this.addFloatingText(bx, by, '🍄 SPORE BOUNCE!', '#69f0ae');
            if (bTerrain === TILE.EXIT && this.exitOpen) {
              this.winLevel();
              return;
            }
          }
        }
      }

      // 2. Quantum Warp Pad (T) — checked at post-bounce miner coordinates!
      const cx = this.miner.x;
      const cy = this.miner.y;
      if (this.floor[cy][cx] === FLOOR.WARP) {
        const partner = this.findPartnerWarpPad(cx, cy);
        if (partner) {
          const pEnt = this.getEntityAt(partner.x, partner.y);
          const pTerrain = this.terrain[partner.y][partner.x];
          if (
            !this.isFloorBarrierClosed(partner.x, partner.y) &&
            (pTerrain === TILE.EMPTY || (pTerrain === TILE.EXIT && this.exitOpen)) &&
            (!pEnt || pEnt.type === ENT_TYPE.GEM)
          ) {
            if (pEnt && pEnt.type === ENT_TYPE.GEM) {
              this.collectGem(pEnt);
            }
            this.shockwaves.push({ x: cx + 0.5, y: cy + 0.5, r: 0.1, maxR: 1.8, alpha: 1, color: '#d500f9' });
            this.shockwaves.push({ x: partner.x + 0.5, y: partner.y + 0.5, r: 0.1, maxR: 2.0, alpha: 1, color: '#00e5ff' });
            this.miner.x = partner.x;
            this.miner.y = partner.y;
            this.miner.rx = partner.x;
            this.miner.ry = partner.y;
            this.addFloatingText(partner.x, partner.y, '🌀 QUANTUM WARP!', '#ea80fc');
            if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
            if (pTerrain === TILE.EXIT && this.exitOpen) {
              this.winLevel();
            }
          }
        }
      }
    }

    isCellCompletelyFreeForPhysics(x, y) {
      if (!this.inBounds(x, y)) return false;
      if (this.miner.alive && this.miner.x === x && this.miner.y === y) return false;
      if (this.coopMiner && this.coopMiner.alive && this.coopMiner.x === x && this.coopMiner.y === y) return false;
      const t = this.terrain[y][x];
      if (t !== TILE.EMPTY && t !== TILE.LAVA) return false;
      if (this.isFloorBarrierClosed(x, y)) return false;
      if (this.getEntityAt(x, y)) return false;
      return true;
    }

    handlePushedObjectFloorTriggers(ent, moveDx) {
      if (!ent || ent.dead) return;
      const bx = ent.x;
      const by = ent.y;

      // Bounce Mushroom Pad ricochet (up to 2 extra tiles horizontally)
      if (this.floor[by][bx] === FLOOR.BOUNCE && moveDx) {
        let targetBounceX = bx;
        for (let step = 1; step <= 2; step++) {
          const testX = bx + moveDx * step;
          if (this.isCellCompletelyFreeForPhysics(testX, by)) {
            targetBounceX = testX;
            if (this.floor[by][testX] === FLOOR.SWITCH || this.floor[by][testX] === FLOOR.WARP) {
              break;
            }
          } else {
            break;
          }
        }
        if (targetBounceX !== bx) {
          this.clearLavaAt(targetBounceX, by);
          ent.x = targetBounceX;
          this.shockwaves.push({ x: bx + 0.5, y: by + 0.5, r: 0.1, maxR: 1.7, alpha: 1, color: '#00e676' });
          this.spawnSparkleParticles(bx, by, '#00e676', 12);
          this.addFloatingText(targetBounceX, by, '🍄 RICOCHET!', '#69f0ae');
        }
      }

      // Quantum Warp Pad teleport
      if (this.floor[ent.y][ent.x] === FLOOR.WARP) {
        const partner = this.findPartnerWarpPad(ent.x, ent.y);
        if (partner && this.isCellCompletelyFreeForPhysics(partner.x, partner.y)) {
          const oldX = ent.x;
          const oldY = ent.y;
          this.clearLavaAt(partner.x, partner.y);
          ent.x = partner.x;
          ent.y = partner.y;
          ent.rx = partner.x;
          ent.ry = partner.y;
          this.shockwaves.push({ x: oldX + 0.5, y: oldY + 0.5, r: 0.1, maxR: 1.6, alpha: 1, color: '#d500f9' });
          this.shockwaves.push({ x: partner.x + 0.5, y: partner.y + 0.5, r: 0.1, maxR: 1.8, alpha: 1, color: '#00e5ff' });
          this.addFloatingText(partner.x, partner.y, '🌀 WARPED!', '#ea80fc');
        }
      }
    }

    // ==================== PLAYER INPUT & MOVEMENT ====================
    tryMinerAction(dirName, snapOnly = false) {
      if (!this.miner.alive || this.miner.won) return false;
      if (this.miner.moveCooldown > 0) return false;

      const dir = DIRS[dirName];
      if (!dir) return false;

      this.miner.dir = dir;
      this.miner.facingAngle = dir.angle;

      const nx = this.miner.x + dir.dx;
      const ny = this.miner.y + dir.dy;
      if (!this.inBounds(nx, ny)) return false;

      const spec = this.getRobotSpec();
      const targetTerrain = this.terrain[ny][nx];
      const targetEnt = this.getEntityAt(nx, ny);

      // Blocked by closed gate or solid Quantum Phase Block
      if (this.isFloorBarrierClosed(nx, ny)) {
        return false;
      }

      // Sparky Special Perk: Can drill directly through Cracked Bedrock Walls (%)!
      if (targetTerrain === TILE.CRACKED && spec.canDrillCracked) {
        this.hasPlayerActed = true;
        this.setTerrainTile(nx, ny, TILE.EMPTY);
        this.miner.isDrilling = 0.18;
        this.miner.drillTargetX = nx;
        this.miner.drillTargetY = ny;
        this.screenShake = Math.max(this.screenShake, 0.12);
        this.spawnDirtParticles(nx, ny, dir.dx, dir.dy);
        this.spawnSparkleParticles(nx, ny, '#ffab00', 12);
        this.addFloatingText(nx, ny, 'BREACHED!', '#00e676');
        if (window.ArgonAudio) {
          window.ArgonAudio.playDig(this.campaignBiome);
          window.ArgonAudio.playBoulderThud(0.9);
        }
        if (this.onMinerAction) this.onMinerAction('dig');
        if (!snapOnly) {
          this.miner.x = nx;
          this.miner.y = ny;
          this.handleMinerFloorTriggers(dir);
        }
        this.miner.moveCooldown = spec.digTime * 1.15;
        return true;
      }

      // Blocked by unbreakable rock, cracked wall, or emitter
      if (targetTerrain === TILE.ROCK || targetTerrain === TILE.CRACKED || this.isLaserEmitter(targetTerrain)) {
        return false;
      }

      // Blocked by sealed exit
      if (targetTerrain === TILE.EXIT && !this.exitOpen) {
        return false;
      }

      // 1. Digging Earth
      if (targetTerrain === TILE.EARTH) {
        this.hasPlayerActed = true;
        this.setTerrainTile(nx, ny, TILE.EMPTY);
        this.miner.isDrilling = 0.14;
        this.miner.drillTargetX = nx;
        this.miner.drillTargetY = ny;
        this.miner.squashX = dir.dx !== 0 ? 1.2 : 0.86;
        this.miner.squashY = dir.dy !== 0 ? 1.2 : 0.86;
        this.recoilX += dir.dx * 0.018;
        this.recoilY += dir.dy * 0.018;
        this.spawnDirtParticles(nx, ny, dir.dx, dir.dy);
        if (window.ArgonAudio) window.ArgonAudio.playDig(this.campaignBiome);
        if (this.onMinerAction) this.onMinerAction('dig');

        if (!snapOnly) {
          this.pushTreadMark(this.miner.x, this.miner.y);
          this.miner.x = nx;
          this.miner.y = ny;
          this.handleMinerFloorTriggers(dir);
        }
        this.miner.moveCooldown = spec.digTime;
        return true;
      }

      // 2. Collecting Charge Pickup
      if (targetTerrain === TILE.CHARGE_PICKUP) {
        this.hasPlayerActed = true;
        this.setTerrainTile(nx, ny, TILE.EMPTY);
        this.miner.bombs++;
        this.spawnSparkleParticles(nx, ny, '#ffab00', 14);
        this.addFloatingText(nx, ny, '+1 CHARGE', '#ffab00');
        if (window.ArgonAudio) window.ArgonAudio.playGemCollect();
        if (!snapOnly) {
          this.miner.x = nx;
          this.miner.y = ny;
          this.handleMinerFloorTriggers(dir);
        }
        this.miner.moveCooldown = spec.stepTime;
        return true;
      }

      // 2b. Activating a Cryo-Stasis Core (F)
      if (targetTerrain === TILE.CRYO) {
        this.hasPlayerActed = true;
        this.triggerCryoCore(nx, ny);
        if (!snapOnly) {
          this.miner.x = nx;
          this.miner.y = ny;
          this.handleMinerFloorTriggers(dir);
        }
        this.miner.moveCooldown = spec.stepTime;
        return true;
      }

      // 3. Entity Interaction
      if (targetEnt) {
        // Collecting a Gem
        if (targetEnt.type === ENT_TYPE.GEM) {
          this.hasPlayerActed = true;
          this.collectGem(targetEnt);
          if (!snapOnly) {
            this.pushTreadMark(this.miner.x, this.miner.y);
            this.miner.squashX = dir.dx !== 0 ? 1.18 : 0.88;
            this.miner.squashY = dir.dy !== 0 ? 1.18 : 0.88;
            this.miner.x = nx;
            this.miner.y = ny;
            this.handleMinerFloorTriggers(dir);
          }
          this.miner.moveCooldown = spec.stepTime;
          return true;
        }

        // Rotating a 45° Crystal Prism Mirror with Shift+Dir (snapOnly)
        if (targetEnt.type === ENT_TYPE.PRISM && snapOnly) {
          this.hasPlayerActed = true;
          targetEnt.mirrorFlip = !targetEnt.mirrorFlip;
          targetEnt.userRotated = true;
          targetEnt.targetRotation += Math.PI / 2;
          this.spawnSparkleParticles(nx, ny, '#00e5ff', 10);
          this.addFloatingText(nx, ny, '🔷 PRISM ROTATED 90°!', '#80d8ff');
          if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
          this.miner.moveCooldown = spec.stepTime;
          return true;
        }

        // Pushing a Boulder, Nitro Barrel, or Crystal Prism Mirror sideways
        if (
          (targetEnt.type === ENT_TYPE.BOULDER ||
            targetEnt.type === ENT_TYPE.NITRO ||
            targetEnt.type === ENT_TYPE.PRISM) &&
          dir.dy === 0
        ) {
          // Cannot push while it is actively falling
          if (targetEnt.state === 'FALLING') return false;
          const bx = nx + dir.dx;
          const by = ny;
          if (this.inBounds(bx, by)) {
            const behindTerrain = this.terrain[by][bx];
            const behindEnt = this.getEntityAt(bx, by);
            const barrierOpenHere = !this.isFloorBarrierClosed(bx, by);
            if ((behindTerrain === TILE.EMPTY || behindTerrain === TILE.LAVA) && barrierOpenHere && !behindEnt) {
              this.hasPlayerActed = true;
              this.clearLavaAt(bx, by);
              targetEnt.x = bx;
              targetEnt.y = by;
              targetEnt.state = 'RESTING';
              targetEnt.wobbleTimer = 0;
              if (targetEnt.type !== ENT_TYPE.PRISM) {
                targetEnt.targetRotation += dir.dx * (Math.PI / 2);
              }
              this.spawnDustParticles(nx, ny + 0.35, 6);
              if (window.ArgonAudio) window.ArgonAudio.playPush();
              if (this.onMinerAction) this.onMinerAction('push');

              this.handlePushedObjectFloorTriggers(targetEnt, dir.dx);

              if (!snapOnly) {
                this.miner.x = nx;
                this.miner.y = ny;
                this.handleMinerFloorTriggers(dir);
              }
              this.miner.moveCooldown = spec.pushTime;
              return true;
            }
          }
          return false;
        }

        // Walking into any Enemy
        if (this.isEnemyType(targetEnt.type)) {
          if (!snapOnly) {
            this.hasPlayerActed = true;
            this.miner.x = nx;
            this.miner.y = ny;
            this.miner.moveCooldown = spec.stepTime;
            if (!this.tryUseThermalShield('ENEMY', nx, ny)) {
              const msgMap = {
                [ENT_TYPE.WISP]: 'Disintegrated by a Plasma Wisp!',
                [ENT_TYPE.HUNTER]: 'Intercepted by a Stalker Hunter!',
                [ENT_TYPE.CREEPER]: 'Overwhelmed by a Bio-Spore Creeper!',
                [ENT_TYPE.TESLA]: 'Electrocuted by a Shielded Tesla Sentry!',
                [ENT_TYPE.ANGLER]: 'Devoured by an Abyssal Mecha-Angler!',
                [ENT_TYPE.WRAITH]: 'Consumed by an Astral Void Wraith!',
                [ENT_TYPE.BOSS]: 'Pulverized by the Core Emperor!'
              };
              this.killMiner(msgMap[targetEnt.type] || 'Destroyed by a subterranean horror!');
            } else {
              this.handleMinerFloorTriggers(dir);
            }
            return true;
          }
          return false;
        }

        return false;
      }

      // 4. Stepping into Open Space, Lava, or Open Exit
      if (snapOnly) {
        // Aero Special Perk: Magnetic Gem & Charge Tractor Beam (up to 2 tiles away across open space!)
        if (spec.tractorRange >= 2) {
          for (let dist = 2; dist <= spec.tractorRange; dist++) {
            const tx = this.miner.x + dir.dx * dist;
            const ty = this.miner.y + dir.dy * dist;
            if (!this.inBounds(tx, ty)) break;
            const tCell = this.terrain[ty][tx];
            if (this.isFloorBarrierClosed(tx, ty)) break;

            if (tCell === TILE.CHARGE_PICKUP) {
              this.hasPlayerActed = true;
              this.setTerrainTile(tx, ty, TILE.EMPTY);
              this.miner.bombs++;
              this.spawnSparkleParticles(tx, ty, '#00e5ff', 14);
              this.shockwaves.push({ x: tx + 0.5, y: ty + 0.5, r: 0.1, maxR: 1.5, alpha: 1, color: '#00e5ff' });
              this.addFloatingText(this.miner.x, this.miner.y, '⚡ TRACTOR +1 CHARGE', '#00e5ff');
              if (window.ArgonAudio) window.ArgonAudio.playGemCollect();
              this.miner.moveCooldown = spec.stepTime;
              return true;
            }

            const farEnt = this.getEntityAt(tx, ty);
            if (farEnt && farEnt.type === ENT_TYPE.GEM) {
              this.hasPlayerActed = true;
              this.shockwaves.push({ x: tx + 0.5, y: ty + 0.5, r: 0.1, maxR: 1.5, alpha: 1, color: '#00e5ff' });
              this.addFloatingText(this.miner.x, this.miner.y, '⚡ TRACTOR PULL!', '#00e5ff');
              this.collectGem(farEnt);
              this.miner.moveCooldown = spec.stepTime;
              return true;
            }

            if (tCell !== TILE.EMPTY && tCell !== TILE.LAVA) break;
          }
        }
        return false;
      }

      this.hasPlayerActed = true;
      this.pushTreadMark(this.miner.x, this.miner.y);
      this.miner.squashX = dir.dx !== 0 ? 1.14 : 0.9;
      this.miner.squashY = dir.dy !== 0 ? 1.14 : 0.9;
      this.miner.x = nx;
      this.miner.y = ny;
      this.miner.moveCooldown = spec.stepTime;

      if (targetTerrain === TILE.LAVA) {
        this.spawnLavaSplash(nx, ny);
        if (this.tryUseThermalShield('LAVA', nx, ny)) {
          this.handleMinerFloorTriggers(dir);
          return true;
        }
        this.killMiner('Melted in molten magma!');
        return true;
      }

      if (targetTerrain === TILE.EXIT && this.exitOpen) {
        this.winLevel();
        return true;
      }

      const preFloorX = this.miner.x;
      const preFloorY = this.miner.y;
      this.handleMinerFloorTriggers(dir);
      if (this.miner.won || this.miner.x !== preFloorX || this.miner.y !== preFloorY) {
        return true;
      }

      if (window.ArgonAudio) window.ArgonAudio.playStep();
      return true;
    }

    placeSeismicCharge() {
      if (!this.miner.alive || this.miner.won) return false;
      if (this.miner.bombs <= 0) return false;
      const existing = this.placedBombs.find(b => b.x === this.miner.x && b.y === this.miner.y);
      if (existing) return false;

      this.hasPlayerActed = true;
      this.miner.bombs--;
      this.placedBombs.push({
        x: this.miner.x,
        y: this.miner.y,
        timer: 2.6,
        maxTimer: 2.6
      });
      this.addFloatingText(this.miner.x, this.miner.y, 'ARMED 2.6s!', '#ffab00');
      if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
      return true;
    }

    // ==================== ACTIVE OVERDRIVE SUPERPOWER [F] ====================
    activateSuperpower() {
      if (!this.miner.alive || this.miner.won) return false;
      if (this.miner.superCharges <= 0) {
        this.addFloatingText(this.miner.x, this.miner.y, '⚡ COLLECT GEMS TO CHARGE!', '#94a3b8');
        return false;
      }

      this.hasPlayerActed = true;
      this.miner.superCharges--;
      const dir = this.miner.dir || DIRS.RIGHT;
      this.screenShake = Math.max(this.screenShake, 0.24);
      this.screenFlash = 0.38;
      this.playAbilityChime();

      // 1. RUSTY: Hydraulic Mega-Shove (pushes 2 boulders/prisms in a row or hoists overhead boulder upward!)
      if (this.selectedRobot === 'robot1') {
        this.shockwaves.push({
          x: this.miner.x + 0.5,
          y: this.miner.y + 0.5,
          r: 0.2,
          maxR: 3.0,
          alpha: 1,
          color: '#ffab00'
        });
        this.spawnSparkleParticles(this.miner.x, this.miner.y, '#ffab00', 22);

        // Brace nearby falling/wobbling/unsupported boulders so nothing drops on Rusty for 1.4s
        for (let i = 0; i < this.entities.length; i++) {
          const e = this.entities[i];
          if (!e.dead && this.isHeavyObjectType(e.type) && e.type !== ENT_TYPE.GEM) {
            if (Math.abs(e.x - this.miner.x) <= 2 && Math.abs(e.y - this.miner.y) <= 2) {
              const belowY = e.y + 1;
              const unsupported =
                this.inBounds(e.x, belowY) &&
                !this.isFloorBarrierClosed(e.x, belowY) &&
                (this.terrain[belowY][e.x] === TILE.EMPTY || this.terrain[belowY][e.x] === TILE.LAVA) &&
                !this.getEntityAt(e.x, belowY);
              if (e.state === 'WOBBLING' || e.state === 'FALLING' || unsupported) {
                e.state = 'WOBBLING';
                e.wobbleTimer = Math.max(e.wobbleTimer, 1.4);
              }
            }
          }
        }

        // Check overhead hoist first if boulder directly above
        const overX = this.miner.x;
        const overY = this.miner.y - 1;
        const overEnt = this.getEntityAt(overX, overY);
        if (
          overEnt &&
          (overEnt.type === ENT_TYPE.BOULDER || overEnt.type === ENT_TYPE.NITRO || overEnt.type === ENT_TYPE.PRISM) &&
          this.inBounds(overX, overY - 1) &&
          !this.isFloorBarrierClosed(overX, overY - 1) &&
          (this.terrain[overY - 1][overX] === TILE.EMPTY ||
            this.terrain[overY - 1][overX] === TILE.EARTH ||
            this.terrain[overY - 1][overX] === TILE.LAVA) &&
          !this.getEntityAt(overX, overY - 1)
        ) {
          this.setTerrainTile(overX, overY - 1, TILE.EMPTY);
          overEnt.y = overY - 1;
          overEnt.state = 'WOBBLING';
          overEnt.wobbleTimer = 1.5;
          this.spawnSparkleParticles(overX, overY - 1, '#ffab00', 14);
        }

        // Horizontal Mega-Shove (up to 2 boulders/prisms in a row, crushing Earth behind them!)
        if (dir.dy === 0) {
          const x1 = this.miner.x + dir.dx;
          const x2 = this.miner.x + dir.dx * 2;
          const x3 = this.miner.x + dir.dx * 3;
          const y = this.miner.y;
          const e1 = this.getEntityAt(x1, y);
          const e2 = this.getEntityAt(x2, y);
          const isPushable = e =>
            e && (e.type === ENT_TYPE.BOULDER || e.type === ENT_TYPE.NITRO || e.type === ENT_TYPE.PRISM);

          if (isPushable(e1) && !this.isFloorBarrierClosed(x1, y)) {
            if (
              isPushable(e2) &&
              this.inBounds(x3, y) &&
              !this.isFloorBarrierClosed(x2, y) &&
              !this.isFloorBarrierClosed(x3, y) &&
              (this.terrain[y][x3] === TILE.EMPTY ||
                this.terrain[y][x3] === TILE.EARTH ||
                this.terrain[y][x3] === TILE.LAVA) &&
              !this.getEntityAt(x3, y)
            ) {
              this.setTerrainTile(x3, y, TILE.EMPTY);
              e2.x = x3;
              e2.targetRotation += dir.dx * (Math.PI / 2);
              this.handlePushedObjectFloorTriggers(e2, dir.dx);
              e1.x = x2;
              e1.targetRotation += dir.dx * (Math.PI / 2);
              this.handlePushedObjectFloorTriggers(e1, dir.dx);
              this.miner.x = x1;
              this.handleMinerFloorTriggers(dir);
              this.spawnSparkleParticles(x2, y, '#ffab00', 16);
            } else if (
              !e2 &&
              this.inBounds(x2, y) &&
              !this.isFloorBarrierClosed(x2, y) &&
              (this.terrain[y][x2] === TILE.EMPTY ||
                this.terrain[y][x2] === TILE.EARTH ||
                this.terrain[y][x2] === TILE.CRACKED ||
                this.terrain[y][x2] === TILE.LAVA)
            ) {
              this.setTerrainTile(x2, y, TILE.EMPTY);
              e1.x = x2;
              e1.targetRotation += dir.dx * (Math.PI / 2);
              if (
                this.inBounds(x3, y) &&
                !this.isFloorBarrierClosed(x3, y) &&
                (this.terrain[y][x3] === TILE.EMPTY || this.terrain[y][x3] === TILE.LAVA) &&
                !this.getEntityAt(x3, y)
              ) {
                this.setTerrainTile(x3, y, TILE.EMPTY);
                e1.x = x3;
                e1.targetRotation += dir.dx * (Math.PI / 2);
              }
              this.handlePushedObjectFloorTriggers(e1, dir.dx);
              this.miner.x = x1;
              this.handleMinerFloorTriggers(dir);
              this.spawnSparkleParticles(e1.x, y, '#ffab00', 16);
            }
          }
        }

        this.addFloatingText(this.miner.x, this.miner.y, '⚡ HYDRAULIC MEGA-SHOVE!', '#ffab00');
        return true;
      }

      // 2. SPARKY: Turbo Tunnel Bore (drills 3 tiles forward through Earth, Cracked Walls & Lava!)
      if (this.selectedRobot === 'robot2') {
        let lastSafeX = this.miner.x;
        let lastSafeY = this.miner.y;

        for (let step = 1; step <= 3; step++) {
          const tx = this.miner.x + dir.dx * step;
          const ty = this.miner.y + dir.dy * step;
          if (!this.inBounds(tx, ty)) break;
          const t = this.terrain[ty][tx];
          if (t === TILE.ROCK || this.isLaserEmitter(t)) break;
          if (t === TILE.EXIT && !this.exitOpen) break;
          if (this.isFloorBarrierClosed(tx, ty)) break;

          if (t === TILE.EARTH || t === TILE.CRACKED || t === TILE.LAVA) {
            this.setTerrainTile(tx, ty, TILE.EMPTY);
            this.spawnDirtParticles(tx, ty, dir.dx, dir.dy);
          } else if (t === TILE.CHARGE_PICKUP) {
            this.setTerrainTile(tx, ty, TILE.EMPTY);
            this.miner.bombs++;
          } else if (t === TILE.CRYO) {
            this.triggerCryoCore(tx, ty);
          }

          const ent = this.getEntityAt(tx, ty);
          if (ent && !ent.dead) {
            if (ent.type === ENT_TYPE.GEM) {
              this.collectGem(ent);
            } else if (ent.type === ENT_TYPE.HUNTER) {
              this.crushHunter(ent);
            } else if (ent.type === ENT_TYPE.CREEPER) {
              this.crushCreeper(ent);
            } else if (ent.type === ENT_TYPE.TESLA) {
              this.crushTesla(ent);
            } else if (ent.type === ENT_TYPE.ANGLER) {
              this.crushAngler(ent);
            } else if (ent.type === ENT_TYPE.WISP || ent.type === ENT_TYPE.WRAITH) {
              this.burstWisp(ent);
            } else if (ent.type === ENT_TYPE.BOSS) {
              this.damageBoss(ent);
              break;
            } else if (this.isHeavyObjectType(ent.type)) {
              break;
            }
          }

          // Collect any Gem that just dropped on (tx, ty) from a crushed enemy
          const dropped = this.getEntityAt(tx, ty);
          if (dropped && !dropped.dead && dropped.type === ENT_TYPE.GEM) {
            this.collectGem(dropped);
          }

          this.shockwaves.push({
            x: tx + 0.5,
            y: ty + 0.5,
            r: 0.15,
            maxR: 1.9,
            alpha: 1,
            color: '#00e676'
          });
          this.spawnSparkleParticles(tx, ty, '#00e676', 12);
          lastSafeX = tx;
          lastSafeY = ty;

          // Stop on open exit so Sparky wins instead of boring past it
          if (t === TILE.EXIT && this.exitOpen) {
            break;
          }
        }

        this.miner.x = lastSafeX;
        this.miner.y = lastSafeY;
        this.miner.isDrilling = 0.25;
        this.addFloatingText(this.miner.x, this.miner.y, '⚡ TURBO TUNNEL BORE!', '#00e676');
        if (this.terrain[this.miner.y][this.miner.x] === TILE.EXIT && this.exitOpen) {
          this.winLevel();
        } else {
          this.handleMinerFloorTriggers(dir);
        }
        return true;
      }

      // 3. VULCAN: Magma Forge Nova (safe 3x3 thermal blast + restores +1 Thermal Shield!)
      if (this.selectedRobot === 'robot3') {
        this.miner.shields = Math.min(3, this.miner.shields + 1);
        this.miner.invulnTimer = Math.max(this.miner.invulnTimer, 2.0);
        const cx = this.miner.x;
        const cy = this.miner.y;

        this.shockwaves.push({
          x: cx + 0.5,
          y: cy + 0.5,
          r: 0.2,
          maxR: 3.6,
          alpha: 1,
          color: '#ff5252'
        });
        if (window.ArgonAudio) window.ArgonAudio.playExplosion();

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const tx = cx + dx;
            const ty = cy + dy;
            if (!this.inBounds(tx, ty)) continue;
            this.spawnSparkleParticles(tx, ty, '#ff6d00', 10);

            const t = this.terrain[ty][tx];
            if (t === TILE.EARTH || t === TILE.CRACKED || t === TILE.LAVA) {
              this.setTerrainTile(tx, ty, TILE.EMPTY);
            }

            const ents = this.getEntitiesAt(tx, ty);
            for (let k = 0; k < ents.length; k++) {
              const ent = ents[k];
              if (ent.dead) continue;
              if (ent.type === ENT_TYPE.BOULDER) {
                ent.dead = true;
              } else if (ent.type === ENT_TYPE.NITRO) {
                ent.dead = true;
                this.detonateAt(tx, ty);
              } else if (ent.type === ENT_TYPE.HUNTER) {
                this.crushHunter(ent);
              } else if (ent.type === ENT_TYPE.CREEPER) {
                this.crushCreeper(ent);
              } else if (ent.type === ENT_TYPE.TESLA) {
                this.crushTesla(ent);
              } else if (ent.type === ENT_TYPE.ANGLER) {
                this.crushAngler(ent);
              } else if (ent.type === ENT_TYPE.WISP || ent.type === ENT_TYPE.WRAITH) {
                this.burstWisp(ent);
              } else if (ent.type === ENT_TYPE.BOSS) {
                this.damageBoss(ent);
              }
            }
          }
        }

        this.addFloatingText(cx, cy, '⚡ MAGMA FORGE NOVA! +1 SHIELD', '#ff5252');
        return true;
      }

      // 4. AERO: Quantum Phase Blink (blinks up to 2 tiles past hazards — blocked by solid rock/gates — & pulls all Gems in 5x5!)
      const startX = this.miner.x;
      const startY = this.miner.y;
      let blinkX = startX;
      let blinkY = startY;

      for (const dist of [2, 1]) {
        const tx = startX + dir.dx * dist;
        const ty = startY + dir.dy * dist;
        if (!this.inBounds(tx, ty)) continue;
        // Prevent blinking straight through solid Rock walls or closed Gates/Phase blocks
        if (dist === 2) {
          const midX = startX + dir.dx;
          const midY = startY + dir.dy;
          const midT = this.inBounds(midX, midY) ? this.terrain[midY][midX] : TILE.ROCK;
          if (midT === TILE.ROCK || this.isFloorBarrierClosed(midX, midY)) {
            continue;
          }
        }
        const t = this.terrain[ty][tx];
        if (this.isFloorBarrierClosed(tx, ty)) continue;
        if (t === TILE.EMPTY || t === TILE.EARTH || t === TILE.CHARGE_PICKUP || t === TILE.CRYO || (t === TILE.EXIT && this.exitOpen)) {
          const ent = this.getEntityAt(tx, ty);
          if (!ent || ent.type === ENT_TYPE.GEM) {
            blinkX = tx;
            blinkY = ty;
            break;
          }
        }
      }

      if (this.terrain[blinkY][blinkX] === TILE.EARTH) {
        this.setTerrainTile(blinkX, blinkY, TILE.EMPTY);
      } else if (this.terrain[blinkY][blinkX] === TILE.CHARGE_PICKUP) {
        this.setTerrainTile(blinkX, blinkY, TILE.EMPTY);
        this.miner.bombs++;
      } else if (this.terrain[blinkY][blinkX] === TILE.CRYO) {
        this.triggerCryoCore(blinkX, blinkY);
      }

      this.shockwaves.push({ x: startX + 0.5, y: startY + 0.5, r: 0.15, maxR: 2.2, alpha: 1, color: '#00e5ff' });
      this.miner.x = blinkX;
      this.miner.y = blinkY;
      this.miner.rx = blinkX;
      this.miner.ry = blinkY;
      this.miner.invulnTimer = Math.max(this.miner.invulnTimer, 1.3);
      this.shockwaves.push({ x: blinkX + 0.5, y: blinkY + 0.5, r: 0.2, maxR: 3.2, alpha: 1, color: '#00e5ff' });
      this.spawnSparkleParticles(blinkX, blinkY, '#00e5ff', 24);

      // Magnetically pull all Gems and Charges in a 5x5 radius around Aero!
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const gx = blinkX + dx;
          const gy = blinkY + dy;
          if (!this.inBounds(gx, gy)) continue;
          if (this.terrain[gy][gx] === TILE.CHARGE_PICKUP) {
            this.setTerrainTile(gx, gy, TILE.EMPTY);
            this.miner.bombs++;
            this.spawnSparkleParticles(gx, gy, '#ffab00', 10);
          }
          const e = this.getEntityAt(gx, gy);
          if (e && !e.dead && e.type === ENT_TYPE.GEM) {
            this.collectGem(e);
          }
        }
      }

      this.addFloatingText(blinkX, blinkY, '⚡ QUANTUM PHASE BLINK!', '#00e5ff');
      if (this.terrain[blinkY][blinkX] === TILE.EXIT && this.exitOpen) {
        this.winLevel();
      } else {
        this.handleMinerFloorTriggers(dir);
      }
      return true;
    }

    // ==================== CHRONO-REWIND SYSTEM [Z] ====================
    saveRewindSnapshot() {
      const snap = {
        terrain: this.terrain.map(row => row.slice()),
        floor: this.floor.map(row => row.slice()),
        entities: this.entities.filter(e => !e.dead).map(e => ({ ...e })),
        nextEntityId: this.nextEntityId,
        placedBombs: this.placedBombs.map(b => ({ ...b })),
        miner: {
          ...this.miner,
          alive: true,
          won: false
        },
        hasPlayerActed: this.hasPlayerActed,
        gemsCollected: this.gemsCollected,
        exitOpen: this.exitOpen,
        gatesOpen: this.gatesOpen,
        cryoFreezeTimer: this.cryoFreezeTimer,
        phaseTimer: this.phaseTimer,
        phaseSolid: this.phaseSolid,
        elapsedTime: this.elapsedTime,
        lavaTimer: this.lavaTimer
      };
      this.rewindHistory.push(snap);
      if (this.rewindHistory.length > 12) {
        this.rewindHistory.shift();
      }
    }

    rewindTime() {
      if (this.miner.won) return false;
      if (this.rewindsLeft <= 0) {
        this.addFloatingText(this.miner.x, this.miner.y, '⏪ NO REWINDS LEFT!', '#94a3b8');
        return false;
      }
      if (!this.rewindHistory || this.rewindHistory.length === 0) return false;

      // Step back ~2-3 snapshots while always preserving at least the initial snapshot at index 0
      const targetIdx = Math.max(0, this.rewindHistory.length - 3);
      const snap = this.rewindHistory[targetIdx];
      this.rewindHistory.length = targetIdx + 1;

      this.terrain = snap.terrain.map(row => row.slice());
      this.floor = snap.floor.map(row => row.slice());
      this.terrainVersion++;
      this.entities = snap.entities.map(e => ({ ...e }));
      this.nextEntityId = snap.nextEntityId;
      this.placedBombs = snap.placedBombs.map(b => ({ ...b }));
      this.miner = {
        ...snap.miner,
        robotId: this.selectedRobot,
        alive: true,
        won: false,
        invulnTimer: 1.15
      };
      this.hasPlayerActed = !!snap.hasPlayerActed;
      this.gemsCollected = snap.gemsCollected;
      this.exitOpen = snap.exitOpen;
      this.gatesOpen = snap.gatesOpen;
      this.cryoFreezeTimer = snap.cryoFreezeTimer;
      this.phaseTimer = snap.phaseTimer || 0;
      this.phaseSolid = snap.phaseSolid !== undefined ? snap.phaseSolid : true;
      this.elapsedTime = snap.elapsedTime;
      this.lavaTimer = snap.lavaTimer;
      this.rewindSnapshotTimer = 0;
      this.particles = [];
      this.shockwaves = [];
      this.nearMissTimer = 0;
      this.deathReason = '';
      this.rewindsLeft--;
      this.rewindsUsed++;

      this.updateSwitchesAndGates();
      this.updateLasers(0, true);
      this.syncAudioExitMode();

      this.screenShake = 0.2;
      this.screenFlash = 0.45;
      this.shockwaves.push({
        x: this.miner.x + 0.5,
        y: this.miner.y + 0.5,
        r: 0.2,
        maxR: 3.8,
        alpha: 1,
        color: '#00e5ff'
      });
      this.spawnSparkleParticles(this.miner.x, this.miner.y, '#00e5ff', 24);
      this.addFloatingText(this.miner.x, this.miner.y, `⏪ CHRONO REWIND! (${this.rewindsLeft} LEFT)`, '#00e5ff');
      this.playAbilityChime();
      if (this.onStateChange) this.onStateChange('PLAYING');
      return true;
    }

    collectGem(gemEnt) {
      if (!gemEnt || gemEnt.dead) return;
      gemEnt.dead = true;
      this.gemsCollected++;

      // Argon Chain-Combo & Momentum Multiplier!
      this.comboCount = this.comboTimer > 0 ? this.comboCount + 1 : 1;
      this.comboTimer = 3.3;
      if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
      const pts = 100 * this.comboCount;
      this.score += pts;

      this.spawnSparkleParticles(gemEnt.x, gemEnt.y, this.comboCount >= 3 ? '#ffea00' : '#00e5ff', this.comboCount >= 3 ? 22 : 16);
      const label = this.comboCount >= 2 ? `+1 ARGON ×${this.comboCount}!` : '+1 ARGON';
      this.addFloatingText(gemEnt.x, gemEnt.y, label, this.comboCount >= 3 ? '#ffea00' : '#00e5ff');
      if (this.comboCount >= 3) {
        this.triggerHitStop(0.022);
      }
      if (window.ArgonAudio) window.ArgonAudio.playGemCollect();

      // Recharge +1 Overdrive Superpower every 5 Argon Gems collected OR on a 5× Combo Surge!
      if ((this.gemsCollected > 0 && this.gemsCollected % 5 === 0) || (this.comboCount > 0 && this.comboCount % 5 === 0)) {
        this.miner.superCharges = (this.miner.superCharges || 0) + 1;
        this.addFloatingText(this.miner.x, this.miner.y, '⚡ +1 OVERDRIVE SUPER!', '#ffea00');
        this.shockwaves.push({ x: this.miner.x + 0.5, y: this.miner.y + 0.5, r: 0.15, maxR: 2.6, alpha: 0.9, color: '#ffea00' });
      }

      if (!this.exitOpen && this.gemsCollected >= this.gemsRequired) {
        this.exitOpen = true;
        this.syncAudioExitMode();
        this.triggerHitStop(0.05);
        this.screenShake = Math.max(this.screenShake, 0.22);
        this.screenFlash = 0.48;
        if (window.ArgonAudio) window.ArgonAudio.playExitUnlock();
        // Find exit to spawn unlock shockwave
        for (let y = 0; y < this.rows; y++) {
          for (let x = 0; x < this.cols; x++) {
            if (this.terrain[y][x] === TILE.EXIT) {
              this.addFloatingText(x, y, 'EXIT UNSEALED!', '#00e676');
              this.spawnSparkleParticles(x, y, '#00e676', 28);
              this.shockwaves.push({ x: x + 0.5, y: y + 0.5, r: 0.2, maxR: 4.8, alpha: 1, color: '#00e676' });
            }
          }
        }
      }
    }

    // ==================== MAIN SIMULATION UPDATE ====================
    update(dt) {
      // Clamp dt for stability (also prevent negative first-frame dt)
      const clampedDt = Math.max(0, Math.min(dt, 0.05));

      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - clampedDt * 3.8);
      }
      if (this.screenFlash > 0) {
        this.screenFlash = Math.max(0, this.screenFlash - clampedDt * 1.8);
      }
      if (this.nearMissTimer > 0) {
        this.nearMissTimer = Math.max(0, this.nearMissTimer - clampedDt * 1.8);
      }

      // Smooth recoil & miner squash/stretch recovery
      const recDecay = Math.min(1, clampedDt * 16);
      this.recoilX *= (1 - recDecay);
      this.recoilY *= (1 - recDecay);
      if (Math.abs(this.recoilX) < 0.002) this.recoilX = 0;
      if (Math.abs(this.recoilY) < 0.002) this.recoilY = 0;
      if (this.miner) {
        this.miner.squashX += (1 - (this.miner.squashX || 1)) * Math.min(1, clampedDt * 18);
        this.miner.squashY += (1 - (this.miner.squashY || 1)) * Math.min(1, clampedDt * 18);
      }

      // Decay Argon Combo timer & tunnel tread marks
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - clampedDt);
        if (this.comboTimer === 0) this.comboCount = 0;
      }
      if (this.treadMarks && this.treadMarks.length > 0) {
        for (let i = this.treadMarks.length - 1; i >= 0; i--) {
          this.treadMarks[i].life -= clampedDt;
          if (this.treadMarks[i].life <= 0) this.treadMarks.splice(i, 1);
        }
      }

      // Tactile Hit-Stop micro-freeze (keeps particles/shockwaves alive for juicy impact feel)
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - clampedDt);
        this.updateEffects(clampedDt * 0.35);
        return;
      }

      // Freeze gameplay simulation once the level is won or lost (keep visual FX animating)
      if (!this.miner.alive || this.miner.won) {
        this.updateEffects(clampedDt);
        return;
      }

      this.elapsedTime += clampedDt;
      this.rewindSnapshotTimer += clampedDt;
      if (this.rewindSnapshotTimer >= 1.1) {
        this.rewindSnapshotTimer = 0;
        this.saveRewindSnapshot();
      }

      if (this.miner.moveCooldown > 0) {
        this.miner.moveCooldown = Math.max(0, this.miner.moveCooldown - clampedDt);
      }
      if (this.miner.isDrilling > 0) {
        this.miner.isDrilling = Math.max(0, this.miner.isDrilling - clampedDt);
      }
      if (this.miner.invulnTimer > 0) {
        this.miner.invulnTimer = Math.max(0, this.miner.invulnTimer - clampedDt);
      }
      if (this.cryoFreezeTimer > 0) {
        this.cryoFreezeTimer = Math.max(0, this.cryoFreezeTimer - clampedDt);
      }
      // Update Quantum Phase-Shift Block timer (toggles solid/open every 3.2s)
      this.phaseTimer += clampedDt;
      if (this.phaseTimer >= 3.2) {
        this.phaseTimer -= 3.2;
        this.phaseSolid = !this.phaseSolid;
        if (this.phaseSolid && !this.gatesOpen) {
          this.displaceMinerFromClosedBarrier();
        }
      }

      // Smooth visual interpolation for Miner (with crisp grid-center lock)
      const lerpSpeed = Math.min(1, clampedDt * 20);
      this.miner.rx += (this.miner.x - this.miner.rx) * lerpSpeed;
      this.miner.ry += (this.miner.y - this.miner.ry) * lerpSpeed;
      if (Math.abs(this.miner.x - this.miner.rx) < 0.004) this.miner.rx = this.miner.x;
      if (Math.abs(this.miner.y - this.miner.ry) < 0.004) this.miner.ry = this.miner.y;

      // Update placed seismic bombs
      for (let i = this.placedBombs.length - 1; i >= 0; i--) {
        const b = this.placedBombs[i];
        b.timer -= clampedDt;
        if (b.timer <= 0) {
          this.placedBombs.splice(i, 1);
          this.detonateAt(b.x, b.y);
        }
      }

      // Update Switches & Forcefield Gates
      this.updateSwitchesAndGates();
      if (this.isFloorBarrierClosed(this.miner.x, this.miner.y)) {
        this.displaceMinerFromClosedBarrier();
      }

      // Sort entities bottom-to-top so lower falling objects resolve first
      this.entities.sort((a, b) => b.y - a.y || a.x - b.x);

      this.miner.holdingWeight = false;
      this._frameLandedCount = 0;

      // Update Physics & AI Entities
      for (let i = 0; i < this.entities.length; i++) {
        const ent = this.entities[i];
        if (ent.dead) continue;

        if (this.isHeavyObjectType(ent.type)) {
          this.updateHeavyObject(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.WISP) {
          this.updateWisp(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.HUNTER) {
          this.updateHunter(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.CREEPER) {
          this.updateCreeper(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.TESLA) {
          this.updateTesla(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.ANGLER) {
          this.updateAngler(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.WRAITH) {
          this.updateWraith(ent, clampedDt);
        } else if (ent.type === ENT_TYPE.BOSS) {
          this.updateBoss(ent, clampedDt);
        }

        // Smooth visual interpolation
        const eLerp = Math.min(1, clampedDt * 18);
        ent.rx += (ent.x - ent.rx) * eLerp;
        ent.ry += (ent.y - ent.ry) * eLerp;
        ent.rotation += (ent.targetRotation - ent.rotation) * eLerp;
      }

      if (this._frameLandedCount >= 2 && window.ArgonAudio && typeof window.ArgonAudio.playCascade === 'function') {
        window.ArgonAudio.playCascade(this._frameLandedCount);
      }

      // Clean up dead entities
      this.entities = this.entities.filter(e => !e.dead);

      // Update Lasers
      this.updateLasers(clampedDt, false);

      // Update Spreading Lava
      this.updateLava(clampedDt);

      // Update Particles & Shockwaves
      this.updateEffects(clampedDt);

      // Update Co-op 2nd Miner interpolation & timers if active
      if (this.coopMiner) {
        if (this.coopMiner.moveCooldown > 0) this.coopMiner.moveCooldown = Math.max(0, this.coopMiner.moveCooldown - clampedDt);
        if (this.coopMiner.isDrilling > 0) this.coopMiner.isDrilling = Math.max(0, this.coopMiner.isDrilling - clampedDt);
        const cLerp = Math.min(1, clampedDt * 20);
        this.coopMiner.rx += (this.coopMiner.x - this.coopMiner.rx) * cLerp;
        this.coopMiner.ry += (this.coopMiner.y - this.coopMiner.ry) * cLerp;
        if (Math.abs(this.coopMiner.x - this.coopMiner.rx) < 0.004) this.coopMiner.rx = this.coopMiner.x;
        if (Math.abs(this.coopMiner.y - this.coopMiner.ry) < 0.004) this.coopMiner.ry = this.coopMiner.y;
      }

      // Update tactical P2P cavern pings
      if (this.netPings && this.netPings.length > 0) {
        for (let i = this.netPings.length - 1; i >= 0; i--) {
          this.netPings[i].life -= clampedDt;
          if (this.netPings[i].life <= 0) this.netPings.splice(i, 1);
        }
      }

      // Live Softlock Detector (runs ~3x/sec so zero perf cost)
      this._softlockTimer += clampedDt;
      if (this._softlockTimer >= 0.35) {
        this._softlockTimer = 0;
        this.checkSoftlock();
      }
    }

    // ==================== BOULDER, GEM, NITRO & PRISM GRAVITY ====================
    updateHeavyObject(ent, dt) {
      // Campaign 6 Mechanic: Hydro-Geyser Vent ('V') floats heavy objects UPWARD against gravity!
      if (this.isInGeyserStream(ent.x, ent.y)) {
        const aboveX = ent.x;
        const aboveY = ent.y - 1;
        ent.state = 'RESTING';
        ent.wobbleTimer = 0;
        ent.fallDistance = 0;
        ent.fallTimer -= dt;
        if (ent.fallTimer <= 0) {
          ent.fallTimer = FALL_STEP_TIME * 1.35;
          // Only lift into aboveY if aboveY is still within the geyser's max column height (prevents endless bobbing at dy=4)
          if (this.isInGeyserStream(aboveX, aboveY) && this.isCellCompletelyFreeForPhysics(aboveX, aboveY)) {
            this.clearLavaAt(aboveX, aboveY);
            ent.y = aboveY;
            this.spawnSparkleParticles(aboveX, aboveY, '#00e5ff', 4);

            // Check Warp Pad if floated directly onto one
            if (this.floor[ent.y][ent.x] === FLOOR.WARP) {
              const partner = this.findPartnerWarpPad(ent.x, ent.y);
              if (partner && this.isCellCompletelyFreeForPhysics(partner.x, partner.y)) {
                this.clearLavaAt(partner.x, partner.y);
                this.shockwaves.push({ x: ent.x + 0.5, y: ent.y + 0.5, r: 0.1, maxR: 1.6, alpha: 1, color: '#d500f9' });
                ent.x = partner.x;
                ent.y = partner.y;
                ent.rx = partner.x;
                ent.ry = partner.y;
                this.shockwaves.push({ x: partner.x + 0.5, y: partner.y + 0.5, r: 0.1, maxR: 1.8, alpha: 1, color: '#00e5ff' });
                this.addFloatingText(partner.x, partner.y, '🌀 WARP LIFT!', '#ea80fc');
              }
            }
          }
        }
        return;
      }

      const belowX = ent.x;
      const belowY = ent.y + 1;

      // Campaign 5 Optical Track Lock: A Crystal Prism Mirror ('P') on a horizontal laser row
      // stays suspended in the optical track so it can bend beams downward into open shafts!
      if (
        ent.type === ENT_TYPE.PRISM &&
        this.terrain[ent.y] &&
        this.terrain[ent.y].some(t => t === TILE.LASER_R || t === TILE.LASER_L)
      ) {
        ent.state = 'RESTING';
        ent.wobbleTimer = 0;
        ent.fallDistance = 0;
        return;
      }

      // Check if resting directly above the Miner (or Co-op P2 Miner — rigs hold up resting objects!)
      const minerDirectlyBelow = this.miner.alive && !this.miner.won && this.miner.x === belowX && this.miner.y === belowY;
      const coopDirectlyBelow = Boolean(this.coopMiner && this.coopMiner.alive && this.coopMiner.x === belowX && this.coopMiner.y === belowY);
      if ((minerDirectlyBelow || coopDirectlyBelow) && ent.state !== 'FALLING') {
        ent.state = 'RESTING';
        ent.wobbleTimer = 0;
        ent.rollDir = 0;
        if (minerDirectlyBelow) this.miner.holdingWeight = true;
        return;
      }

      // Check what is directly below
      const belowTerrain = this.inBounds(belowX, belowY) ? this.terrain[belowY][belowX] : TILE.ROCK;
      const belowBarrierClosed = this.isFloorBarrierClosed(belowX, belowY);
      const belowEnt = this.getEntityAt(belowX, belowY);

      // Can it fall straight down? (Protect Gems & Prisms from being destroyed by Tesla's shield dome)
      const canFallIntoTerrain = (belowTerrain === TILE.EMPTY || belowTerrain === TILE.LAVA) && !belowBarrierClosed;
      const protectedFromTesla =
        belowEnt && belowEnt.type === ENT_TYPE.TESLA && (ent.type === ENT_TYPE.GEM || ent.type === ENT_TYPE.PRISM);
      const canCrushBelowEnt =
        ent.state === 'FALLING' &&
        belowEnt &&
        !protectedFromTesla &&
        (this.isEnemyType(belowEnt.type) || belowEnt.type === ENT_TYPE.NITRO);
      const canHitMinerWhileFalling = ent.state === 'FALLING' && minerDirectlyBelow;

      if ((canFallIntoTerrain && !belowEnt && !minerDirectlyBelow) || canCrushBelowEnt || canHitMinerWhileFalling) {
        if (ent.state === 'RESTING') {
          // Enter WOBBLING state before falling!
          const spec = this.getRobotSpec();
          const nearMiner = Math.abs(ent.x - this.miner.x) <= 1 && ent.y <= this.miner.y;
          if (nearMiner && ent.x === this.miner.x) {
            this.nearMissTimer = Math.max(this.nearMissTimer, 0.45);
          }
          ent.state = 'WOBBLING';
          ent.wobbleTimer = nearMiner ? spec.wobbleDuration : WOBBLE_DURATION;
          ent.rollDir = 0;
          ent.fallDistance = 0;
          if (window.ArgonAudio) window.ArgonAudio.playWobble();
          this.spawnDustParticles(ent.x, ent.y + 0.45, 5);
          return;
        }

        if (ent.state === 'WOBBLING') {
          ent.wobbleTimer -= dt;
          if (Math.random() < 0.35) {
            this.spawnDustParticles(ent.x, ent.y + 0.45, 1);
          }
          if (ent.wobbleTimer <= 0) {
            ent.state = 'FALLING';
            ent.fallTimer = 0; // Immediate first drop step after wobble completes
          }
          return;
        }

        if (ent.state === 'FALLING') {
          ent.fallTimer -= dt;
          if (ent.fallTimer <= 0) {
            ent.fallTimer = FALL_STEP_TIME;

            // 1. Falling onto the Miner!
            if (minerDirectlyBelow) {
              ent.fallDistance++;
              if (ent.type === ENT_TYPE.GEM) {
                ent.y = belowY;
                this.collectGem(ent);
              } else if (ent.type === ENT_TYPE.NITRO) {
                ent.dead = true;
                this.detonateAt(belowX, belowY);
              } else {
                if (this.tryUseThermalShield('BOULDER', belowX, belowY)) {
                  if (ent.type === ENT_TYPE.BOULDER) {
                    ent.dead = true;
                    this.spawnSparkleParticles(belowX, belowY, '#ffab00', 14);
                  } else {
                    // Keep Prism intact above Miner so puzzles cannot soft-lock
                    ent.state = 'RESTING';
                    ent.fallDistance = 0;
                  }
                } else {
                  ent.y = belowY;
                  this.screenShake = 0.32;
                  this.killMiner('Crushed by a falling boulder!');
                }
              }
              return;
            }

            // 2. Falling onto an Enemy or Nitro Barrel!
            if (belowEnt) {
              if (belowEnt.type === ENT_TYPE.TESLA) {
                // Shielded Tesla Sentry deflects ordinary Boulders, while Nitro detonates!
                if (ent.type === ENT_TYPE.NITRO) {
                  ent.dead = true;
                  this.detonateAt(belowX, belowY);
                  return;
                }
                ent.dead = true;
                this.screenShake = Math.max(this.screenShake, 0.16);
                this.shockwaves.push({
                  x: belowX + 0.5,
                  y: belowY + 0.5,
                  r: 0.15,
                  maxR: 2.1,
                  alpha: 1,
                  color: '#ffab00'
                });
                this.spawnSparkleParticles(belowX, belowY, '#ffea00', 16);
                this.addFloatingText(belowX, belowY, '⚡ DOME DEFLECTED BOULDER!', '#ffea00');
                if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                return;
              }
              if (belowEnt.type === ENT_TYPE.WISP || belowEnt.type === ENT_TYPE.WRAITH) {
                if (ent.type === ENT_TYPE.NITRO) {
                  ent.dead = true;
                  this.burstWisp(belowEnt);
                  this.detonateAt(belowX, belowY);
                  return;
                }
                ent.y = belowY;
                ent.state = 'RESTING';
                this.burstWisp(belowEnt);
                return;
              }
              if (belowEnt.type === ENT_TYPE.HUNTER) {
                if (ent.type === ENT_TYPE.NITRO) {
                  ent.dead = true;
                  this.crushHunter(belowEnt);
                  this.detonateAt(belowX, belowY);
                  return;
                }
                ent.y = belowY;
                ent.state = 'RESTING';
                this.crushHunter(belowEnt);
                return;
              }
              if (belowEnt.type === ENT_TYPE.CREEPER) {
                if (ent.type === ENT_TYPE.NITRO) {
                  ent.dead = true;
                  this.crushCreeper(belowEnt);
                  this.detonateAt(belowX, belowY);
                  return;
                }
                ent.y = belowY;
                ent.state = 'RESTING';
                this.crushCreeper(belowEnt);
                return;
              }
              if (belowEnt.type === ENT_TYPE.ANGLER) {
                if (ent.type === ENT_TYPE.NITRO) {
                  ent.dead = true;
                  this.crushAngler(belowEnt);
                  this.detonateAt(belowX, belowY);
                  return;
                }
                ent.y = belowY;
                ent.state = 'RESTING';
                this.crushAngler(belowEnt);
                return;
              }
              if (belowEnt.type === ENT_TYPE.BOSS) {
                if (ent.type === ENT_TYPE.NITRO) {
                  // Mark Nitro dead and let detonateAt damage Boss cleanly once (no double-hit or ghost Nitro)
                  ent.dead = true;
                  this.detonateAt(belowX, belowY);
                  return;
                }
                ent.state = 'RESTING';
                this.damageBoss(belowEnt, ent);
                if (belowEnt.dead && !ent.dead) {
                  ent.y = belowY;
                }
                return;
              }
              if (belowEnt.type === ENT_TYPE.NITRO) {
                if (ent.type === ENT_TYPE.NITRO || ent.type === ENT_TYPE.BOULDER) {
                  ent.dead = true;
                } else {
                  ent.y = belowY;
                  ent.state = 'RESTING';
                }
                this.detonateAt(belowX, belowY);
                return;
              }
            }

            // 3. Falling into Lava
            this.clearLavaAt(belowX, belowY);

            // Advance 1 cell down
            ent.y = belowY;
            ent.fallDistance++;

            // Campaign 4 Mechanic: Bounce Mushroom Pad ('U') ricochets falling objects up to 3 tiles sideways!
            if (this.floor[belowY][belowX] === FLOOR.BOUNCE) {
              for (const bDir of [1, -1]) {
                let targetBounceX = belowX;
                for (let step = 1; step <= 3; step++) {
                  const testX = belowX + bDir * step;
                  if (this.isCellCompletelyFreeForPhysics(testX, belowY)) {
                    targetBounceX = testX;
                    if (
                      this.floor[belowY][testX] === FLOOR.SWITCH ||
                      this.floor[belowY][testX] === FLOOR.WARP
                    ) {
                      break;
                    }
                  } else {
                    break;
                  }
                }
                if (targetBounceX !== belowX) {
                  this.clearLavaAt(targetBounceX, belowY);
                  ent.x = targetBounceX;
                  ent.targetRotation += bDir * Math.PI;
                  ent.fallDistance = Math.max(1, ent.fallDistance);
                  this.shockwaves.push({
                    x: belowX + 0.5,
                    y: belowY + 0.5,
                    r: 0.1,
                    maxR: 1.9,
                    alpha: 1,
                    color: '#00e676'
                  });
                  this.spawnSparkleParticles(belowX, belowY, '#00e676', 14);
                  this.addFloatingText(targetBounceX, belowY, '🍄 RICOCHET!', '#69f0ae');
                  if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
                  break;
                }
              }
            }

            // If falling onto a Quantum Warp Pad, teleport to partner pad!
            if (this.floor[ent.y][ent.x] === FLOOR.WARP) {
              const partner = this.findPartnerWarpPad(ent.x, ent.y);
              if (partner && this.isCellCompletelyFreeForPhysics(partner.x, partner.y)) {
                this.clearLavaAt(partner.x, partner.y);
                this.shockwaves.push({ x: ent.x + 0.5, y: ent.y + 0.5, r: 0.1, maxR: 1.6, alpha: 1, color: '#d500f9' });
                ent.x = partner.x;
                ent.y = partner.y;
                ent.rx = partner.x;
                ent.ry = partner.y;
                this.shockwaves.push({ x: partner.x + 0.5, y: partner.y + 0.5, r: 0.1, maxR: 1.8, alpha: 1, color: '#00e5ff' });
                this.addFloatingText(partner.x, partner.y, '🌀 WARP DROP!', '#ea80fc');
              }
            }
          }
          return;
        }
      }

      // Something solid is directly below `ent`!
      if (ent.state === 'FALLING') {
        // Just landed!
        const impactDist = ent.fallDistance;
        ent.state = 'RESTING';
        ent.wobbleTimer = 0;
        ent.fallDistance = 0;

        if (ent.type === ENT_TYPE.NITRO && impactDist >= 1) {
          ent.dead = true;
          this.detonateAt(ent.x, ent.y);
          return;
        }

        if (ent.type === ENT_TYPE.BOULDER || ent.type === ENT_TYPE.PRISM) {
          this._frameLandedCount = (this._frameLandedCount || 0) + 1;
          this.screenShake = Math.max(this.screenShake, Math.min(0.14, 0.045 * impactDist));
          this.spawnDustParticles(ent.x, ent.y + 0.45, 7);
          if (window.ArgonAudio) window.ArgonAudio.playBoulderThud(Math.min(1.5, 0.7 + impactDist * 0.25));
        }
      }

      // Check if sitting on another rounded object and can roll/slide sideways!
      const sittingOnRounded =
        belowEnt &&
        belowEnt.state === 'RESTING' &&
        this.isHeavyObjectType(belowEnt.type);

      if (sittingOnRounded) {
        const canRollLeft =
          this.isCellCompletelyFreeForPhysics(ent.x - 1, ent.y) &&
          this.isCellCompletelyFreeForPhysics(ent.x - 1, ent.y + 1);
        const canRollRight =
          this.isCellCompletelyFreeForPhysics(ent.x + 1, ent.y) &&
          this.isCellCompletelyFreeForPhysics(ent.x + 1, ent.y + 1);

        if (canRollLeft || canRollRight) {
          const preferredDir = canRollLeft ? -1 : 1;
          if (ent.state === 'RESTING') {
            ent.state = 'WOBBLING';
            ent.wobbleTimer = ROLL_WOBBLE_DURATION;
            ent.rollDir = preferredDir;
            if (window.ArgonAudio) window.ArgonAudio.playWobble();
            return;
          }
          if (ent.state === 'WOBBLING') {
            const dir = ent.rollDir || preferredDir;
            const stillFree =
              this.isCellCompletelyFreeForPhysics(ent.x + dir, ent.y) &&
              this.isCellCompletelyFreeForPhysics(ent.x + dir, ent.y + 1);
            if (!stillFree) {
              ent.state = 'RESTING';
              ent.rollDir = 0;
              return;
            }
            ent.wobbleTimer -= dt;
            if (ent.wobbleTimer <= 0) {
              ent.x += dir;
              this.clearLavaAt(ent.x, ent.y);
              if (ent.type !== ENT_TYPE.PRISM) {
                ent.targetRotation += dir * (Math.PI / 2);
              }
              ent.state = 'FALLING';
              ent.fallTimer = FALL_STEP_TIME * 0.7;
              ent.fallDistance = 0;
              ent.rollDir = 0;
            }
            return;
          }
        }
      }

      // Otherwise stable and resting
      ent.state = 'RESTING';
      ent.wobbleTimer = 0;
      ent.rollDir = 0;
    }

    // ==================== WISP AI (WALL-HUGGING PATROL + 3x3 GEM BURST) ====================
    updateWisp(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
          this.killMiner('Disintegrated by a Plasma Wisp!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = WISP_STEP_TIME;

      const fwd = DIR_ARRAY[ent.dirIdx];
      const leftIdx = (ent.dirIdx + 3) % 4;
      const rightIdx = (ent.dirIdx + 1) % 4;
      const backIdx = (ent.dirIdx + 2) % 4;
      const left = DIR_ARRAY[leftIdx];

      const canGoLeft = this.canCreatureStep(ent.x + left.dx, ent.y + left.dy);
      const wallBehindLeft = !this.canCreatureStep(ent.x - fwd.dx + left.dx, ent.y - fwd.dy + left.dy);

      const tryOrder =
        canGoLeft && wallBehindLeft
          ? [leftIdx, ent.dirIdx, rightIdx, backIdx]
          : [ent.dirIdx, rightIdx, leftIdx, backIdx];

      for (let i = 0; i < tryOrder.length; i++) {
        const dIdx = tryOrder[i];
        const d = DIR_ARRAY[dIdx];
        const nx = ent.x + d.dx;
        const ny = ent.y + d.dy;
        if (this.canCreatureStep(nx, ny)) {
          ent.dirIdx = dIdx;
          ent.x = nx;
          ent.y = ny;
          if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
            if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
              this.killMiner('Disintegrated by a Plasma Wisp!');
            }
          }
          return;
        }
      }
    }

    burstWisp(wispEnt, suppressText = false) {
      if (wispEnt.dead) return;
      wispEnt.dead = true;
      const cx = wispEnt.x;
      const cy = wispEnt.y;

      this.screenShake = Math.max(this.screenShake, 0.24);
      this.screenFlash = 0.35;
      this.shockwaves.push({ x: cx + 0.5, y: cy + 0.5, r: 0.2, maxR: 3.2, alpha: 1, color: '#d500f9' });
      if (!suppressText) {
        this.addFloatingText(
          cx,
          cy,
          wispEnt.type === ENT_TYPE.WRAITH ? '🌌 VOID WRAITH BANISHED!' : 'WISP SHATTERED!',
          '#ea80fc'
        );
      }
      if (window.ArgonAudio) window.ArgonAudio.playWispBurst();

      // Convert 3x3 area around Wisp/Wraith into Argon Gems!
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!this.inBounds(tx, ty)) continue;
          const t = this.terrain[ty][tx];
          if (
            t === TILE.ROCK ||
            t === TILE.EXIT ||
            t === TILE.CHARGE_PICKUP ||
            t === TILE.CRYO ||
            this.isLaserEmitter(t)
          ) {
            continue;
          }
          if (this.isFloorBarrierClosed(tx, ty)) continue;

          if (t === TILE.EARTH || t === TILE.LAVA || t === TILE.CRACKED) {
            this.setTerrainTile(tx, ty, TILE.EMPTY);
          }

          const existing = this.getEntityAt(tx, ty);
          if (existing) {
            if (existing.type === ENT_TYPE.BOULDER && tx === cx && ty === cy) {
              existing.dead = true;
            } else {
              continue;
            }
          }

          if (this.miner.alive && this.miner.x === tx && this.miner.y === ty) {
            continue;
          }

          this.spawnEntity(ENT_TYPE.GEM, tx, ty);
          this.spawnSparkleParticles(tx, ty, '#ea80fc', 6);
        }
      }
    }

    // ==================== HUNTER AI (TUNNEL TRACKING + GEM DROP) ====================
    updateHunter(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
          this.killMiner('Intercepted by a Stalker Hunter!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = HUNTER_STEP_TIME;

      if (!this.miner.alive) return;

      const nextStep = this.findNextHunterStep(ent.x, ent.y, this.miner.x, this.miner.y);
      if (nextStep) {
        ent.dirIdx = nextStep.dirIdx;
        ent.x = nextStep.x;
        ent.y = nextStep.y;
        ent.alerted = nextStep.connected;

        if (ent.x === this.miner.x && ent.y === this.miner.y) {
          if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
            this.killMiner('Intercepted by a Stalker Hunter!');
          }
        }
      }
    }

    findNextHunterStep(sx, sy, tx, ty) {
      const cols = this.cols;
      const rows = this.rows;
      const total = cols * rows;
      const visited = new Uint8Array(total);
      const occupied = new Uint8Array(total);

      // Build O(1) occupied-cell mask once per search
      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (!e.dead && e.x >= 0 && e.y >= 0 && e.x < cols && e.y < rows) {
          occupied[e.y * cols + e.x] = 1;
        }
      }

      const queue = [{ x: sx, y: sy, firstMove: null, dist: 0 }];
      let head = 0;
      visited[sy * cols + sx] = 1;

      let bestFallbackMove = null;
      let bestFallbackDist = Math.abs(sx - tx) + Math.abs(sy - ty);

      while (head < queue.length) {
        const cur = queue[head++];
        if (cur.x === tx && cur.y === ty && cur.firstMove) {
          return { ...cur.firstMove, connected: true };
        }
        if (cur.dist > 32) continue;

        for (let dIdx = 0; dIdx < 4; dIdx++) {
          const d = DIR_ARRAY[dIdx];
          const nx = cur.x + d.dx;
          const ny = cur.y + d.dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const idx = ny * cols + nx;
          if (visited[idx]) continue;
          if (this.terrain[ny][nx] !== TILE.EMPTY) continue;
          if (this.isFloorBarrierClosed(nx, ny)) continue;
          if (occupied[idx]) continue;

          visited[idx] = 1;
          const firstMove = cur.firstMove || { x: nx, y: ny, dirIdx: dIdx };
          const manhattan = Math.abs(nx - tx) + Math.abs(ny - ty);
          if (manhattan < bestFallbackDist) {
            bestFallbackDist = manhattan;
            bestFallbackMove = firstMove;
          }
          queue.push({ x: nx, y: ny, firstMove, dist: cur.dist + 1 });
        }
      }

      return bestFallbackMove ? { ...bestFallbackMove, connected: false } : null;
    }

    canCreatureStep(x, y) {
      if (!this.inBounds(x, y)) return false;
      const t = this.terrain[y][x];
      if (t !== TILE.EMPTY) return false;
      if (this.isFloorBarrierClosed(x, y)) return false;
      const ent = this.getEntityAt(x, y);
      if (ent) return false;
      return true;
    }

    crushHunter(hunterEnt) {
      if (hunterEnt.dead) return;
      hunterEnt.dead = true;
      const hx = hunterEnt.x;
      const hy = hunterEnt.y;

      this.screenShake = Math.max(this.screenShake, 0.35);
      this.spawnSparkleParticles(hx, hy, '#ff2a54', 18);
      this.shockwaves.push({ x: hx + 0.5, y: hy + 0.5, r: 0.15, maxR: 2.2, alpha: 1, color: '#ff2a54' });
      this.addFloatingText(hx, hy, 'HUNTER CRUSHED!', '#ff5252');
      if (window.ArgonAudio) window.ArgonAudio.playExplosion();

      const other = this.getEntityAt(hx, hy);
      if (other && other.type === ENT_TYPE.BOULDER) {
        other.dead = true;
      }
      if (!this.getEntityAt(hx, hy)) {
        this.spawnEntity(ENT_TYPE.GEM, hx, hy);
      } else {
        // If a Gem/Prism occupies (hx, hy), drop the Hunter's gem on an adjacent open cell
        for (let i = 0; i < DIR_ARRAY.length; i++) {
          const ax = hx + DIR_ARRAY[i].dx;
          const ay = hy + DIR_ARRAY[i].dy;
          if (
            this.inBounds(ax, ay) &&
            this.terrain[ay][ax] === TILE.EMPTY &&
            !this.isFloorBarrierClosed(ax, ay) &&
            !this.getEntityAt(ax, ay)
          ) {
            this.spawnEntity(ENT_TYPE.GEM, ax, ay);
            break;
          }
        }
      }
    }

    // ==================== CAMPAIGN 4: SPORE CREEPER ('E') ====================
    updateCreeper(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
          this.killMiner('Overwhelmed by a Bio-Spore Creeper!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = CREEPER_STEP_TIME;

      const prevX = ent.x;
      const prevY = ent.y;

      const rightIdx = (ent.dirIdx + 1) % 4;
      const leftIdx = (ent.dirIdx + 3) % 4;
      const backIdx = (ent.dirIdx + 2) % 4;
      const tryOrder = [ent.dirIdx, rightIdx, leftIdx, backIdx];

      for (let i = 0; i < tryOrder.length; i++) {
        const dIdx = tryOrder[i];
        const d = DIR_ARRAY[dIdx];
        const nx = ent.x + d.dx;
        const ny = ent.y + d.dy;
        if (this.canCreatureStep(nx, ny)) {
          ent.dirIdx = dIdx;
          ent.x = nx;
          ent.y = ny;
          ent.stepCount = (ent.stepCount || 0) + 1;

          // Regrows Spore-Earth behind itself every 4 steps if tile is empty and clear of rigs, bombs, entities, and floor pads
          if (
            ent.stepCount % 4 === 0 &&
            this.terrain[prevY][prevX] === TILE.EMPTY &&
            this.floor[prevY][prevX] === FLOOR.NONE &&
            !(this.miner.alive && this.miner.x === prevX && this.miner.y === prevY) &&
            !(this.coopMiner && this.coopMiner.alive && this.coopMiner.x === prevX && this.coopMiner.y === prevY) &&
            !this.getEntityAt(prevX, prevY) &&
            !this.placedBombs.some(b => b.x === prevX && b.y === prevY)
          ) {
            this.setTerrainTile(prevX, prevY, TILE.EARTH);
            this.spawnSparkleParticles(prevX, prevY, '#00e676', 5);
          }

          if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
            if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
              this.killMiner('Overwhelmed by a Bio-Spore Creeper!');
            }
          }
          return;
        }
      }
    }

    crushCreeper(creeperEnt) {
      if (creeperEnt.dead) return;
      creeperEnt.dead = true;
      const cx = creeperEnt.x;
      const cy = creeperEnt.y;

      this.screenShake = Math.max(this.screenShake, 0.38);
      this.spawnSparkleParticles(cx, cy, '#00e676', 22);
      this.shockwaves.push({ x: cx + 0.5, y: cy + 0.5, r: 0.15, maxR: 2.5, alpha: 1, color: '#00e676' });
      this.addFloatingText(cx, cy, '🍄 CREEPER BURST! +3 GEMS & PAD!', '#69f0ae');
      if (window.ArgonAudio) window.ArgonAudio.playWispBurst();

      const other = this.getEntityAt(cx, cy);
      if (other && other.type === ENT_TYPE.BOULDER) {
        other.dead = true;
      }
      if (this.floor[cy][cx] === FLOOR.NONE) {
        this.floor[cy][cx] = FLOOR.BOUNCE;
      }

      let spawned = 0;
      for (let dy = -1; dy <= 1 && spawned < 3; dy++) {
        for (let dx = -1; dx <= 1 && spawned < 3; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!this.inBounds(tx, ty)) continue;
          const t = this.terrain[ty][tx];
          if ((t === TILE.EMPTY || t === TILE.EARTH) && !this.isFloorBarrierClosed(tx, ty)) {
            if (!this.getEntityAt(tx, ty) && !(this.miner.x === tx && this.miner.y === ty)) {
              this.setTerrainTile(tx, ty, TILE.EMPTY);
              this.spawnEntity(ENT_TYPE.GEM, tx, ty);
              spawned++;
            }
          }
        }
      }
    }

    // ==================== CAMPAIGN 5: SHIELDED TESLA SENTRY ('A') ====================
    updateTesla(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
          this.killMiner('Electrocuted by a Shielded Tesla Sentry!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = TESLA_STEP_TIME;

      if (!this.miner.alive) return;
      const nextStep = this.findNextHunterStep(ent.x, ent.y, this.miner.x, this.miner.y);
      if (nextStep) {
        ent.dirIdx = nextStep.dirIdx;
        ent.x = nextStep.x;
        ent.y = nextStep.y;
        ent.alerted = nextStep.connected;

        if (ent.x === this.miner.x && ent.y === this.miner.y) {
          if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
            this.killMiner('Electrocuted by a Shielded Tesla Sentry!');
          }
        }
      }
    }

    crushTesla(teslaEnt) {
      if (teslaEnt.dead) return;
      teslaEnt.dead = true;
      const tx = teslaEnt.x;
      const ty = teslaEnt.y;

      this.screenShake = Math.max(this.screenShake, 0.24);
      this.spawnSparkleParticles(tx, ty, '#ffea00', 24);
      this.shockwaves.push({ x: tx + 0.5, y: ty + 0.5, r: 0.2, maxR: 2.8, alpha: 1, color: '#ffea00' });
      this.addFloatingText(tx, ty, '⚡ TESLA SENTRY OVERLOADED! +4 GEMS!', '#ffea00');
      if (window.ArgonAudio) window.ArgonAudio.playExplosion();

      let spawned = 0;
      for (let dy = -1; dy <= 1 && spawned < 4; dy++) {
        for (let dx = -1; dx <= 1 && spawned < 4; dx++) {
          const gx = tx + dx;
          const gy = ty + dy;
          if (!this.inBounds(gx, gy)) continue;
          const t = this.terrain[gy][gx];
          if ((t === TILE.EMPTY || t === TILE.EARTH) && !this.isFloorBarrierClosed(gx, gy)) {
            if (!this.getEntityAt(gx, gy) && !(this.miner.x === gx && this.miner.y === gy)) {
              this.setTerrainTile(gx, gy, TILE.EMPTY);
              this.spawnEntity(ENT_TYPE.GEM, gx, gy);
              spawned++;
            }
          }
        }
      }
    }

    // ==================== CAMPAIGN 6: ABYSSAL MECHA-ANGLER ('J') ====================
    updateAngler(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
          this.killMiner('Devoured by an Abyssal Mecha-Angler!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = ANGLER_STEP_TIME;

      if (!this.miner.alive) return;

      // Smart Earth-Burrowing Dijkstra pathfinder (navigates around Rock walls & burrows through Earth!)
      const nextStep = this.findNextAnglerStep(ent.x, ent.y, this.miner.x, this.miner.y);
      if (nextStep) {
        if (nextStep.dugEarth) {
          this.setTerrainTile(nextStep.x, nextStep.y, TILE.EMPTY);
          const dirVec = DIR_ARRAY[nextStep.dirIdx];
          this.spawnDirtParticles(nextStep.x, nextStep.y, dirVec.dx, dirVec.dy);
          ent.stepTimer = ANGLER_STEP_TIME * 1.45; // Slower while burrowing through solid earth
        }
        ent.dirIdx = nextStep.dirIdx;
        ent.x = nextStep.x;
        ent.y = nextStep.y;
        ent.alerted = true;

        if (ent.x === this.miner.x && ent.y === this.miner.y) {
          if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
            this.killMiner('Devoured by an Abyssal Mecha-Angler!');
          }
        }
      }
    }

    findNextAnglerStep(sx, sy, tx, ty) {
      const cols = this.cols;
      const rows = this.rows;
      const total = cols * rows;
      const bestCost = new Uint16Array(total);
      bestCost.fill(65535);
      const occupied = new Uint8Array(total);

      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (!e.dead && e.x >= 0 && e.y >= 0 && e.x < cols && e.y < rows) {
          occupied[e.y * cols + e.x] = 1;
        }
      }

      // Small bucketed queue (costs grow by 1 for EMPTY or 2 for EARTH)
      const queue = [{ x: sx, y: sy, cost: 0, firstMove: null }];
      bestCost[sy * cols + sx] = 0;
      let bestFallback = null;
      let bestFallbackDist = Math.abs(sx - tx) + Math.abs(sy - ty);

      while (queue.length > 0) {
        // Pop minimum-cost node (grid is <= 24x15 so O(N) scan is tiny and zero-alloc)
        let minIdx = 0;
        for (let i = 1; i < queue.length; i++) {
          if (queue[i].cost < queue[minIdx].cost) minIdx = i;
        }
        const cur = queue.splice(minIdx, 1)[0];
        if (cur.cost > bestCost[cur.y * cols + cur.x]) continue;
        if (cur.x === tx && cur.y === ty && cur.firstMove) {
          return cur.firstMove;
        }
        if (cur.cost > 40) continue;

        for (let dIdx = 0; dIdx < 4; dIdx++) {
          const d = DIR_ARRAY[dIdx];
          const nx = cur.x + d.dx;
          const ny = cur.y + d.dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          if (this.isFloorBarrierClosed(nx, ny)) continue;
          const t = this.terrain[ny][nx];
          if (t !== TILE.EMPTY && t !== TILE.EARTH) continue;
          const idx = ny * cols + nx;
          if (occupied[idx]) continue;

          const stepCost = t === TILE.EARTH ? 2 : 1;
          const nextCost = cur.cost + stepCost;
          if (nextCost >= bestCost[idx]) continue;
          bestCost[idx] = nextCost;

          const firstMove = cur.firstMove || { x: nx, y: ny, dirIdx: dIdx, dugEarth: t === TILE.EARTH };
          const manhattan = Math.abs(nx - tx) + Math.abs(ny - ty);
          if (manhattan < bestFallbackDist) {
            bestFallbackDist = manhattan;
            bestFallback = firstMove;
          }
          queue.push({ x: nx, y: ny, cost: nextCost, firstMove });
        }
      }

      return bestFallback;
    }

    crushAngler(anglerEnt) {
      if (anglerEnt.dead) return;
      anglerEnt.dead = true;
      const ax = anglerEnt.x;
      const ay = anglerEnt.y;

      this.screenShake = Math.max(this.screenShake, 0.24);
      this.spawnSparkleParticles(ax, ay, '#00e5ff', 24);
      this.shockwaves.push({ x: ax + 0.5, y: ay + 0.5, r: 0.2, maxR: 2.9, alpha: 1, color: '#00e5ff' });
      this.addFloatingText(ax, ay, '🐟 ABYSSAL ANGLER CRUSHED! +5 GEMS!', '#00e5ff');
      if (window.ArgonAudio) window.ArgonAudio.playExplosion();

      const other = this.getEntityAt(ax, ay);
      if (other && other.type === ENT_TYPE.BOULDER) {
        other.dead = true;
      }

      let spawned = 0;
      for (let dy = -1; dy <= 1 && spawned < 5; dy++) {
        for (let dx = -1; dx <= 1 && spawned < 5; dx++) {
          const gx = ax + dx;
          const gy = ay + dy;
          if (!this.inBounds(gx, gy)) continue;
          const t = this.terrain[gy][gx];
          if ((t === TILE.EMPTY || t === TILE.EARTH) && !this.isFloorBarrierClosed(gx, gy)) {
            if (!this.getEntityAt(gx, gy) && !(this.miner.x === gx && this.miner.y === gy)) {
              this.setTerrainTile(gx, gy, TILE.EMPTY);
              this.spawnEntity(ENT_TYPE.GEM, gx, gy);
              spawned++;
            }
          }
        }
      }
    }

    // ==================== CAMPAIGN 7: VOID WRAITH ('Q') ====================
    updateWraith(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
          this.killMiner('Consumed by an Astral Void Wraith!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.phaseBlinkTimer = (ent.phaseBlinkTimer !== undefined ? ent.phaseBlinkTimer : 2.4) - dt;
      if (ent.phaseBlinkTimer <= 0 && this.miner.alive) {
        ent.phaseBlinkTimer = 2.4;
        // Attempt a 2-tile quantum blink ONLY across an actual 1-tile wall/barrier toward the Miner!
        const dx = Math.sign(this.miner.x - ent.x);
        const dy = Math.sign(this.miner.y - ent.y);
        const candidates = [];
        if (dx !== 0) candidates.push({ mx: ent.x + dx, my: ent.y, x: ent.x + dx * 2, y: ent.y });
        if (dy !== 0) candidates.push({ mx: ent.x, my: ent.y + dy, x: ent.x, y: ent.y + dy * 2 });
        for (const c of candidates) {
          if (!this.inBounds(c.mx, c.my)) continue;
          const midT = this.terrain[c.my][c.mx];
          const isWallBetween =
            midT === TILE.ROCK || midT === TILE.EARTH || midT === TILE.CRACKED || this.isFloorBarrierClosed(c.mx, c.my);
          if (
            isWallBetween &&
            this.canCreatureStep(c.x, c.y) &&
            !(this.miner.x === c.x && this.miner.y === c.y) &&
            Math.abs(c.x - this.miner.x) + Math.abs(c.y - this.miner.y) <
              Math.abs(ent.x - this.miner.x) + Math.abs(ent.y - this.miner.y)
          ) {
            this.shockwaves.push({ x: ent.x + 0.5, y: ent.y + 0.5, r: 0.1, maxR: 1.5, alpha: 1, color: '#d500f9' });
            ent.x = c.x;
            ent.y = c.y;
            ent.rx = c.x;
            ent.ry = c.y;
            this.shockwaves.push({ x: ent.x + 0.5, y: ent.y + 0.5, r: 0.1, maxR: 1.7, alpha: 1, color: '#00e5ff' });
            this.spawnSparkleParticles(ent.x, ent.y, '#ea80fc', 10);
            return;
          }
        }
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = WRAITH_STEP_TIME;

      if (!this.miner.alive) return;
      const nextStep = this.findNextHunterStep(ent.x, ent.y, this.miner.x, this.miner.y);
      if (nextStep) {
        ent.dirIdx = nextStep.dirIdx;
        ent.x = nextStep.x;
        ent.y = nextStep.y;
        ent.alerted = nextStep.connected;

        if (ent.x === this.miner.x && ent.y === this.miner.y) {
          if (!this.tryUseThermalShield('ENEMY', ent.x, ent.y)) {
            this.killMiner('Consumed by an Astral Void Wraith!');
          }
        }
      }
    }

    // ==================== CORE EMPEROR BOSS MECH ('K') ====================
    updateBoss(ent, dt) {
      if (this.miner.alive && ent.x === this.miner.x && ent.y === this.miner.y) {
        if (!this.tryUseThermalShield('BOSS', ent.x, ent.y)) {
          this.killMiner('Pulverized by the Core Emperor!');
        }
        return;
      }

      if (ent.frozenTimer > 0) {
        ent.frozenTimer = Math.max(0, ent.frozenTimer - dt);
        return;
      }

      ent.stepTimer -= dt;
      if (ent.stepTimer > 0) return;
      ent.stepTimer = BOSS_STEP_TIME;

      if (!this.miner.alive) return;

      const nextStep = this.findNextHunterStep(ent.x, ent.y, this.miner.x, this.miner.y);
      if (nextStep) {
        ent.dirIdx = nextStep.dirIdx;
        ent.x = nextStep.x;
        ent.y = nextStep.y;
        ent.alerted = nextStep.connected;
        this.screenShake = Math.max(this.screenShake, 0.0);

        if (ent.x === this.miner.x && ent.y === this.miner.y) {
          if (!this.tryUseThermalShield('BOSS', ent.x, ent.y)) {
            this.killMiner('Pulverized by the Core Emperor!');
          }
        }
      }
    }

    damageBoss(bossEnt, crushingBoulder = null) {
      if (bossEnt.dead) return;
      if (crushingBoulder && crushingBoulder.type === ENT_TYPE.BOULDER) {
        crushingBoulder.dead = true;
      }

      bossEnt.hp = Math.max(0, (bossEnt.hp || 3) - 1);
      this.screenShake = Math.max(this.screenShake, 0.32);
      this.screenFlash = 0.48;
      this.shockwaves.push({
        x: bossEnt.x + 0.5,
        y: bossEnt.y + 0.5,
        r: 0.2,
        maxR: 3.6,
        alpha: 1,
        color: '#ff1744'
      });
      if (window.ArgonAudio) window.ArgonAudio.playExplosion();

      if (bossEnt.hp <= 0) {
        this.addFloatingText(bossEnt.x, bossEnt.y, '🏆 CORE EMPEROR DEFEATED!', '#ffea00');
        this.burstWisp(bossEnt, true);
        return;
      }

      // Stun Boss briefly and scatter 3 Argon Gems around it!
      bossEnt.frozenTimer = Math.max(bossEnt.frozenTimer, 1.5);
      this.addFloatingText(bossEnt.x, bossEnt.y, `💥 BOSS HIT! (${bossEnt.hp}/${bossEnt.maxHp} HP)`, '#ff5252');
      this.spawnSparkleParticles(bossEnt.x, bossEnt.y, '#ff1744', 24);

      let spawnedGems = 0;
      for (let dy = -1; dy <= 1 && spawnedGems < 3; dy++) {
        for (let dx = -1; dx <= 1 && spawnedGems < 3; dx++) {
          if (dx === 0 && dy === 0) continue;
          const gx = bossEnt.x + dx;
          const gy = bossEnt.y + dy;
          if (!this.inBounds(gx, gy)) continue;
          const t = this.terrain[gy][gx];
          if ((t === TILE.EMPTY || t === TILE.EARTH) && !this.isFloorBarrierClosed(gx, gy)) {
            if (!this.getEntityAt(gx, gy) && !(this.miner.x === gx && this.miner.y === gy)) {
              this.setTerrainTile(gx, gy, TILE.EMPTY);
              this.spawnEntity(ENT_TYPE.GEM, gx, gy);
              this.spawnSparkleParticles(gx, gy, '#00e5ff', 8);
              spawnedGems++;
            }
          }
        }
      }
    }

    // ==================== 3x3 NITRO / SEISMIC EXPLOSIONS ====================
    detonateAt(cx, cy) {
      this.screenShake = 0.32;
      this.screenFlash = 0.5;
      this.shockwaves.push({ x: cx + 0.5, y: cy + 0.5, r: 0.2, maxR: 3.4, alpha: 1, color: '#ffab00' });
      if (window.ArgonAudio) window.ArgonAudio.playExplosion();

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (!this.inBounds(tx, ty)) continue;

          this.spawnSparkleParticles(tx, ty, '#ff6d00', 8);

          const t = this.terrain[ty][tx];
          if (t === TILE.EARTH || t === TILE.CRACKED || t === TILE.LAVA) {
            this.setTerrainTile(tx, ty, TILE.EMPTY);
          }

          // Process ALL live entities on (tx, ty) so stacked entities are never missed
          const ents = this.getEntitiesAt(tx, ty);
          for (let k = 0; k < ents.length; k++) {
            const ent = ents[k];
            if (ent.dead) continue;
            if (ent.type === ENT_TYPE.BOULDER) {
              ent.dead = true;
            } else if (ent.type === ENT_TYPE.NITRO) {
              ent.dead = true;
              if (tx !== cx || ty !== cy) {
                this.detonateAt(tx, ty);
              }
            } else if (ent.type === ENT_TYPE.WISP || ent.type === ENT_TYPE.WRAITH) {
              this.burstWisp(ent);
            } else if (ent.type === ENT_TYPE.HUNTER) {
              this.crushHunter(ent);
            } else if (ent.type === ENT_TYPE.CREEPER) {
              this.crushCreeper(ent);
            } else if (ent.type === ENT_TYPE.TESLA) {
              this.crushTesla(ent);
            } else if (ent.type === ENT_TYPE.ANGLER) {
              this.crushAngler(ent);
            } else if (ent.type === ENT_TYPE.BOSS) {
              this.damageBoss(ent);
            }
          }

          if (this.miner.alive && this.miner.x === tx && this.miner.y === ty) {
            if (!this.tryUseThermalShield('BLAST', tx, ty)) {
              this.killMiner('Caught in a seismic blast!');
            }
          }
        }
      }
    }

    // ==================== SWITCH PLATES & FORCEFIELD GATES ====================
    updateSwitchesAndGates() {
      if (!this.hasSwitches) {
        this.gatesOpen = false;
        return;
      }
      let anyWeighted = false;
      outerSwitchLoop: for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          if (this.floor[y][x] === FLOOR.SWITCH) {
            if (this.miner.alive && this.miner.x === x && this.miner.y === y) {
              anyWeighted = true;
              break outerSwitchLoop;
            }
            if (this.coopMiner && this.coopMiner.alive && this.coopMiner.x === x && this.coopMiner.y === y) {
              anyWeighted = true;
              break outerSwitchLoop;
            }
            const ent = this.getEntityAt(x, y);
            if (ent && this.isHeavyObjectType(ent.type)) {
              anyWeighted = true;
              break outerSwitchLoop;
            }
          }
        }
      }
      if (anyWeighted !== this.gatesOpen) {
        this.gatesOpen = anyWeighted;
        if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
        if (!this.gatesOpen) {
          this.displaceMinerFromClosedBarrier();
        }
      }
    }

    // ==================== LASER EMITTERS, PRISM MIRRORS & RAYCASTING ====================
    updateLasers(dt, previewOnly = false) {
      this.laserBeams = [];
      const hitThisFrame = new Set();

      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const t = this.terrain[y][x];
          if (!this.isLaserEmitter(t)) continue;

          let dir = DIRS.RIGHT;
          if (t === TILE.LASER_L) dir = DIRS.LEFT;
          else if (t === TILE.LASER_D) dir = DIRS.DOWN;
          else if (t === TILE.LASER_U) dir = DIRS.UP;

          let bx = x + dir.dx;
          let by = y + dir.dy;
          let steps = 0;

          while (this.inBounds(bx, by) && steps < 64) {
            steps++;
            const cellT = this.terrain[by][bx];
            const barrierClosed = this.isFloorBarrierClosed(bx, by);

            // If beam hits a Cracked Wall (%) with a Nitro Barrel (B) directly behind it, superheat the Nitro!
            if (cellT === TILE.CRACKED) {
              if (!previewOnly) {
                const adjEnt = this.getEntityAt(bx + dir.dx, by + dir.dy);
                if (adjEnt && adjEnt.type === ENT_TYPE.NITRO && !adjEnt.dead) {
                  hitThisFrame.add(adjEnt.id);
                  adjEnt.laserHitTimer += dt;
                  if (adjEnt.laserHitTimer > 0.12) {
                    adjEnt.dead = true;
                    this.detonateAt(adjEnt.x, adjEnt.y);
                  }
                }
              }
              break;
            }

            // Stopped by solid terrain or closed barrier
            if (
              cellT === TILE.EARTH ||
              cellT === TILE.ROCK ||
              cellT === TILE.EXIT ||
              this.isLaserEmitter(cellT) ||
              barrierClosed
            ) {
              break;
            }

            const ent = this.getEntityAt(bx, by);
            if (ent) {
              // Boulder or Gem blocks the beam!
              if (ent.type === ENT_TYPE.BOULDER || ent.type === ENT_TYPE.GEM) {
                break;
              }
              // Campaign 5 Mechanic: 45° Crystal Prism Mirror ('P') bends laser beams 90 degrees!
              if (ent.type === ENT_TYPE.PRISM) {
                const inDir = dir;
                let dirSlash = DIRS.UP;
                if (dir === DIRS.RIGHT) dirSlash = DIRS.UP;
                else if (dir === DIRS.UP) dirSlash = DIRS.RIGHT;
                else if (dir === DIRS.LEFT) dirSlash = DIRS.DOWN;
                else if (dir === DIRS.DOWN) dirSlash = DIRS.LEFT;

                let dirBackslash = DIRS.DOWN;
                if (dir === DIRS.RIGHT) dirBackslash = DIRS.DOWN;
                else if (dir === DIRS.DOWN) dirBackslash = DIRS.RIGHT;
                else if (dir === DIRS.LEFT) dirBackslash = DIRS.UP;
                else if (dir === DIRS.UP) dirBackslash = DIRS.LEFT;

                let chosenDir = !ent.mirrorFlip ? dirSlash : dirBackslash;
                const altDir = !ent.mirrorFlip ? dirBackslash : dirSlash;

                // Only auto-orient unrotated prisms on placement; sync mirrorFlip so visual matches beam!
                if (!ent.userRotated) {
                  const c1x = bx + chosenDir.dx;
                  const c1y = by + chosenDir.dy;
                  const c2x = bx + altDir.dx;
                  const c2y = by + altDir.dy;
                  const c1Blocked =
                    !this.inBounds(c1x, c1y) ||
                    this.terrain[c1y][c1x] === TILE.ROCK ||
                    this.terrain[c1y][c1x] === TILE.EARTH;
                  const c2Blocked =
                    !this.inBounds(c2x, c2y) ||
                    this.terrain[c2y][c2x] === TILE.ROCK ||
                    this.terrain[c2y][c2x] === TILE.EARTH;

                  if (c1Blocked && !c2Blocked) {
                    chosenDir = altDir;
                    ent.mirrorFlip = !ent.mirrorFlip;
                    ent.targetRotation += Math.PI / 2;
                    ent.rotation = ent.targetRotation;
                  }
                }
                dir = chosenDir;
                this.laserBeams.push({ x: bx, y: by, dir: inDir, outDir: dir, isPrism: true });
                bx += dir.dx;
                by += dir.dy;
                continue;
              }
              // Nitro Barrel gets overheated and detonates!
              if (ent.type === ENT_TYPE.NITRO) {
                if (!previewOnly) {
                  hitThisFrame.add(ent.id);
                  ent.laserHitTimer += dt;
                  if (ent.laserHitTimer > 0.12) {
                    ent.dead = true;
                    this.detonateAt(bx, by);
                  }
                }
                break;
              }
              // Enemies get zapped by the beam!
              if (!previewOnly) {
                if (ent.type === ENT_TYPE.HUNTER) {
                  if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                  this.crushHunter(ent);
                } else if (ent.type === ENT_TYPE.CREEPER) {
                  if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                  this.crushCreeper(ent);
                } else if (ent.type === ENT_TYPE.TESLA) {
                  if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                  this.crushTesla(ent);
                } else if (ent.type === ENT_TYPE.ANGLER) {
                  if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                  this.crushAngler(ent);
                } else if (ent.type === ENT_TYPE.WISP || ent.type === ENT_TYPE.WRAITH) {
                  if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                  this.burstWisp(ent);
                } else if (ent.type === ENT_TYPE.BOSS) {
                  hitThisFrame.add(ent.id);
                  ent.laserHitTimer = (ent.laserHitTimer || 0) + dt;
                  if (ent.laserHitTimer > 0.45) {
                    ent.laserHitTimer = 0;
                    this.damageBoss(ent);
                  }
                  break;
                }
              } else if (ent.type === ENT_TYPE.BOSS) {
                break;
              }
            }

            // Beam passes through this cell
            this.laserBeams.push({ x: bx, y: by, dir });

            // Check if Miner is in the beam
            if (!previewOnly && this.miner.alive && this.miner.x === bx && this.miner.y === by) {
              if (!this.tryUseThermalShield('LASER', bx, by)) {
                if (window.ArgonAudio) window.ArgonAudio.playLaserZap();
                this.killMiner('Vaporized by a ruby laser beam!');
              }
            }

            bx += dir.dx;
            by += dir.dy;
          }
        }
      }

      // Cool down laserHitTimer on entities no longer being hit by a beam
      if (!previewOnly && dt > 0) {
        for (let i = 0; i < this.entities.length; i++) {
          const e = this.entities[i];
          if (!e.dead && e.laserHitTimer > 0 && !hitThisFrame.has(e.id)) {
            e.laserHitTimer = Math.max(0, e.laserHitTimer - dt * 2.5);
          }
        }
      }
    }

    // ==================== SPREADING LAVA ====================
    updateLava(dt) {
      if (this.cryoFreezeTimer > 0) return;
      this.lavaTimer += dt;
      if (this.lavaTimer < this.lavaSpeed) return;
      this.lavaTimer = 0;

      const newLavaCells = [];
      const seenLava = new Set();
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          if (this.terrain[y][x] !== TILE.LAVA) continue;

          const neighbors = [
            { x: x, y: y + 1 },
            { x: x - 1, y: y },
            { x: x + 1, y: y },
            { x: x, y: y - 1 }
          ];

          for (let i = 0; i < neighbors.length; i++) {
            const nx = neighbors[i].x;
            const ny = neighbors[i].y;
            if (!this.inBounds(nx, ny)) continue;
            const key = ny * this.cols + nx;
            if (seenLava.has(key)) continue;
            if (this.terrain[ny][nx] !== TILE.EMPTY) continue;
            if (this.isFloorBarrierClosed(nx, ny)) continue;

            const ent = this.getEntityAt(nx, ny);
            if (ent && this.isHeavyObjectType(ent.type)) {
              continue;
            }

            seenLava.add(key);
            newLavaCells.push({ x: nx, y: ny });
          }
        }
      }

      if (newLavaCells.length > 0) {
        if (window.ArgonAudio) window.ArgonAudio.playLavaSpread();
        for (let i = 0; i < newLavaCells.length; i++) {
          const c = newLavaCells[i];
          this.setTerrainTile(c.x, c.y, TILE.LAVA);
          this.spawnLavaSplash(c.x, c.y);

          const ents = this.getEntitiesAt(c.x, c.y);
          for (let k = 0; k < ents.length; k++) {
            const ent = ents[k];
            if (this.isEnemyType(ent.type) && ent.type !== ENT_TYPE.BOSS) {
              ent.dead = true;
            }
          }
          if (this.miner.alive && this.miner.x === c.x && this.miner.y === c.y) {
            if (!this.tryUseThermalShield('LAVA', c.x, c.y)) {
              this.killMiner('Engulfed by rising magma!');
            }
          }
        }
      }
    }

    // ==================== THERMAL SHIELD (VULCAN SPECIAL PERK) ====================
    tryUseThermalShield(hazardType, hx, hy) {
      if (this.miner.invulnTimer > 0) {
        if (hazardType === 'LAVA' && this.inBounds(hx, hy) && this.terrain[hy][hx] === TILE.LAVA) {
          this.setTerrainTile(hx, hy, TILE.EMPTY);
        }
        return true;
      }
      if (this.miner.shields > 0) {
        this.miner.shields--;
        this.miner.invulnTimer = 1.35;
        if (hazardType === 'LAVA' && this.inBounds(hx, hy) && this.terrain[hy][hx] === TILE.LAVA) {
          this.setTerrainTile(hx, hy, TILE.EMPTY);
        }
        this.screenShake = Math.max(this.screenShake, 0.2);
        this.screenFlash = 0.4;
        this.spawnSparkleParticles(this.miner.x, this.miner.y, '#ffab00', 22);
        this.shockwaves.push({
          x: this.miner.x + 0.5,
          y: this.miner.y + 0.5,
          r: 0.15,
          maxR: 2.8,
          alpha: 1,
          color: '#ffab00'
        });
        this.addFloatingText(this.miner.x, this.miner.y, '🛡️ THERMAL SHIELD SAVED YOU!', '#ffab00');
        if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
        return true;
      }
      return false;
    }

    // ==================== WIN / LOSE STATES ====================
    killMiner(reason) {
      if (!this.miner.alive || this.miner.won) return;
      this.miner.alive = false;
      this.deathReason = reason || 'Your mining rig was destroyed.';
      this.screenShake = 0.35;
      this.screenFlash = 0.5;
      this.spawnSparkleParticles(this.miner.x, this.miner.y, '#ff2a54', 28);
      this.shockwaves.push({
        x: this.miner.x + 0.5,
        y: this.miner.y + 0.5,
        r: 0.2,
        maxR: 3.5,
        alpha: 1,
        color: '#ff2a54'
      });
      if (window.ArgonAudio) window.ArgonAudio.playDeath();
      if (this.onStateChange) this.onStateChange('LOST', this.deathReason);
    }

    winLevel() {
      if (!this.miner.alive || this.miner.won) return;
      this.miner.won = true;
      this.screenFlash = 0.5;
      this.spawnSparkleParticles(this.miner.x, this.miner.y, '#00e676', 32);
      this.shockwaves.push({
        x: this.miner.x + 0.5,
        y: this.miner.y + 0.5,
        r: 0.2,
        maxR: 5.0,
        alpha: 1,
        color: '#00e676'
      });
      if (window.ArgonAudio) window.ArgonAudio.playWin();
      if (this.onStateChange) this.onStateChange('WON');
    }

    // ==================== PARTICLES & VISUAL FX ====================
    pushParticle(p) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      this.particles.push(p);
    }

    spawnDirtParticles(x, y, dx, dy) {
      for (let i = 0; i < 10; i++) {
        const angle = Math.atan2(-dy, -dx) + (Math.random() - 0.5) * 1.8;
        const speed = 1.2 + Math.random() * 2.8;
        this.pushParticle({
          x: x + 0.5 + (Math.random() - 0.5) * 0.4,
          y: y + 0.5 + (Math.random() - 0.5) * 0.4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          gravity: 6.5,
          size: 0.07 + Math.random() * 0.08,
          life: 0.28 + Math.random() * 0.22,
          maxLife: 0.5,
          color: i % 2 === 0 ? '#b86f3c' : '#854a24'
        });
      }
    }

    spawnDustParticles(x, y, count = 5) {
      for (let i = 0; i < count; i++) {
        this.pushParticle({
          x: x + 0.2 + Math.random() * 0.6,
          y: y + 0.3 + Math.random() * 0.3,
          vx: (Math.random() - 0.5) * 1.1,
          vy: 0.3 + Math.random() * 1.2,
          gravity: 2.5,
          size: 0.06 + Math.random() * 0.06,
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45,
          color: '#cbd5e1'
        });
      }
    }

    spawnSparkleParticles(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 3.5;
        this.pushParticle({
          x: x + 0.5,
          y: y + 0.5,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          gravity: 1.5,
          size: 0.07 + Math.random() * 0.08,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          color
        });
      }
    }

    spawnLavaSplash(x, y) {
      this.spawnSparkleParticles(x, y, '#ff6d00', 8);
    }

    addFloatingText(x, y, text, color = '#00e5ff') {
      this.floatingTexts.push({
        x: x + 0.5,
        y: y + 0.2,
        text,
        color,
        life: 0.95,
        maxLife: 0.95
      });
    }

    updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.gravity || 0) * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= dt * 0.85;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.r += (sw.maxR - sw.r) * dt * 8;
        sw.alpha -= dt * 2.4;
        if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
      }
    }

    // ==================== LIVE SOFTLOCK DETECTOR (Tiberium Watch Anti-Softlock Pattern) ====================
    checkSoftlock() {
      if (!this.miner || !this.miner.alive || this.miner.won) {
        return this.softlockState;
      }

      const ENEMY_GEM_DROP = {
        WISP: 9,
        HUNTER: 1,
        CREEPER: 3,
        TESLA: 4,
        ANGLER: 5,
        WRAITH: 9,
        BOSS: 9
      };

      let hasExit = false;
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          if (this.terrain[y][x] === TILE.EXIT) {
            hasExit = true;
            break;
          }
        }
        if (hasExit) break;
      }

      let remainingPotential = 0;
      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (e.dead) continue;
        if (e.type === ENT_TYPE.GEM) {
          remainingPotential += 1;
        } else if (e.type === ENT_TYPE.BOSS) {
          remainingPotential += Math.max(0, (e.hp || 1) - 1) * 3 + 9;
        } else if (ENEMY_GEM_DROP[e.type]) {
          remainingPotential += ENEMY_GEM_DROP[e.type];
        }
      }

      const prevLocked = this.softlockState.softlocked;
      let nextLocked = false;
      let reason = null;

      if (!hasExit) {
        nextLocked = true;
        reason = 'EXIT_DESTROYED';
      } else if (!this.exitOpen && (this.gemsCollected + remainingPotential) < this.gemsRequired) {
        nextLocked = true;
        reason = 'INSUFFICIENT_GEMS';
      }

      this.softlockState = {
        softlocked: nextLocked,
        reason,
        remaining: remainingPotential
      };

      if (nextLocked && !prevLocked && this.onStateChange) {
        this.onStateChange('SOFTLOCK', reason);
      }
      return this.softlockState;
    }

    // ==================== P2P CO-OP 2ND MINER & SABOTAGE ====================
    enableCoopMiner(robotId = 'robot2') {
      const validId = ROBOT_SPECS[robotId] ? robotId : 'robot2';
      const spec = ROBOT_SPECS[validId];
      // Find a clean adjacent spawn tile near P1, falling back to P1's tile
      let sx = this.miner.x;
      let sy = this.miner.y;
      const candidates = [
        [this.miner.x + 1, this.miner.y],
        [this.miner.x - 1, this.miner.y],
        [this.miner.x, this.miner.y + 1],
        [this.miner.x, this.miner.y - 1]
      ];
      for (const [cx, cy] of candidates) {
        if (!this.inBounds(cx, cy)) continue;
        const t = this.terrain[cy][cx];
        if ((t === TILE.EMPTY || t === TILE.EARTH) && !this.getEntityAt(cx, cy)) {
          sx = cx;
          sy = cy;
          if (t === TILE.EARTH) this.setTerrainTile(cx, cy, TILE.EMPTY);
          break;
        }
      }

      this.coopMiner = {
        x: sx,
        y: sy,
        rx: sx,
        ry: sy,
        robotId: validId,
        dir: DIRS.LEFT,
        facingAngle: Math.PI,
        alive: true,
        moveCooldown: 0,
        isDrilling: 0,
        drillTargetX: sx,
        drillTargetY: sy,
        bombs: spec ? spec.startingBombs : 0,
        shields: spec ? spec.startingShields : 0,
        superCharges: 1
      };
      this.spawnSparkleParticles(sx, sy, spec ? spec.color : '#00e676', 18);
      return this.coopMiner;
    }

    disableCoopMiner() {
      this.coopMiner = null;
    }

    tryCoopAction(dirName, snapOnly = false) {
      const p2 = this.coopMiner;
      if (!p2 || !p2.alive || !this.miner.alive || this.miner.won) return false;
      if (p2.moveCooldown > 0) return false;

      const dir = DIRS[dirName];
      if (!dir) return false;

      p2.dir = dir;
      p2.facingAngle = dir.angle;

      const tx = p2.x + dir.dx;
      const ty = p2.y + dir.dy;
      if (!this.inBounds(tx, ty)) return false;

      const spec = ROBOT_SPECS[p2.robotId] || ROBOT_SPECS.robot2;
      const t = this.terrain[ty][tx];
      const ent = this.getEntityAt(tx, ty);

      if (t === TILE.ROCK || t === TILE.LAVA || t === TILE.LASER_R || t === TILE.LASER_L || t === TILE.LASER_U || t === TILE.LASER_D) {
        return false;
      }
      if (t === TILE.CRACKED && !spec.canDrillCracked) return false;
      if (t === TILE.EXIT && !this.exitOpen) return false;
      if (this.isFloorBarrierClosed(tx, ty)) return false;

      // Collect gem
      if (ent && ent.type === ENT_TYPE.GEM) {
        this.hasPlayerActed = true;
        this.collectGem(ent);
        if (!snapOnly) {
          p2.x = tx;
          p2.y = ty;
        }
        p2.moveCooldown = spec.stepTime;
        return true;
      }

      // Rotate Prism Mirror with Snap-Drill in Co-op
      if (ent && ent.type === ENT_TYPE.PRISM && snapOnly) {
        this.hasPlayerActed = true;
        ent.mirrorFlip = !ent.mirrorFlip;
        ent.userRotated = true;
        ent.targetRotation += Math.PI / 2;
        this.spawnSparkleParticles(tx, ty, '#00e5ff', 10);
        this.addFloatingText(tx, ty, '🔷 PRISM ROTATED 90°!', '#80d8ff');
        if (window.ArgonAudio) window.ArgonAudio.playSwitchToggle();
        p2.moveCooldown = spec.stepTime;
        return true;
      }

      // Push boulder / prism / nitro sideways
      if (ent && (ent.type === ENT_TYPE.BOULDER || ent.type === ENT_TYPE.PRISM || ent.type === ENT_TYPE.NITRO) && dir.dy === 0) {
        if (ent.state === 'FALLING') return false;
        const bx = tx + dir.dx;
        const by = ty;
        if (
          this.inBounds(bx, by) &&
          !this.isFloorBarrierClosed(bx, by) &&
          (this.terrain[by][bx] === TILE.EMPTY || this.terrain[by][bx] === TILE.LAVA) &&
          !this.getEntityAt(bx, by) &&
          !(this.miner.x === bx && this.miner.y === by)
        ) {
          this.hasPlayerActed = true;
          this.clearLavaAt(bx, by);
          ent.x = bx;
          ent.y = by;
          ent.state = 'RESTING';
          ent.wobbleTimer = 0;
          this.handlePushedObjectFloorTriggers(ent, dir.dx);
          if (!snapOnly) {
            p2.x = tx;
            p2.y = ty;
          }
          p2.moveCooldown = spec.pushTime;
          if (window.ArgonAudio) window.ArgonAudio.playPush();
          return true;
        }
        return false;
      }

      if (ent) return false;

      // Dig earth or cracked wall
      if (t === TILE.EARTH || (t === TILE.CRACKED && spec.canDrillCracked)) {
        this.hasPlayerActed = true;
        this.setTerrainTile(tx, ty, TILE.EMPTY);
        this.spawnDirtParticles(tx, ty, dir.dx, dir.dy);
        p2.isDrilling = 0.14;
        p2.drillTargetX = tx;
        p2.drillTargetY = ty;
        if (!snapOnly) {
          p2.x = tx;
          p2.y = ty;
        }
        p2.moveCooldown = spec.digTime;
        if (window.ArgonAudio) window.ArgonAudio.playDig(this.campaignBiome);
        return true;
      }

      // Pickup bomb or cryo
      if (t === TILE.CHARGE_PICKUP) {
        this.hasPlayerActed = true;
        this.setTerrainTile(tx, ty, TILE.EMPTY);
        this.miner.bombs = (this.miner.bombs || 0) + 1;
        this.playAbilityChime();
        if (!snapOnly) { p2.x = tx; p2.y = ty; }
        p2.moveCooldown = spec.stepTime;
        return true;
      }
      if (t === TILE.CRYO) {
        this.hasPlayerActed = true;
        this.triggerCryoCore(tx, ty);
        if (!snapOnly) { p2.x = tx; p2.y = ty; }
        p2.moveCooldown = spec.stepTime;
        return true;
      }

      // Walk into empty / open exit
      if (!snapOnly && (t === TILE.EMPTY || (t === TILE.EXIT && this.exitOpen))) {
        this.hasPlayerActed = true;
        p2.x = tx;
        p2.y = ty;
        p2.moveCooldown = spec.stepTime;
        // Bounce Mushroom Pad support for Co-op P2
        if (this.floor[ty][tx] === FLOOR.BOUNCE) {
          const bpx = tx + dir.dx;
          const bpy = ty + dir.dy;
          if (this.inBounds(bpx, bpy) && !this.isFloorBarrierClosed(bpx, bpy) && this.terrain[bpy][bpx] === TILE.EMPTY && !this.getEntityAt(bpx, bpy)) {
            p2.x = bpx;
            p2.y = bpy;
            this.shockwaves.push({ x: tx + 0.5, y: ty + 0.5, r: 0.1, maxR: 1.7, alpha: 1, color: '#00e676' });
          }
        }
        if (this.floor[p2.y][p2.x] === FLOOR.WARP) {
          const partner = this.findPartnerWarpPad(p2.x, p2.y);
          if (partner && !this.isFloorBarrierClosed(partner.x, partner.y) && !this.getEntityAt(partner.x, partner.y)) {
            p2.x = partner.x;
            p2.y = partner.y;
            p2.rx = partner.x;
            p2.ry = partner.y;
            this.shockwaves.push({ x: partner.x + 0.5, y: partner.y + 0.5, r: 0.1, maxR: 2.0, alpha: 1, color: '#d500f9' });
          }
        }
        if (this.terrain[p2.y][p2.x] === TILE.EXIT && this.exitOpen) {
          this.winLevel();
        }
        return true;
      }
      return false;
    }

    addNetPing(x, y, color = '#00e5ff', label = 'PING') {
      if (!this.netPings) this.netPings = [];
      this.netPings.push({ x, y, color, label, life: 3.0, maxLife: 3.0 });
      this.shockwaves.push({ x: x + 0.5, y: y + 0.5, r: 0.15, maxR: 2.6, alpha: 1, color });
    }

    triggerSabotageTremor() {
      let triggered = 0;
      for (let i = 0; i < this.entities.length && triggered < 3; i++) {
        const e = this.entities[i];
        if (!e.dead && e.type === ENT_TYPE.BOULDER && e.state === 'RESTING') {
          const dist = Math.abs(e.x - this.miner.x) + Math.abs(e.y - this.miner.y);
          if (dist <= 6) {
            e.state = 'WOBBLING';
            e.wobbleTimer = 0.05;
            triggered++;
          }
        }
      }
      this.screenShake = Math.max(this.screenShake, 0.45);
      this.addFloatingText(this.miner.x, Math.max(0, this.miner.y - 1), '⚡ RIVAL SEISMIC PULSE!', '#ffea00');
      if (window.ArgonAudio) window.ArgonAudio.playBoulderThud(0.8);
      return triggered;
    }

    getNetSnapshot() {
      return {
        c: this.cols,
        r: this.rows,
        b: this.campaignBiome,
        t: this.terrain.map(row => row.join('')),
        f: this.floor.map(row => row.map(cell => cell || '0').join('')),
        m: {
          x: this.miner.x, y: this.miner.y, id: this.miner.robotId,
          a: +this.miner.facingAngle.toFixed(2), al: this.miner.alive ? 1 : 0, w: this.miner.won ? 1 : 0,
          sh: this.miner.shields, bm: this.miner.bombs, su: this.miner.superCharges
        },
        p2: this.coopMiner ? {
          x: this.coopMiner.x, y: this.coopMiner.y, id: this.coopMiner.robotId,
          a: +this.coopMiner.facingAngle.toFixed(2), al: this.coopMiner.alive ? 1 : 0
        } : null,
        e: this.entities.filter(e => !e.dead).map(e => [
          e.id, e.type, e.x, e.y, e.state, +(e.rotation || 0).toFixed(2), e.hp || 1, e.maxHp || 1, e.mirrorFlip ? 1 : 0
        ]),
        g: this.gemsCollected,
        gr: this.gemsRequired,
        ex: this.exitOpen ? 1 : 0,
        gt: this.gatesOpen ? 1 : 0,
        ph: this.phaseSolid ? 1 : 0,
        cr: +(this.cryoFreezeTimer || 0).toFixed(2),
        et: +(this.elapsedTime || 0).toFixed(2),
        sl: this.softlockState && this.softlockState.softlocked ? this.softlockState.reason : null
      };
    }

    applyNetSnapshot(snap) {
      if (!snap || !snap.t) return;
      this.cols = snap.c;
      this.rows = snap.r;
      this.campaignBiome = snap.b || 1;
      for (let y = 0; y < snap.t.length; y++) {
        if (!this.terrain[y]) this.terrain[y] = [];
        const rowStr = snap.t[y];
        for (let x = 0; x < rowStr.length; x++) {
          if (this.terrain[y][x] !== rowStr[x]) {
            this.terrain[y][x] = rowStr[x];
            this.terrainVersion++;
          }
        }
      }
      if (snap.f) {
        for (let y = 0; y < snap.f.length; y++) {
          if (!this.floor[y]) this.floor[y] = [];
          const fStr = snap.f[y];
          for (let x = 0; x < fStr.length; x++) {
            this.floor[y][x] = fStr[x] === '0' ? 0 : fStr[x];
          }
        }
      }
      if (snap.m) {
        this.miner.x = snap.m.x;
        this.miner.y = snap.m.y;
        this.miner.robotId = snap.m.id;
        this.miner.facingAngle = snap.m.a;
        this.miner.alive = Boolean(snap.m.al);
        this.miner.won = Boolean(snap.m.w);
        this.miner.shields = snap.m.sh;
        this.miner.bombs = snap.m.bm;
        this.miner.superCharges = snap.m.su;
      }
      if (snap.p2) {
        if (!this.coopMiner) {
          this.coopMiner = {
            x: snap.p2.x, y: snap.p2.y, rx: snap.p2.x, ry: snap.p2.y,
            robotId: snap.p2.id, dir: DIRS.LEFT, facingAngle: snap.p2.a,
            alive: Boolean(snap.p2.al), moveCooldown: 0, isDrilling: 0
          };
        } else {
          this.coopMiner.x = snap.p2.x;
          this.coopMiner.y = snap.p2.y;
          this.coopMiner.robotId = snap.p2.id;
          this.coopMiner.facingAngle = snap.p2.a;
          this.coopMiner.alive = Boolean(snap.p2.al);
        }
      }
      // Reconcile entities smoothly by ID
      const byId = new Map();
      for (const existing of this.entities) byId.set(existing.id, existing);
      const nextEntities = [];
      for (const row of (snap.e || [])) {
        const [id, type, x, y, state, rot, hp, maxHp, mirrorFlip] = row;
        const prev = byId.get(id);
        if (prev) {
          prev.x = x;
          prev.y = y;
          prev.state = state;
          prev.targetRotation = rot;
          prev.hp = hp;
          prev.maxHp = maxHp;
          prev.mirrorFlip = Boolean(mirrorFlip);
          prev.dead = false;
          nextEntities.push(prev);
        } else {
          nextEntities.push({
            id, type, x, y, rx: x, ry: y, state,
            wobbleTimer: 0, fallTimer: 0, fallDistance: 0, rollDir: 0,
            rotation: rot, targetRotation: rot, mirrorFlip: Boolean(mirrorFlip),
            userRotated: false, stepCount: 0, phaseBlinkTimer: 0, dirIdx: 0,
            stepTimer: 0, laserHitTimer: 0, frozenTimer: 0,
            hp, maxHp, alerted: false, dead: false
          });
        }
      }
      this.entities = nextEntities;
      this.gemsCollected = snap.g;
      this.gemsRequired = snap.gr;
      this.exitOpen = Boolean(snap.ex);
      this.gatesOpen = Boolean(snap.gt);
      this.phaseSolid = Boolean(snap.ph);
      this.cryoFreezeTimer = snap.cr || 0;
      this.elapsedTime = snap.et || 0;
      this.softlockState = { softlocked: Boolean(snap.sl), reason: snap.sl || null, remaining: 0 };
      this.updateLasers(0, true);
    }
  }

  window.ArgonEngine = {
    TILE,
    FLOOR,
    ENT_TYPE,
    DIRS,
    ROBOT_SPECS,
    ArgonEngine
  };
})();
