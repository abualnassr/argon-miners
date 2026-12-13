// js/renderer.js — Full HD Sprite & Dynamic Lighting Canvas Renderer (28 HD Assets + 4 Bots + 7 Campaign Biomes)
(function () {
  const { TILE, FLOOR, ENT_TYPE } = window.ArgonEngine;

  const BIOME_PALETTES = {
    1: {
      bg: '#060912',
      pillar: 'rgba(20, 29, 47, 0.35)',
      earthBase: '#9e4e24',
      earthBand1: '#b86232',
      earthBand2: '#7d3816',
      earthPebble: '#632a0e',
      lipTop1: '#e0884d',
      lipTop2: '#c46c35',
      lipBot: '#4a1e0a',
      lipLeft: '#bf6832',
      lipRight: '#59250d'
    },
    2: {
      bg: '#060514',
      pillar: 'rgba(30, 27, 75, 0.38)',
      earthBase: '#1e3a5f',
      earthBand1: '#274c77',
      earthBand2: '#152945',
      earthPebble: '#0f1e36',
      lipTop1: '#38bdf8',
      lipTop2: '#0284c7',
      lipBot: '#091526',
      lipLeft: '#2b588a',
      lipRight: '#10223b'
    },
    3: {
      bg: '#0f0507',
      pillar: 'rgba(56, 18, 24, 0.36)',
      earthBase: '#5c2228',
      earthBand1: '#752c33',
      earthBand2: '#42161b',
      earthPebble: '#ff6d00',
      lipTop1: '#f97316',
      lipTop2: '#b91c1c',
      lipBot: '#290b0e',
      lipLeft: '#7f2d36',
      lipRight: '#331014'
    },
    4: {
      bg: '#040d0a',
      pillar: 'rgba(16, 56, 38, 0.36)',
      earthBase: '#1b4d3e',
      earthBand1: '#23634f',
      earthBand2: '#12362b',
      earthPebble: '#00e676',
      lipTop1: '#69f0ae',
      lipTop2: '#00c853',
      lipBot: '#091f18',
      lipLeft: '#29735c',
      lipRight: '#0d2b22'
    },
    5: {
      bg: '#0d0904',
      pillar: 'rgba(62, 43, 18, 0.36)',
      earthBase: '#6e471b',
      earthBand1: '#875822',
      earthBand2: '#4f3211',
      earthPebble: '#ffea00',
      lipTop1: '#ffd740',
      lipTop2: '#ffab00',
      lipBot: '#2b1a07',
      lipLeft: '#996528',
      lipRight: '#3d260c'
    },
    6: {
      bg: '#030b14',
      pillar: 'rgba(12, 45, 72, 0.38)',
      earthBase: '#0f4c5c',
      earthBand1: '#166478',
      earthBand2: '#093440',
      earthPebble: '#00e5ff',
      lipTop1: '#18ffff',
      lipTop2: '#00b0ff',
      lipBot: '#051d24',
      lipLeft: '#1c778f',
      lipRight: '#082830'
    },
    7: {
      bg: '#080312',
      pillar: 'rgba(46, 16, 82, 0.38)',
      earthBase: '#3b1d5e',
      earthBand1: '#4d267a',
      earthBand2: '#271140',
      earthPebble: '#ea80fc',
      lipTop1: '#e040fb',
      lipTop2: '#ffd740',
      lipBot: '#160826',
      lipLeft: '#5e3094',
      lipRight: '#1f0d33'
    }
  };

  class ArgonRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.tileSize = 48;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.time = 0;
      this.useSprites = true;
      this.selectedRobot = 'robot1'; // 'robot1' (Rusty), 'robot2' (Sparky), 'robot3' (Vulcan), 'robot4' (Aero)

      // Offscreen static terrain cache (background + pillars + grid + Earth/Rock tiles)
      this._terrainCache = document.createElement('canvas');
      this._terrainCacheCtx = this._terrainCache.getContext('2d');
      this._terrainCacheKey = '';
      this._lavaGrad = null;
      this._lavaGradTs = 0;
      this._lastCssW = 0;
      this._lastCssH = 0;
      this._lastDpr = 0;
      this.peekMode = false;
      this.shakeScale = 0.65; // Calm, subtle default shake (0 = Off, 0.65 = Subtle, 1.1 = Full)
      this._camOx = 0;
      this._camOy = 0;
      this._camScale = 1;

      // Re-render legend icons & invalidate terrain cache once async HTTP sprites finish loading
      if (window.ArgonAssets && typeof window.ArgonAssets.onReady === 'function') {
        window.ArgonAssets.onReady(() => {
          this._terrainCacheKey = '';
          this.renderLegendIcons();
        });
      }
    }

    fillRoundedRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, rad);
      } else {
        ctx.moveTo(x + rad, y);
        ctx.lineTo(x + w - rad, y);
        ctx.arcTo(x + w, y, x + w, y + rad, rad);
        ctx.lineTo(x + w, y + h - rad);
        ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
        ctx.lineTo(x + rad, y + h);
        ctx.arcTo(x, y + h, x, y + h - rad, rad);
        ctx.lineTo(x, y + rad);
        ctx.arcTo(x, y, x + rad, y, rad);
        ctx.closePath();
      }
      ctx.fill();
    }

    setRobot(robotKey) {
      const valid = ['robot1', 'robot2', 'robot3', 'robot4'];
      this.selectedRobot = valid.includes(robotKey) ? robotKey : 'robot1';
      this.renderLegendIcons();
      return this.selectedRobot;
    }

    cycleRobot() {
      const order = ['robot1', 'robot2', 'robot3', 'robot4'];
      const idx = order.indexOf(this.selectedRobot);
      this.selectedRobot = order[(idx + 1) % order.length];
      this.renderLegendIcons();
      return this.selectedRobot;
    }

    toggleArtMode() {
      return this.setArtMode(!this.useSprites);
    }

    setArtMode(useSprites) {
      this.useSprites = Boolean(useSprites);
      this._terrainCacheKey = '';
      this.renderLegendIcons();
      return this.useSprites;
    }

    getSprite(name) {
      if (!this.useSprites || !window.ArgonAssets || !window.ArgonAssets.images) return null;
      const img = window.ArgonAssets.images[name];
      return img && img.complete && img.naturalWidth > 0 ? img : null;
    }

    resizeToFit(cols, rows, availWidth, availHeight) {
      if (!cols || !rows || cols <= 0 || rows <= 0) return;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(160, availWidth);
      const h = Math.max(120, availHeight);

      // Strictly fit the grid within both available width and available height
      const rawTile = Math.floor(Math.min(w / cols, h / rows));
      let tile = Math.max(8, Math.min(72, rawTile));

      // Strict mathematical guarantee: the grid can NEVER overflow available height or width
      while (tile * rows > h && tile > 8) {
        tile--;
      }
      while (tile * cols > w && tile > 8) {
        tile--;
      }
      this.tileSize = tile;

      const cssW = this.tileSize * cols;
      const cssH = this.tileSize * rows;

      // Skip redundant GPU buffer reallocations when dimensions and DPR haven't changed
      if (cssW === this._lastCssW && cssH === this._lastCssH && this.dpr === this._lastDpr) {
        return;
      }
      this._lastCssW = cssW;
      this._lastCssH = cssH;
      this._lastDpr = this.dpr;
      this._terrainCacheKey = '';

      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
      this.canvas.width = Math.round(cssW * this.dpr);
      this.canvas.height = Math.round(cssH * this.dpr);
    }

    rebuildStaticTerrainCache(engine, ts, biome) {
      const cols = engine.cols;
      const rows = engine.rows;
      const w = Math.round(cols * ts * this.dpr);
      const h = Math.round(rows * ts * this.dpr);
      if (this._terrainCache.width !== w || this._terrainCache.height !== h) {
        this._terrainCache.width = w;
        this._terrainCache.height = h;
      }
      const c = this._terrainCacheCtx;
      c.save();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // 1. Deep Subterranean Cavern Backdrop (Rich vertical gradient + riveted mine struts + distant crystal veins)
      const bgGrad = c.createLinearGradient(0, 0, 0, rows * ts);
      bgGrad.addColorStop(0, biome.bg);
      bgGrad.addColorStop(0.55, '#090f1e');
      bgGrad.addColorStop(1, '#04070f');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, cols * ts, rows * ts);

      // Subtle mine support pillars with metallic rivets
      for (let x = 2; x < cols - 1; x += 4) {
        const px = x * ts + ts * 0.30;
        const pw = ts * 0.40;
        c.fillStyle = biome.pillar;
        c.fillRect(px, 0, pw, rows * ts);
        c.fillStyle = 'rgba(255, 255, 255, 0.04)';
        c.fillRect(px, 0, Math.max(1, pw * 0.14), rows * ts);
        c.fillStyle = 'rgba(0, 0, 0, 0.25)';
        c.fillRect(px + pw - Math.max(1, pw * 0.18), 0, Math.max(1, pw * 0.18), rows * ts);
      }

      // Subtle excavated stone brick grid
      c.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      c.lineWidth = 1;
      c.beginPath();
      for (let y = 0; y <= rows; y++) {
        c.moveTo(0, y * ts);
        c.lineTo(cols * ts, y * ts);
      }
      for (let x = 0; x <= cols; x++) {
        c.moveTo(x * ts, 0);
        c.lineTo(x * ts, rows * ts);
      }
      c.stroke();

      // Static Rock & Earth tiles
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const t = engine.terrain[y][x];
          if (t === TILE.EARTH) {
            this.drawEarthTile(c, x * ts, y * ts, ts, x, y, engine);
          } else if (t === TILE.ROCK) {
            this.drawRockTile(c, x * ts, y * ts, ts);
          }
        }
      }

      // 4-Neighbor Ambient Occlusion Cast Shadows onto excavated open tunnels (SteamWorld Dig 2 depth!)
      const isSolidWall = (gx, gy) => {
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return true;
        const tt = engine.terrain[gy][gx];
        return tt === TILE.EARTH || tt === TILE.ROCK || tt === TILE.CRACKED;
      };
      const aoDepth = Math.max(5, ts * 0.28);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (isSolidWall(x, y)) continue;
          const px = x * ts;
          const py = y * ts;
          if (isSolidWall(x, y - 1)) {
            const gTop = c.createLinearGradient(px, py, px, py + aoDepth * 1.25);
            gTop.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
            gTop.addColorStop(1, 'rgba(0, 0, 0, 0)');
            c.fillStyle = gTop;
            c.fillRect(px, py, ts, aoDepth * 1.25);
          }
          if (isSolidWall(x - 1, y)) {
            const gL = c.createLinearGradient(px, py, px + aoDepth, py);
            gL.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
            gL.addColorStop(1, 'rgba(0, 0, 0, 0)');
            c.fillStyle = gL;
            c.fillRect(px, py, aoDepth, ts);
          }
          if (isSolidWall(x + 1, y)) {
            const gR = c.createLinearGradient(px + ts, py, px + ts - aoDepth, py);
            gR.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
            gR.addColorStop(1, 'rgba(0, 0, 0, 0)');
            c.fillStyle = gR;
            c.fillRect(px + ts - aoDepth, py, aoDepth, ts);
          }
          if (isSolidWall(x, y + 1)) {
            const gB = c.createLinearGradient(px, py + ts, px, py + ts - aoDepth * 0.7);
            gB.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
            gB.addColorStop(1, 'rgba(0, 0, 0, 0)');
            c.fillStyle = gB;
            c.fillRect(px, py + ts - aoDepth * 0.7, ts, aoDepth * 0.7);
          }
        }
      }
      c.restore();
    }

    render(engine, dt, isEditor = false) {
      this.time += Math.max(0, dt);
      const ctx = this.ctx;
      const ts = this.tileSize;
      const cols = engine.cols;
      const rows = engine.rows;
      if (!cols || !rows) return;

      const biome = BIOME_PALETTES[engine.campaignBiome] || BIOME_PALETTES[1];

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Clear / fill un-shaken viewport first so screenShake never leaves stale border smears
      ctx.fillStyle = biome.bg;
      ctx.fillRect(0, 0, cols * ts, rows * ts);

      // World-space camera follow (mobile big-cavern zoom) + shake + directional recoil
      ctx.save();
      const canvasW = cols * ts;
      const canvasH = rows * ts;
      const isMobileBigGrid = !isEditor && !this.peekMode &&
        typeof document !== 'undefined' && document.body &&
        document.body.classList.contains('mobile-platform') &&
        ts < 25 && (cols >= 18 || rows >= 12);
      const targetScale = isMobileBigGrid ? Math.min(1.65, 26 / Math.max(10, ts)) : 1.0;
      this._camScale += (targetScale - this._camScale) * Math.min(1, (dt || 0.016) * 10);
      if (Math.abs(this._camScale - 1.0) < 0.005) this._camScale = 1.0;

      if (this._camScale > 1.005 && engine.miner) {
        const focusX = (engine.miner.rx + 0.5) * ts;
        const focusY = (engine.miner.ry + 0.5) * ts;
        const viewW = canvasW / this._camScale;
        const viewH = canvasH / this._camScale;
        const desiredOx = Math.max(0, Math.min(canvasW - viewW, focusX - viewW * 0.5));
        const desiredOy = Math.max(0, Math.min(canvasH - viewH, focusY - viewH * 0.5));
        const camLerp = Math.min(1, (dt || 0.016) * 9);
        this._camOx += (desiredOx - this._camOx) * camLerp;
        this._camOy += (desiredOy - this._camOy) * camLerp;
        ctx.scale(this._camScale, this._camScale);
        ctx.translate(-this._camOx, -this._camOy);
      } else {
        this._camOx = 0;
        this._camOy = 0;
      }

      if (!isEditor) {
        const shakeScale = this.shakeScale !== undefined ? this.shakeScale : 0.65;
        let sx = (engine.recoilX || 0) * ts * shakeScale;
        let sy = (engine.recoilY || 0) * ts * shakeScale;
        if (engine.screenShake > 0 && shakeScale > 0) {
          const mag = engine.screenShake * ts * 0.11 * shakeScale;
          sx += (Math.random() - 0.5) * 2 * mag;
          sy += (Math.random() - 0.5) * 2 * mag;
        }
        if (sx !== 0 || sy !== 0) ctx.translate(sx, sy);
      }

      // 1. Static Cavern Backdrop, Grid, Rock, Earth & Soft AO Shadows (cached offscreen!)
      const spritesReady = window.ArgonAssets && window.ArgonAssets.isReady ? window.ArgonAssets.isReady() : false;
      const cacheKey = `${cols}x${rows}:${ts}:${this.dpr}:${engine.campaignBiome}:${this.useSprites}:${spritesReady}:${engine.terrainVersion}`;
      if (this._terrainCacheKey !== cacheKey) {
        this.rebuildStaticTerrainCache(engine, ts, biome);
        this._terrainCacheKey = cacheKey;
      }
      ctx.drawImage(this._terrainCache, 0, 0, cols * ts, rows * ts);

      // 1b. Live Animated Biome Atmosphere & Excavated Rover Tread Trails
      if (!isEditor) {
        this.drawBiomeAtmosphere(ctx, engine, ts, biome);
        this.drawTreadMarks(ctx, engine, ts);
      }

      // 2. Floor Layer (Switches, Gates, Warp Pads, Bounce Pads, Geyser Bases & Phase Blocks)
      const geysers = [];
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const fl = engine.floor[y][x];
          if (fl === FLOOR.SWITCH) {
            this.drawSwitchTile(ctx, x * ts, y * ts, ts, engine.gatesOpen);
          } else if (fl === FLOOR.GATE) {
            this.drawGateTile(ctx, x * ts, y * ts, ts, engine.gatesOpen);
          } else if (fl === FLOOR.WARP) {
            this.drawWarpPadTile(ctx, x * ts, y * ts, ts);
          } else if (fl === FLOOR.BOUNCE) {
            this.drawBouncePadTile(ctx, x * ts, y * ts, ts);
          } else if (fl === FLOOR.GEYSER) {
            this.drawGeyserVentBase(ctx, x * ts, y * ts, ts);
            geysers.push({ x, y });
          } else if (fl === FLOOR.PHASE) {
            const isSolid = engine.phaseSolid && !engine.gatesOpen;
            this.drawPhaseBlockTile(ctx, x * ts, y * ts, ts, isSolid);
          }
        }
      }

      // 3. Dynamic / Interactive Terrain Layer (Cracked, Exit, Lava, Emitters, Pickups)
      const lavaProgress = Math.min(1, engine.lavaTimer / Math.max(0.1, engine.lavaSpeed));
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const t = engine.terrain[y][x];
          if (t === TILE.EMPTY || t === TILE.EARTH || t === TILE.ROCK) continue;
          const px = x * ts;
          const py = y * ts;

          if (t === TILE.CRACKED) {
            this.drawCrackedTile(ctx, px, py, ts);
          } else if (t === TILE.EXIT) {
            const rem = Math.max(0, engine.gemsRequired - engine.gemsCollected);
            this.drawExitTile(ctx, px, py, ts, engine.exitOpen, rem);
          } else if (t === TILE.LAVA) {
            this.drawLavaTile(ctx, px, py, ts, x, y, engine, lavaProgress, isEditor);
          } else if (engine.isLaserEmitter(t)) {
            this.drawLaserEmitter(ctx, px, py, ts, t);
          } else if (t === TILE.CHARGE_PICKUP) {
            this.drawChargePickup(ctx, px, py, ts);
          } else if (t === TILE.CRYO) {
            this.drawCryoOrb(ctx, px, py, ts);
          }
        }
      }

      // 3b. Geyser Upward Hydro-Streams (drawn above Lava so stream remains visible!)
      for (let i = 0; i < geysers.length; i++) {
        this.drawGeyserStream(ctx, geysers[i].x * ts, ts, geysers[i].x, geysers[i].y, engine);
      }

      // 4. Active Laser Beams
      this.drawLaserBeams(ctx, engine.laserBeams, ts);

      // 5. Placed Timed Seismic Bombs
      for (let i = 0; i < engine.placedBombs.length; i++) {
        const b = engine.placedBombs[i];
        this.drawPlacedBomb(ctx, b.x * ts, b.y * ts, ts, b.timer, b.maxTimer);
      }

      // 5b. High-Readability Tactical Telegraphs (Falling Boulder Danger Zones + Snap-Drill Reticle)
      if (!isEditor) {
        this.drawTacticalTelegraphs(ctx, engine, ts);
      }

      // 6. Dynamic Entities (with grounded contact shadows & falling motion trails!)
      for (let i = 0; i < engine.entities.length; i++) {
        const ent = engine.entities[i];
        if (ent.dead) continue;

        let wobX = 0;
        let wobY = 0;
        if (ent.state === 'WOBBLING' && !isEditor) {
          wobX = Math.sin(this.time * 58 + ent.id) * (ts * 0.075) + ent.rollDir * (ts * 0.08);
          wobY = Math.cos(this.time * 45 + ent.id) * (ts * 0.03);
        }

        const drawX = (isEditor ? ent.x : ent.rx) * ts + wobX;
        const drawY = (isEditor ? ent.y : ent.ry) * ts + wobY;

        // Grounded contact drop-shadow so every active object pops crisply off the cavern floor
        if (!isEditor) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
          ctx.beginPath();
          ctx.ellipse(drawX + ts * 0.5, drawY + ts * 0.86, ts * 0.34, ts * 0.11, 0, 0, Math.PI * 2);
          ctx.fill();

          if (ent.state === 'FALLING' && (ent.type === ENT_TYPE.BOULDER || ent.type === ENT_TYPE.NITRO)) {
            const trGrad = ctx.createLinearGradient(drawX, drawY - ts * 0.55, drawX, drawY + ts * 0.3);
            trGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
            trGrad.addColorStop(1, ent.type === ENT_TYPE.NITRO ? 'rgba(255, 82, 82, 0.28)' : 'rgba(203, 213, 225, 0.22)');
            ctx.fillStyle = trGrad;
            ctx.fillRect(drawX + ts * 0.18, drawY - ts * 0.5, ts * 0.64, ts * 0.72);
          }
        }

        if (ent.type === ENT_TYPE.BOULDER) {
          this.drawBoulder(ctx, drawX, drawY, ts, ent.rotation, ent.state === 'WOBBLING');
        } else if (ent.type === ENT_TYPE.GEM) {
          this.drawGem(ctx, drawX, drawY, ts, ent.id, ent.state === 'WOBBLING');
        } else if (ent.type === ENT_TYPE.NITRO) {
          this.drawNitro(ctx, drawX, drawY, ts, ent.state === 'WOBBLING' || ent.laserHitTimer > 0);
        } else if (ent.type === ENT_TYPE.PRISM) {
          this.drawPrism(ctx, drawX, drawY, ts, ent.mirrorFlip, ent.state === 'WOBBLING');
        } else if (ent.type === ENT_TYPE.WISP) {
          this.drawWisp(ctx, drawX, drawY, ts, ent.id, ent.frozenTimer > 0);
        } else if (ent.type === ENT_TYPE.HUNTER) {
          this.drawHunter(ctx, drawX, drawY, ts, ent.dirIdx, ent.alerted, ent.frozenTimer > 0);
        } else if (ent.type === ENT_TYPE.CREEPER) {
          this.drawCreeper(ctx, drawX, drawY, ts, ent.dirIdx, ent.frozenTimer > 0);
        } else if (ent.type === ENT_TYPE.TESLA) {
          this.drawTesla(ctx, drawX, drawY, ts, ent.dirIdx, ent.frozenTimer > 0);
        } else if (ent.type === ENT_TYPE.ANGLER) {
          this.drawAngler(ctx, drawX, drawY, ts, ent.dirIdx, ent.frozenTimer > 0);
        } else if (ent.type === ENT_TYPE.WRAITH) {
          this.drawWraith(ctx, drawX, drawY, ts, ent.id, ent.frozenTimer > 0);
        } else if (ent.type === ENT_TYPE.BOSS) {
          const curHp = ent.hp !== undefined ? ent.hp : 3;
          this.drawBoss(ctx, drawX, drawY, ts, ent.dirIdx, curHp, ent.maxHp || 3, ent.frozenTimer > 0);
        }
      }

      // 7a. Holographic Speedrun Ghost Rig (when racing personal best or shared #ghost= link)
      if (!isEditor && window.ArgonGhost && window.ArgonGhost.activeGhost) {
        this.drawGhostRig(ctx, engine, ts);
      }

      // 7. Robotic Miner Character
      if (engine.miner.alive || isEditor) {
        const mx = (isEditor ? engine.miner.x : engine.miner.rx) * ts;
        const my = (isEditor ? engine.miner.y : engine.miner.ry) * ts;
        this.drawMiner(ctx, mx, my, ts, engine.miner);
      }

      // 7b. Co-op 2nd Miner (P2P Co-op Excavation)
      if (!isEditor && engine.coopMiner && engine.coopMiner.alive) {
        const prevRobot = this.selectedRobot;
        this.selectedRobot = engine.coopMiner.robotId || 'robot2';
        const p2x = engine.coopMiner.rx * ts;
        const p2y = engine.coopMiner.ry * ts;
        this.drawMiner(ctx, p2x, p2y, ts, engine.coopMiner);
        this.selectedRobot = prevRobot;
        ctx.save();
        ctx.strokeStyle = '#00e676';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p2x + ts * 0.5, p2y + ts * 0.5, ts * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#00e676';
        ctx.font = `900 ${Math.max(9, Math.round(ts * 0.24))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('P2', p2x + ts * 0.5, p2y - 3);
        ctx.restore();
      }

      // 7c. P2P Tactical Cavern Pings
      if (!isEditor && engine.netPings && engine.netPings.length > 0) {
        for (const pg of engine.netPings) {
          const pulse = 0.55 + 0.35 * Math.sin(performance.now() * 0.012);
          ctx.save();
          ctx.strokeStyle = pg.color || '#00e5ff';
          ctx.globalAlpha = Math.min(1, pg.life);
          ctx.lineWidth = 2.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc((pg.x + 0.5) * ts, (pg.y + 0.5) * ts, ts * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 8. Headlamp Cone & Additive Point Lighting
      if (!isEditor) {
        this.drawLightingLayer(ctx, engine, ts);
      }

      // 9. Particles, Shockwaves & Floating Popups
      if (!isEditor) {
        this.drawEffects(ctx, engine, ts);
      }

      // End world-space screenShake transform
      ctx.restore();

      // 10. Un-shaken Screen Flash & Near-Miss Danger Vignette
      if (engine.screenFlash > 0 && !isEditor) {
        ctx.fillStyle = `rgba(255, 255, 255, ${engine.screenFlash * 0.35})`;
        ctx.fillRect(0, 0, cols * ts, rows * ts);
      }
      if (engine.nearMissTimer > 0 && !isEditor) {
        this.drawDangerVignette(ctx, cols * ts, rows * ts, engine.nearMissTimer);
      }

      // 10b. Live On-Canvas Argon Combo Meter (when comboCount >= 2)
      if (!isEditor && engine.comboCount >= 2 && engine.comboTimer > 0) {
        this.drawComboOverlay(ctx, cols * ts, engine.comboCount, engine.comboTimer / 3.3);
      }

      // 11. Un-shaken Floating Holographic Thumb Steering Joystick
      if (this.touchJoystick && this.touchJoystick.active) {
        this.drawFloatingThumbJoystick(ctx, this.touchJoystick);
      }

      ctx.restore();
    }

    drawDangerVignette(ctx, w, h, intensity) {
      const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      grad.addColorStop(0, 'rgba(255, 20, 60, 0)');
      grad.addColorStop(1, `rgba(255, 20, 60, ${Math.min(0.48, intensity * 0.5)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    drawFloatingThumbJoystick(ctx, joy) {
      const { x, y, currX, currY, dir, alpha } = joy;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(0.85, alpha !== undefined ? alpha : 0.7));

      // Outer holographic ring
      ctx.beginPath();
      ctx.arc(x, y, 40, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 10;
      ctx.stroke();

      // Clear shadowBlur before dashed ring & steering vector line (avoids CPU blur waste)
      ctx.shadowBlur = 0;

      // Outer dashed compass ticks
      ctx.beginPath();
      ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.setLineDash([4, 10]);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Connecting steering vector line
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(currX, currY);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Active Deflected Thumb Nub
      ctx.beginPath();
      ctx.arc(currX, currY, 17, 0, Math.PI * 2);
      const nubGrad = ctx.createRadialGradient(currX, currY, 2, currX, currY, 17);
      nubGrad.addColorStop(0, '#ffffff');
      nubGrad.addColorStop(0.4, '#00e5ff');
      nubGrad.addColorStop(1, 'rgba(0, 150, 255, 0.6)');
      ctx.fillStyle = nubGrad;
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Direction indicator arrow
      if (dir) {
        ctx.fillStyle = '#ffea00';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const arrow = { UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶' }[dir] || '';
        ctx.fillText(arrow, currX, currY - 24);
      }

      ctx.restore();
    }

    // ==================== HD TILES & TERRAIN ====================

    drawEarthTile(ctx, px, py, ts, gx, gy, engine) {
      const biome = BIOME_PALETTES[engine ? engine.campaignBiome : 1] || BIOME_PALETTES[1];

      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, ts, ts);
      ctx.clip();

      ctx.fillStyle = biome.earthBase;
      ctx.fillRect(px, py, ts, ts);

      ctx.fillStyle = biome.earthBand1;
      ctx.beginPath();
      const yOff1 = py + ts * 0.32;
      ctx.moveTo(px, yOff1 + Math.sin(gx * 1.6) * ts * 0.07);
      ctx.quadraticCurveTo(
        px + ts * 0.5,
        yOff1 + Math.sin((gx + 0.5) * 1.6) * ts * 0.09,
        px + ts,
        yOff1 + Math.sin((gx + 1) * 1.6) * ts * 0.07
      );
      ctx.lineTo(px + ts, yOff1 + ts * 0.24);
      ctx.lineTo(px, yOff1 + ts * 0.24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = biome.earthBand2;
      ctx.beginPath();
      const yOff2 = py + ts * 0.68;
      ctx.moveTo(px, yOff2 + Math.cos(gx * 1.4) * ts * 0.06);
      ctx.quadraticCurveTo(
        px + ts * 0.5,
        yOff2 + Math.cos((gx + 0.5) * 1.4) * ts * 0.08,
        px + ts,
        yOff2 + Math.cos((gx + 1) * 1.4) * ts * 0.06
      );
      ctx.lineTo(px + ts, py + ts);
      ctx.lineTo(px, py + ts);
      ctx.closePath();
      ctx.fill();

      const seed = (gx * 73856093) ^ (gy * 19349663);
      const r1 = (seed & 0xff) / 255;
      const r2 = ((seed >> 8) & 0xff) / 255;
      const r3 = ((seed >> 16) & 0xff) / 255;
      ctx.fillStyle = biome.earthPebble;
      this.fillRoundedRect(ctx, px + ts * (0.18 + r1 * 0.48), py + ts * (0.20 + r2 * 0.48), ts * 0.15, ts * 0.09, 2);
      if (r3 > 0.62) {
        ctx.fillStyle = biome.lipTop1;
        ctx.globalAlpha = 0.55;
        this.fillRoundedRect(ctx, px + ts * (0.16 + r2 * 0.55), py + ts * (0.18 + r1 * 0.55), ts * 0.09, ts * 0.09, 2);
        ctx.globalAlpha = 1;
      }

      const openUp = gy > 0 && engine && engine.terrain[gy - 1][gx] !== TILE.EARTH;
      const openDown = gy < (engine ? engine.rows - 1 : 0) && engine && engine.terrain[gy + 1][gx] !== TILE.EARTH;
      const openLeft = gx > 0 && engine && engine.terrain[gy][gx - 1] !== TILE.EARTH;
      const openRight = gx < (engine ? engine.cols - 1 : 0) && engine && engine.terrain[gy][gx + 1] !== TILE.EARTH;

      const lip = Math.max(3, ts * 0.13);
      if (openUp) {
        ctx.fillStyle = biome.lipTop1;
        ctx.fillRect(px, py, ts, lip);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(px, py, ts, Math.max(1.5, lip * 0.35));
        ctx.fillStyle = biome.lipTop2;
        ctx.fillRect(px, py + lip, ts, lip * 0.5);
      }
      if (openDown) {
        ctx.fillStyle = biome.lipBot;
        ctx.fillRect(px, py + ts - lip * 0.95, ts, lip * 0.95);
      }
      if (openLeft) {
        ctx.fillStyle = biome.lipLeft;
        ctx.fillRect(px, py, lip * 0.78, ts);
      }
      if (openRight) {
        ctx.fillStyle = biome.lipRight;
        ctx.fillRect(px + ts - lip * 0.78, py, lip * 0.78, ts);
      }
      const cr = Math.max(2, ts * 0.14);
      ctx.fillStyle = biome.bg;
      if (openUp && openLeft) { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cr, py); ctx.lineTo(px, py + cr); ctx.closePath(); ctx.fill(); }
      if (openUp && openRight) { ctx.beginPath(); ctx.moveTo(px + ts, py); ctx.lineTo(px + ts - cr, py); ctx.lineTo(px + ts, py + cr); ctx.closePath(); ctx.fill(); }
      if (openDown && openLeft) { ctx.beginPath(); ctx.moveTo(px, py + ts); ctx.lineTo(px + cr, py + ts); ctx.lineTo(px, py + ts - cr); ctx.closePath(); ctx.fill(); }
      if (openDown && openRight) { ctx.beginPath(); ctx.moveTo(px + ts, py + ts); ctx.lineTo(px + ts - cr, py + ts); ctx.lineTo(px + ts, py + ts - cr); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }

    drawRockTile(ctx, px, py, ts) {
      const rockImg = this.getSprite('rock');
      if (rockImg) {
        ctx.drawImage(rockImg, px, py, ts, ts);
        return;
      }

      ctx.fillStyle = '#111827';
      ctx.fillRect(px, py, ts, ts);
      const b = Math.max(2, ts * 0.08);
      ctx.fillStyle = '#2d3c54';
      ctx.fillRect(px + b, py + b, ts - b * 2, ts - b * 2);
    }

    drawCrackedTile(ctx, px, py, ts) {
      const crackedImg = this.getSprite('cracked');
      if (crackedImg) {
        ctx.drawImage(crackedImg, px, py, ts, ts);
        return;
      }

      this.drawRockTile(ctx, px, py, ts);
      ctx.strokeStyle = '#ff9100';
      ctx.lineWidth = Math.max(1.8, ts * 0.055);
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.18, py + ts * 0.2);
      ctx.lineTo(px + ts * 0.82, py + ts * 0.78);
      ctx.stroke();
    }

    drawSwitchTile(ctx, px, py, ts, active) {
      const swImg = this.getSprite('switch_plate');
      if (swImg) {
        ctx.drawImage(swImg, px + ts * 0.04, py + ts * 0.04, ts * 0.92, ts * 0.92);
        if (active) {
          ctx.strokeStyle = '#00e676';
          ctx.lineWidth = Math.max(2, ts * 0.06);
          ctx.strokeRect(px + ts * 0.12, py + ts * 0.12, ts * 0.76, ts * 0.76);
        }
        return;
      }

      const pad = ts * 0.14;
      ctx.fillStyle = active ? 'rgba(0, 230, 118, 0.25)' : 'rgba(255, 171, 0, 0.18)';
      ctx.fillRect(px + pad, py + pad, ts - pad * 2, ts - pad * 2);
    }

    drawWarpPadTile(ctx, px, py, ts) {
      const warpImg = this.getSprite('warp_pad');
      if (warpImg) {
        ctx.drawImage(warpImg, px + ts * 0.02, py + ts * 0.02, ts * 0.96, ts * 0.96);
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 7);
        ctx.strokeStyle = `rgba(213, 0, 249, ${0.55 * pulse})`;
        ctx.lineWidth = Math.max(1.5, ts * 0.045);
        ctx.beginPath();
        ctx.arc(px + ts * 0.5, py + ts * 0.5, ts * 0.32, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }

      ctx.strokeStyle = '#d500f9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px + ts * 0.5, py + ts * 0.5, ts * 0.36, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawCryoOrb(ctx, px, py, ts) {
      const cryoImg = this.getSprite('cryo_orb');
      const bob = Math.sin(this.time * 4.8) * (ts * 0.035);
      if (cryoImg) {
        ctx.drawImage(cryoImg, px + ts * 0.04, py + ts * 0.04 + bob, ts * 0.92, ts * 0.92);
        return;
      }

      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.arc(px + ts * 0.5, py + ts * 0.5 + bob, ts * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    drawBouncePadTile(ctx, px, py, ts) {
      const bounceImg = this.getSprite('mushroom_pad');
      const squish = Math.sin(this.time * 5.5) * 0.03;
      if (bounceImg) {
        ctx.drawImage(
          bounceImg,
          px + ts * (0.04 - squish),
          py + ts * (0.04 + squish),
          ts * (0.92 + squish * 2),
          ts * (0.92 - squish)
        );
        return;
      }

      ctx.fillStyle = '#00e676';
      ctx.beginPath();
      ctx.ellipse(px + ts * 0.5, py + ts * 0.6, ts * 0.38, ts * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawGeyserVentBase(ctx, px, py, ts) {
      const ventImg = this.getSprite('geyser_vent');
      if (ventImg) {
        ctx.drawImage(ventImg, px + ts * 0.02, py + ts * 0.02, ts * 0.96, ts * 0.96);
        return;
      }

      ctx.fillStyle = '#00b0ff';
      ctx.fillRect(px + ts * 0.15, py + ts * 0.65, ts * 0.7, ts * 0.3);
    }

    drawGeyserStream(ctx, px, ts, gx, gy, engine) {
      if (!engine) return;
      for (let step = 1; step <= 4; step++) {
        const ty = gy - step;
        if (!engine.inBounds(gx, ty)) break;
        const t = engine.terrain[ty][gx];
        if (t !== TILE.EMPTY && t !== TILE.LAVA && engine.floor[ty][gx] !== FLOOR.GEYSER) break;
        if (engine.isFloorBarrierClosed(gx, ty)) break;

        const sy = ty * ts;
        const alpha = 0.26 * (1 - step * 0.16);
        ctx.fillStyle = `rgba(0, 229, 255, ${alpha})`;
        ctx.fillRect(px + ts * 0.24, sy, ts * 0.52, ts);

        // Rising hydro-bubbles inside stream
        const bOff = (((this.time * 2.2 + step * 0.37) % 1) + 1) % 1 * ts;
        ctx.strokeStyle = 'rgba(128, 216, 255, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px + ts * (0.38 + 0.24 * Math.sin(this.time * 4 + step)), sy + ts - bOff, ts * 0.08, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawGeyserVentTile(ctx, px, py, ts, gx, gy, engine) {
      this.drawGeyserStream(ctx, px, ts, gx, gy, engine);
      this.drawGeyserVentBase(ctx, px, py, ts);
    }

    drawPhaseBlockTile(ctx, px, py, ts, isSolid) {
      const phaseImg = this.getSprite('phase_block');
      if (isSolid) {
        if (phaseImg) {
          ctx.drawImage(phaseImg, px + ts * 0.02, py + ts * 0.02, ts * 0.96, ts * 0.96);
          return;
        }
        ctx.fillStyle = '#7c4dff';
        ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.24;
        if (phaseImg) {
          ctx.drawImage(phaseImg, px + ts * 0.08, py + ts * 0.08, ts * 0.84, ts * 0.84);
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(224, 64, 251, 0.58)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.8;
        ctx.strokeRect(px + ts * 0.14, py + ts * 0.14, ts * 0.72, ts * 0.72);
        ctx.setLineDash([]);
      }
    }

    drawGateTile(ctx, px, py, ts, open) {
      if (!open) {
        const gateImg = this.getSprite('force_gate');
        if (gateImg) {
          ctx.drawImage(gateImg, px, py, ts, ts);
          return;
        }
      }

      ctx.fillStyle = '#334155';
      ctx.fillRect(px + ts * 0.12, py, ts * 0.76, ts * 0.15);
      ctx.fillRect(px + ts * 0.12, py + ts * 0.85, ts * 0.76, ts * 0.15);

      if (open) {
        ctx.fillStyle = '#00e676';
        ctx.fillRect(px + ts * 0.3, py + 2, ts * 0.4, ts * 0.08);
        ctx.fillRect(px + ts * 0.3, py + ts - 5, ts * 0.4, ts * 0.08);
        return;
      }

      ctx.strokeStyle = '#ffab00';
      ctx.lineWidth = Math.max(2, ts * 0.065);
      for (let i = 1; i <= 3; i++) {
        const bx = px + (ts * i) / 4;
        ctx.beginPath();
        ctx.moveTo(bx, py + ts * 0.12);
        ctx.lineTo(bx, py + ts * 0.88);
        ctx.stroke();
      }
    }

    drawExitTile(ctx, px, py, ts, isOpen, gemsRemaining) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;

      if (!isOpen) {
        const sealedImg = this.getSprite('exit_sealed');
        if (sealedImg) {
          ctx.drawImage(sealedImg, px, py, ts, ts);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
          ctx.strokeStyle = '#ff2a54';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
        }

        // Remaining gem count badge on center lock
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff2a54';
        ctx.lineWidth = Math.max(1.5, ts * 0.045);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(ts * 0.28)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${gemsRemaining}`, cx, cy + 1);
        ctx.restore();
      } else {
        const portalImg = this.getSprite('portal');
        if (portalImg) {
          ctx.drawImage(portalImg, px + ts * 0.02, py + ts * 0.02, ts * 0.96, ts * 0.96);
        } else {
          const grad = ctx.createRadialGradient(cx, cy, ts * 0.05, cx, cy, ts * 0.42);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.5, '#00e5ff');
          grad.addColorStop(1, '#00e676');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, ts * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawLavaTile(ctx, px, py, ts, gx, gy, engine, lavaProgress, isEditor) {
      if (!this._lavaGrad || this._lavaGradTs !== ts) {
        const g = ctx.createLinearGradient(0, 0, 0, ts);
        g.addColorStop(0, '#ff9100');
        g.addColorStop(0.35, '#ff5722');
        g.addColorStop(1, '#d50000');
        this._lavaGrad = g;
        this._lavaGradTs = ts;
      }
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = this._lavaGrad;
      ctx.fillRect(0, 0, ts, ts);
      ctx.restore();

      const openUp = gy > 0 && engine && engine.terrain[gy - 1][gx] !== TILE.LAVA;
      if (openUp) {
        ctx.fillStyle = '#ffd600';
        ctx.fillRect(px, py, ts, Math.max(3, ts * 0.1));
      }

      const wave = Math.sin(this.time * 4 + gx * 1.3 + gy * 0.9);
      ctx.fillStyle = '#ffab00';
      ctx.beginPath();
      ctx.arc(px + ts * (0.32 + wave * 0.08), py + ts * 0.42, ts * 0.18, 0, Math.PI * 2);
      ctx.arc(px + ts * (0.7 - wave * 0.08), py + ts * 0.68, ts * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(px + ts * (0.32 + wave * 0.08), py + ts * 0.4, ts * 0.07, 0, Math.PI * 2);
      ctx.fill();

      if (!isEditor && engine && lavaProgress > 0.35) {
        const reach = ((lavaProgress - 0.35) / 0.65) * (ts * 0.42);
        ctx.fillStyle = 'rgba(255, 109, 0, 0.8)';
        const dirs = [
          { dx: 0, dy: 1 },
          { dx: -1, dy: 0 },
          { dx: 1, dy: 0 },
          { dx: 0, dy: -1 }
        ];
        for (let i = 0; i < dirs.length; i++) {
          const nx = gx + dirs[i].dx;
          const ny = gy + dirs[i].dy;
          if (!engine.inBounds(nx, ny)) continue;
          if (engine.terrain[ny][nx] !== TILE.EMPTY) continue;
          if (engine.isFloorBarrierClosed(nx, ny)) continue;
          const ent = engine.getEntityAt(nx, ny);
          if (ent && engine.isHeavyObjectType(ent.type)) continue;

          const tx = px + ts * 0.5 + dirs[i].dx * (ts * 0.5 + reach * 0.5);
          const ty = py + ts * 0.5 + dirs[i].dy * (ts * 0.5 + reach * 0.5);
          ctx.beginPath();
          ctx.arc(tx, ty, ts * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawLaserEmitter(ctx, px, py, ts, type) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;

      let angle = 0;
      if (type === TILE.LASER_L) angle = Math.PI;
      else if (type === TILE.LASER_D) angle = Math.PI / 2;
      else if (type === TILE.LASER_U) angle = -Math.PI / 2;

      const turretImg = this.getSprite('laser_turret');
      if (turretImg) {
        this.drawRockTile(ctx, px, py, ts);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.drawImage(turretImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
        ctx.restore();
        return;
      }

      this.drawRockTile(ctx, px, py, ts);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = '#ff1744';
      ctx.beginPath();
      ctx.arc(ts * 0.22, 0, ts * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawLaserHalfSegment(ctx, px, py, ts, dx, dy, pulse) {
      // Draw from tile center (0.5, 0.5) toward edge in direction (dx, dy)
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      const half = ts * 0.5;
      const drawRect = (thickness, color) => {
        ctx.fillStyle = color;
        const t = ts * thickness;
        if (dx !== 0) {
          const sx = dx > 0 ? cx : px;
          ctx.fillRect(sx, cy - t * 0.5, half, t);
        } else {
          const sy = dy > 0 ? cy : py;
          ctx.fillRect(cx - t * 0.5, sy, t, half);
        }
      };
      drawRect(0.4, `rgba(255, 23, 68, ${0.38 * pulse})`);
      drawRect(0.16, '#ff1744');
      drawRect(0.06, '#ffffff');
    }

    drawLaserBeams(ctx, beams, ts) {
      if (!beams || beams.length === 0) return;
      ctx.save();
      const pulse = 0.8 + 0.2 * Math.sin(this.time * 30);

      for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        const px = b.x * ts;
        const py = b.y * ts;

        // Clean 90-degree bent beam inside Prism Mirrors (no overshoot!)
        if (b.isPrism && b.outDir) {
          this.drawLaserHalfSegment(ctx, px, py, ts, -b.dir.dx, -b.dir.dy, pulse);
          this.drawLaserHalfSegment(ctx, px, py, ts, b.outDir.dx, b.outDir.dy, pulse);
          continue;
        }

        const horiz = b.dir.dx !== 0;

        ctx.fillStyle = `rgba(255, 23, 68, ${0.38 * pulse})`;
        if (horiz) {
          ctx.fillRect(px, py + ts * 0.3, ts, ts * 0.4);
        } else {
          ctx.fillRect(px + ts * 0.3, py, ts * 0.4, ts);
        }

        ctx.fillStyle = '#ff1744';
        if (horiz) {
          ctx.fillRect(px, py + ts * 0.42, ts, ts * 0.16);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px, py + ts * 0.47, ts, ts * 0.06);
        } else {
          ctx.fillRect(px + ts * 0.42, py, ts * 0.16, ts);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + ts * 0.47, py, ts * 0.06, ts);
        }
      }
      ctx.restore();
    }

    drawChargePickup(ctx, px, py, ts) {
      const tntImg = this.getSprite('tnt');
      if (tntImg) {
        const bob = Math.sin(this.time * 5) * (ts * 0.03);
        ctx.drawImage(tntImg, px + ts * 0.06, py + ts * 0.06 + bob, ts * 0.88, ts * 0.88);
        return;
      }

      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      ctx.fillStyle = '#ffab00';
      this.fillRoundedRect(ctx, cx - ts * 0.24, cy - ts * 0.18, ts * 0.48, ts * 0.36, 4);
    }

    drawPlacedBomb(ctx, px, py, ts, timer, maxTimer) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      const tntImg = this.getSprite('tnt');
      if (tntImg) {
        ctx.drawImage(tntImg, px + ts * 0.04, py + ts * 0.04, ts * 0.92, ts * 0.92);
      } else {
        ctx.fillStyle = '#ff1744';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }

      // Countdown ring & number
      ctx.save();
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.42, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * timer) / maxTimer);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(ts * 0.32)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Math.ceil(timer).toString(), cx, cy + 1);
      ctx.restore();
    }

    // ==================== HD DYNAMIC ENTITIES & ROBOTIC MINERS ====================

    drawBoulder(ctx, px, py, ts, rotation, isWobbling) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      const r = ts * 0.44;

      ctx.save();
      ctx.translate(cx, cy);

      if (isWobbling) {
        this.drawWobbleWarning(ctx, r, ts);
      }

      ctx.rotate(rotation);

      const boulderImg = this.getSprite('boulder');
      if (boulderImg) {
        ctx.drawImage(boulderImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawWobbleWarning(ctx, r, ts) {
      ctx.save();
      ctx.strokeStyle = '#ff9100';
      ctx.lineWidth = Math.max(2, ts * 0.055);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.12, Math.PI * 0.85, Math.PI * 1.25);
      ctx.stroke();

      ctx.fillStyle = '#ff9100';
      [-0.35, -0.62, -0.89].forEach(ang => {
        ctx.save();
        ctx.rotate(ang);
        ctx.fillRect(r * 1.05, -ts * 0.035, ts * 0.16, ts * 0.07);
        ctx.restore();
      });
      ctx.restore();
    }

    drawGem(ctx, px, py, ts, id, isWobbling) {
      const cx = px + ts * 0.5;
      const bob = Math.sin(this.time * 4.2 + id) * (ts * 0.035);
      const cy = py + ts * 0.5 + bob;

      ctx.save();
      ctx.translate(cx, cy);

      if (isWobbling) {
        this.drawWobbleWarning(ctx, ts * 0.38, ts);
      }

      const gemImg = this.getSprite('gem');
      if (gemImg) {
        ctx.drawImage(gemImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        const r = ts * 0.36;
        ctx.fillStyle = '#00b0ff';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.88, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.88, 0);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    drawNitro(ctx, px, py, ts, isWobbling) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      if (isWobbling) {
        this.drawWobbleWarning(ctx, ts * 0.42, ts);
      }

      const nitroImg = this.getSprite('nitro');
      if (nitroImg) {
        ctx.drawImage(nitroImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        const w = ts * 0.66;
        const h = ts * 0.76;
        ctx.fillStyle = isWobbling ? '#ff6d00' : '#b71c1c';
        this.fillRoundedRect(ctx, -w / 2, -h / 2, w, h, ts * 0.12);
      }

      ctx.restore();
    }

    drawWisp(ctx, px, py, ts, id, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      const wispImg = this.getSprite('wisp');
      if (wispImg) {
        const pulseScale = isFrozen ? 0.95 : 0.94 + Math.sin(this.time * 6 + id) * 0.06;
        ctx.scale(pulseScale, pulseScale);
        ctx.drawImage(wispImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        const r = ts * 0.34;
        ctx.fillStyle = '#ea80fc';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
        ctx.strokeRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
      }

      ctx.restore();
    }

    drawHunter(ctx, px, py, ts, dirIdx, alerted, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      const hunterImg = this.getSprite('hunter');
      if (hunterImg) {
        const bob = isFrozen ? 0 : Math.sin(this.time * 16) * (ts * 0.03);
        ctx.translate(0, bob);
        if (dirIdx === 3) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(hunterImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);

        if (alerted && !isFrozen) {
          ctx.strokeStyle = 'rgba(255, 23, 68, 0.7)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ts * 0.14, -ts * 0.06, ts * (0.18 + 0.08 * Math.sin(this.time * 20)), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const r = ts * 0.36;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
        ctx.strokeRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
      }

      ctx.restore();
    }

    drawPrism(ctx, px, py, ts, mirrorFlip = false, isWobbling = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      if (isWobbling) {
        this.drawWobbleWarning(ctx, ts * 0.4, ts);
      }
      if (mirrorFlip) {
        ctx.scale(-1, 1);
      }

      const prismImg = this.getSprite('prism_mirror');
      if (prismImg) {
        ctx.drawImage(prismImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      }
      // Crisp 45-degree optical plane guide ('/' when !mirrorFlip, '\' when flipped) so bounce angle is always readable
      ctx.strokeStyle = 'rgba(128, 216, 255, 0.92)';
      ctx.lineWidth = Math.max(2, ts * 0.065);
      ctx.beginPath();
      ctx.moveTo(-ts * 0.30, ts * 0.30);
      ctx.lineTo(ts * 0.30, -ts * 0.30);
      ctx.stroke();
      ctx.restore();
    }

    drawCreeper(ctx, px, py, ts, dirIdx, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      const creeperImg = this.getSprite('spore_creeper');
      if (creeperImg) {
        const bob = isFrozen ? 0 : Math.sin(this.time * 12) * (ts * 0.03);
        ctx.translate(0, bob);
        if (dirIdx === 3) ctx.scale(-1, 1);
        ctx.drawImage(creeperImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        ctx.fillStyle = '#00e676';
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
        ctx.strokeRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
      }
      ctx.restore();
    }

    drawTesla(ctx, px, py, ts, dirIdx, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      // Electric top shield arc
      const arcPulse = 0.6 + 0.4 * Math.sin(this.time * 24);
      ctx.strokeStyle = `rgba(255, 234, 0, ${0.85 * arcPulse})`;
      ctx.lineWidth = Math.max(2, ts * 0.05);
      ctx.beginPath();
      ctx.arc(0, -ts * 0.06, ts * 0.42, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      const teslaImg = this.getSprite('tesla_bot');
      if (teslaImg) {
        if (dirIdx === 3) ctx.scale(-1, 1);
        ctx.drawImage(teslaImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        ctx.fillStyle = '#ffea00';
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
        ctx.strokeRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
      }
      ctx.restore();
    }

    drawAngler(ctx, px, py, ts, dirIdx, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      const anglerImg = this.getSprite('abyss_angler');
      if (anglerImg) {
        const bob = isFrozen ? 0 : Math.sin(this.time * 14) * (ts * 0.035);
        ctx.translate(0, bob);
        if (dirIdx === 3) ctx.scale(-1, 1);
        ctx.drawImage(anglerImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        ctx.fillStyle = '#00b0ff';
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
        ctx.strokeRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
      }
      ctx.restore();
    }

    drawWraith(ctx, px, py, ts, id, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;
      ctx.save();
      ctx.translate(cx, cy);

      const wraithImg = this.getSprite('void_phantom');
      if (wraithImg) {
        const bob = isFrozen ? 0 : Math.sin(this.time * 9 + id) * (ts * 0.045);
        ctx.translate(0, bob);
        ctx.drawImage(wraithImg, -ts * 0.48, -ts * 0.48, ts * 0.96, ts * 0.96);
      } else {
        ctx.fillStyle = '#e040fb';
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
        ctx.strokeRect(-ts * 0.38, -ts * 0.38, ts * 0.76, ts * 0.76);
      }
      ctx.restore();
    }

    drawBoss(ctx, px, py, ts, dirIdx, hp = 3, maxHp = 3, isFrozen = false) {
      const cx = px + ts * 0.5;
      const cy = py + ts * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      // Menacing crimson magma aura beneath the Core Emperor
      const pulse = 0.7 + 0.3 * Math.sin(this.time * 8);
      const aura = ctx.createRadialGradient(0, 0, ts * 0.1, 0, 0, ts * 0.64);
      aura.addColorStop(0, `rgba(255, 23, 68, ${0.42 * pulse})`);
      aura.addColorStop(1, 'rgba(255, 23, 68, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, ts * 0.64, 0, Math.PI * 2);
      ctx.fill();

      const bossImg = this.getSprite('boss_mech');
      if (bossImg) {
        const bob = isFrozen ? 0 : Math.sin(this.time * 10) * (ts * 0.035);
        ctx.save();
        ctx.translate(0, bob);
        if (dirIdx === 3) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(bossImg, -ts * 0.56, -ts * 0.56, ts * 1.12, ts * 1.12);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ff1744';
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.44, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isFrozen) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
        ctx.strokeStyle = '#80d8ff';
        ctx.lineWidth = 2;
        ctx.fillRect(-ts * 0.44, -ts * 0.44, ts * 0.88, ts * 0.88);
        ctx.strokeRect(-ts * 0.44, -ts * 0.44, ts * 0.88, ts * 0.88);
      }

      // Boss Armor Health Bar above head (scales cleanly for 3-HP and 5-HP bosses!)
      const barW = ts * 0.86;
      const barH = Math.max(4, ts * 0.11);
      const barY = -ts * 0.62;
      ctx.fillStyle = 'rgba(5, 7, 12, 0.88)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);
      const gap = 2;
      const pipW = Math.max(1, (barW - gap * Math.max(0, maxHp - 1)) / Math.max(1, maxHp));
      for (let i = 0; i < maxHp; i++) {
        ctx.fillStyle = i < hp ? '#ff1744' : 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(-barW / 2 + i * (pipW + gap), barY, pipW, barH);
      }

      ctx.restore();
    }

    drawMiner(ctx, px, py, ts, miner, overrideRobotKey = null) {
      const cx = px + ts * 0.5;
      const hoverBob = Math.sin(this.time * 7.5) * (ts * 0.03);
      const cy = py + ts * 0.5 + hoverBob;

      ctx.save();
      ctx.translate(cx, cy);

      // Grounded hover shadow beneath rig
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, ts * 0.40 - hoverBob, ts * 0.34, ts * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Elastic squash & stretch from movement/digging
      ctx.scale(miner.squashX || 1, miner.squashY || 1);

      // Glowing Cyan/Gold Repulsor Brace Arc when holding up weight overhead
      if (miner.holdingWeight) {
        const beamGrad = ctx.createLinearGradient(0, -ts * 0.15, 0, -ts * 0.72);
        beamGrad.addColorStop(0, 'rgba(255, 214, 0, 0.72)');
        beamGrad.addColorStop(1, 'rgba(0, 229, 255, 0.08)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-ts * 0.14, -ts * 0.18);
        ctx.lineTo(-ts * 0.38, -ts * 0.62);
        ctx.lineTo(ts * 0.38, -ts * 0.62);
        ctx.lineTo(ts * 0.14, -ts * 0.18);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#ffea00';
        ctx.lineWidth = Math.max(2, ts * 0.06);
        ctx.beginPath();
        ctx.ellipse(0, -ts * 0.44, ts * 0.28, ts * 0.08, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Electric plasma drill crescent flash while cutting earth/cracked rock
      if (miner.isDrilling > 0) {
        const ang = miner.facingAngle || 0;
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.9)';
        ctx.lineWidth = Math.max(2.5, ts * 0.07);
        ctx.beginPath();
        ctx.arc(ts * 0.38, 0, ts * 0.24, -0.9, 0.9);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = Math.max(1.5, ts * 0.035);
        ctx.beginPath();
        ctx.arc(ts * 0.42, 0, ts * 0.16, -0.65, 0.65);
        ctx.stroke();
        ctx.restore();
      }

      const rKey = overrideRobotKey || this.selectedRobot || 'robot1';
      const robotImg = this.getSprite(rKey);
      if (robotImg) {
        const angle = miner.facingAngle || 0;
        const facingLeft = Math.abs(angle - Math.PI) < 0.2;
        const drillMag = miner.isDrilling > 0 ? ts * 0.09 : 0;
        ctx.save();
        if (drillMag > 0) {
          ctx.translate(Math.cos(angle) * drillMag, Math.sin(angle) * drillMag);
        }
        if (facingLeft) {
          ctx.scale(-1, 1);
        } else if (Math.abs(angle) > 0.4) {
          ctx.rotate(angle * 0.22);
        }
        ctx.drawImage(robotImg, -ts * 0.50, -ts * 0.50, ts * 1.0, ts * 1.0);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ffab00';
        this.fillRoundedRect(ctx, -ts * 0.32, -ts * 0.26, ts * 0.64, ts * 0.52, ts * 0.14);
      }

      // Mk.II Mastery Prestige Aura (when unlocked in Rig Mastery Lab)
      if (window.ArgonMastery && window.ArgonMastery.isMk2Active(rKey)) {
        const mkPulse = 0.55 + 0.35 * Math.sin(this.time * 6.5);
        const mkCol = { robot1: '#ffd54f', robot2: '#00e5ff', robot3: '#ff6d00', robot4: '#ea80fc' }[rKey] || '#ffea00';
        ctx.save();
        ctx.strokeStyle = mkCol;
        ctx.globalAlpha = mkPulse * 0.72;
        ctx.lineWidth = Math.max(1.8, ts * 0.05);
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.44, this.time * 2.2, this.time * 2.2 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Vulcan's Thermal Shield Bubble Aura
      if (miner.shields > 0 || miner.invulnTimer > 0) {
        const pulse = 0.65 + 0.35 * Math.sin(this.time * (miner.invulnTimer > 0 ? 28 : 8));
        ctx.strokeStyle = miner.invulnTimer > 0 ? `rgba(255, 255, 255, ${pulse})` : `rgba(255, 171, 0, ${0.55 * pulse})`;
        ctx.lineWidth = Math.max(2, ts * 0.055);
        ctx.beginPath();
        ctx.arc(0, 0, ts * 0.48, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ==================== DYNAMIC HEADLAMP & POINT LIGHTING ====================
    drawLightingLayer(ctx, engine, ts) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (engine.miner.alive) {
        const mx = (engine.miner.rx + 0.5) * ts;
        const my = (engine.miner.ry + 0.5) * ts;

        const aura = ctx.createRadialGradient(mx, my, ts * 0.1, mx, my, ts * 2.5);
        aura.addColorStop(0, 'rgba(0, 229, 255, 0.18)');
        aura.addColorStop(0.5, 'rgba(0, 176, 255, 0.07)');
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(mx, my, ts * 2.5, 0, Math.PI * 2);
        ctx.fill();

        // True 2D Raycasted Headlamp Visibility Polygon (solid rock/earth physically casts crisp 2D shadows!)
        const angle = engine.miner.facingAngle || 0;
        const maxCells = 5.2;
        const beamLen = ts * maxCells;
        const halfCone = 0.50;
        const rayCount = 26;
        const startGx = engine.miner.rx + 0.5;
        const startGy = engine.miner.ry + 0.5;
        const stepSize = 0.12;

        const beamGrad = ctx.createRadialGradient(mx, my, ts * 0.12, mx, my, beamLen);
        beamGrad.addColorStop(0, 'rgba(255, 248, 214, 0.36)');
        beamGrad.addColorStop(0.45, 'rgba(255, 224, 145, 0.18)');
        beamGrad.addColorStop(0.85, 'rgba(0, 229, 255, 0.06)');
        beamGrad.addColorStop(1, 'rgba(0, 229, 255, 0)');

        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        for (let i = 0; i <= rayCount; i++) {
          const a = angle - halfCone + (i / rayCount) * (halfCone * 2);
          const dx = Math.cos(a);
          const dy = Math.sin(a);
          let dist = 0.25;
          while (dist < maxCells) {
            const gx = Math.floor(startGx + dx * dist);
            const gy = Math.floor(startGy + dy * dist);
            if (gx < 0 || gy < 0 || gx >= engine.cols || gy >= engine.rows) break;
            const cell = engine.terrain[gy][gx];
            if (cell === TILE.ROCK || cell === TILE.EARTH || cell === TILE.CRACKED) {
              dist += 0.16; // Let light softly graze the rock face before stopping!
              break;
            }
            dist += stepSize;
          }
          ctx.lineTo((startGx + dx * dist) * ts, (startGy + dy * dist) * ts);
        }
        ctx.closePath();
        ctx.fill();
      }

      for (let i = 0; i < engine.entities.length; i++) {
        const ent = engine.entities[i];
        if (ent.dead) continue;
        if (ent.type === ENT_TYPE.GEM || ent.type === ENT_TYPE.WISP) {
          const ex = (ent.rx + 0.5) * ts;
          const ey = (ent.ry + 0.5) * ts;
          const r = ts * 1.25;
          const g = ctx.createRadialGradient(ex, ey, ts * 0.05, ex, ey, r);
          if (ent.type === ENT_TYPE.GEM) {
            g.addColorStop(0, 'rgba(0, 229, 255, 0.20)');
            g.addColorStop(1, 'rgba(0, 229, 255, 0)');
          } else {
            g.addColorStop(0, 'rgba(213, 0, 249, 0.24)');
            g.addColorStop(1, 'rgba(213, 0, 249, 0)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ex, ey, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dynamic glow for Lava pools & Open Exit Portal
      for (let y = 0; y < engine.rows; y++) {
        for (let x = 0; x < engine.cols; x++) {
          const t = engine.terrain[y][x];
          if (t === TILE.LAVA) {
            const lx = (x + 0.5) * ts, ly = (y + 0.5) * ts;
            const lr = ts * 1.15;
            const lg = ctx.createRadialGradient(lx, ly, ts * 0.08, lx, ly, lr);
            lg.addColorStop(0, 'rgba(255, 109, 0, 0.24)');
            lg.addColorStop(1, 'rgba(255, 61, 0, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, ly, lr, 0, Math.PI * 2);
            ctx.fill();
          } else if (t === TILE.EXIT && engine.exitOpen) {
            const ex = (x + 0.5) * ts, ey = (y + 0.5) * ts;
            const pulse = 1.6 + 0.35 * Math.sin(this.time * 5.2);
            const eg = ctx.createRadialGradient(ex, ey, ts * 0.1, ex, ey, ts * pulse);
            eg.addColorStop(0, 'rgba(0, 230, 118, 0.42)');
            eg.addColorStop(0.55, 'rgba(0, 229, 255, 0.15)');
            eg.addColorStop(1, 'rgba(0, 230, 118, 0)');
            ctx.fillStyle = eg;
            ctx.beginPath();
            ctx.arc(ex, ey, ts * pulse, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }

    // ==================== ULTRA 2D ATMOSPHERE, TREADS, TELEGRAPHS & COMBO ====================
    drawBiomeAtmosphere(ctx, engine, ts, biome) {
      const w = engine.cols * ts;
      const h = engine.rows * ts;
      const bId = engine.campaignBiome || 1;
      const col = {
        1: '#ffd54f', 2: '#7dd3fc', 3: '#ff6d00', 4: '#69f0ae',
        5: '#ffea00', 6: '#18ffff', 7: '#ea80fc'
      }[bId] || '#00e5ff';

      ctx.save();
      if (bId === 6) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
          const rx = ((i + 0.5) / 4) * w + Math.sin(this.time * 0.7 + i * 2) * ts * 0.9;
          const rg = ctx.createLinearGradient(rx, 0, rx + ts, h);
          rg.addColorStop(0, 'rgba(24, 255, 255, 0.08)');
          rg.addColorStop(1, 'rgba(24, 255, 255, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(rx - ts * 0.6, 0);
          ctx.lineTo(rx + ts * 0.6, 0);
          ctx.lineTo(rx + ts * 1.9, h);
          ctx.lineTo(rx + ts * 0.2, h);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.fillStyle = col;
      for (let i = 0; i < 24; i++) {
        const seed = i * 97.31;
        const speedY = bId === 3 || bId === 6 ? -14 - (i % 5) * 4 : 6 + (i % 4) * 3;
        const x = ((seed * 37.7 + Math.sin(this.time * 0.8 + i) * 18) % w + w) % w;
        const y = ((seed * 53.1 + this.time * speedY) % h + h) % h;
        const gx = Math.floor(x / ts);
        const gy = Math.floor(y / ts);
        if (gx >= 0 && gy >= 0 && gx < engine.cols && gy < engine.rows && engine.terrain[gy][gx] === TILE.EMPTY) {
          ctx.globalAlpha = 0.22 + 0.18 * Math.sin(this.time * 2.5 + i);
          ctx.beginPath();
          ctx.arc(x, y, Math.max(1.2, ts * 0.042), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawTreadMarks(ctx, engine, ts) {
      if (!engine.treadMarks || engine.treadMarks.length === 0) return;
      ctx.save();
      for (let i = 0; i < engine.treadMarks.length; i++) {
        const tm = engine.treadMarks[i];
        const a = Math.max(0, tm.life / (tm.maxLife || 7.5)) * 0.16;
        ctx.fillStyle = `rgba(0, 229, 255, ${a})`;
        const px = tm.x * ts + ts * 0.28;
        const py = tm.y * ts + ts * 0.34;
        ctx.fillRect(px, py, ts * 0.44, ts * 0.08);
        ctx.fillRect(px, py + ts * 0.24, ts * 0.44, ts * 0.08);
      }
      ctx.restore();
    }

    drawTacticalTelegraphs(ctx, engine, ts) {
      ctx.save();
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 18);
      for (let i = 0; i < engine.entities.length; i++) {
        const e = engine.entities[i];
        if (e.dead) continue;
        if ((e.state === 'WOBBLING' || e.state === 'FALLING') && (e.type === ENT_TYPE.BOULDER || e.type === ENT_TYPE.NITRO)) {
          let endY = e.y + 1;
          while (
            endY < engine.rows &&
            (engine.terrain[endY][e.x] === TILE.EMPTY || engine.terrain[endY][e.x] === TILE.LAVA) &&
            !engine.isFloorBarrierClosed(e.x, endY)
          ) {
            const blocker = engine.getEntityAt(e.x, endY);
            if (blocker && blocker.id !== e.id && blocker.type !== ENT_TYPE.GEM) break;
            endY++;
          }
          const span = endY - (e.y + 1);
          if (span > 0) {
            const col = e.type === ENT_TYPE.NITRO ? `rgba(255, 42, 84, ${0.18 * pulse})` : `rgba(255, 171, 0, ${0.15 * pulse})`;
            ctx.fillStyle = col;
            ctx.fillRect(e.x * ts + ts * 0.14, (e.y + 1) * ts, ts * 0.72, span * ts);
            ctx.strokeStyle = e.type === ENT_TYPE.NITRO ? `rgba(255, 82, 82, ${0.75 * pulse})` : `rgba(255, 214, 0, ${0.65 * pulse})`;
            ctx.lineWidth = Math.max(1.5, ts * 0.05);
            const by = endY * ts - ts * 0.14;
            ctx.beginPath();
            ctx.moveTo(e.x * ts + ts * 0.2, by);
            ctx.lineTo(e.x * ts + ts * 0.8, by);
            ctx.stroke();
          }
        }
      }

      const mobileSnapActive = Boolean(
        window.game &&
        window.game.mobileControls &&
        window.game.mobileControls.provider &&
        (window.game.mobileControls.provider.snapHeld || window.game.mobileControls.provider.snapArmed)
      );
      const isSnapActive = Boolean((window.game && window.game.snapHeld) || mobileSnapActive);
      if (isSnapActive && engine.miner && engine.miner.alive && engine.miner.dir) {
        const tx = engine.miner.x + engine.miner.dir.dx;
        const ty = engine.miner.y + engine.miner.dir.dy;
        if (engine.inBounds(tx, ty)) {
          const px = tx * ts, py = ty * ts, pad = ts * 0.1, arm = ts * 0.22;
          ctx.strokeStyle = `rgba(0, 229, 255, ${0.75 + 0.25 * pulse})`;
          ctx.lineWidth = Math.max(2, ts * 0.06);
          ctx.beginPath();
          ctx.moveTo(px + pad, py + pad + arm); ctx.lineTo(px + pad, py + pad); ctx.lineTo(px + pad + arm, py + pad);
          ctx.moveTo(px + ts - pad - arm, py + pad); ctx.lineTo(px + ts - pad, py + pad); ctx.lineTo(px + ts - pad, py + pad + arm);
          ctx.moveTo(px + pad, py + ts - pad - arm); ctx.lineTo(px + pad, py + ts - pad); ctx.lineTo(px + pad + arm, py + ts - pad);
          ctx.moveTo(px + ts - pad - arm, py + ts - pad); ctx.lineTo(px + ts - pad, py + ts - pad); ctx.lineTo(px + ts - pad, py + ts - pad - arm);
          ctx.stroke();
        }
        // Show extended Tractor Pull beam preview when active rig has tractorRange >= 2 (Aero or Flux Magnet!)
        const spec = engine.getRobotSpec ? engine.getRobotSpec() : null;
        if (spec && spec.tractorRange >= 2) {
          let reach = 1;
          for (let d = 2; d <= spec.tractorRange; d++) {
            const gx = engine.miner.x + engine.miner.dir.dx * d;
            const gy = engine.miner.y + engine.miner.dir.dy * d;
            if (!engine.inBounds(gx, gy) || engine.isFloorBarrierClosed(gx, gy)) break;
            const cell = engine.terrain[gy][gx];
            reach = d;
            if (cell !== TILE.EMPTY && cell !== TILE.LAVA) break;
          }
          if (reach >= 2) {
            ctx.save();
            ctx.strokeStyle = `rgba(0, 229, 255, ${0.55 + 0.35 * pulse})`;
            ctx.lineWidth = Math.max(2, ts * 0.055);
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo((engine.miner.x + 0.5) * ts, (engine.miner.y + 0.5) * ts);
            ctx.lineTo((engine.miner.x + engine.miner.dir.dx * reach + 0.5) * ts, (engine.miner.y + engine.miner.dir.dy * reach + 0.5) * ts);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    drawComboOverlay(ctx, canvasW, comboCount, ratio) {
      ctx.save();
      const boxW = 132;
      const boxH = 34;
      const x = canvasW - boxW - 10;
      const y = 10;
      ctx.fillStyle = 'rgba(12, 18, 34, 0.86)';
      this.fillRoundedRect(ctx, x, y, boxW, boxH, 9);
      ctx.strokeStyle = comboCount >= 4 ? '#ffea00' : '#00e5ff';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + 0.5, y + 0.5, boxW - 1, boxH - 1);

      ctx.fillStyle = comboCount >= 4 ? '#ffea00' : '#69f0ae';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🔥 ×${comboCount} COMBO`, x + boxW / 2, y + 13);

      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 10, y + 25, boxW - 20, 4);
      ctx.fillStyle = comboCount >= 4 ? '#ffea00' : '#00e5ff';
      ctx.fillRect(x + 10, y + 25, Math.max(0, (boxW - 20) * ratio), 4);
      ctx.restore();
    }

    drawGhostRig(ctx, engine, ts) {
      const sample = window.ArgonGhost.sampleAt(engine.elapsedTime);
      if (!sample) return;
      const gx = sample.x * ts;
      const gy = sample.y * ts;
      ctx.save();
      ctx.globalAlpha = 0.46 + 0.12 * Math.sin(this.time * 8);
      const rKey = sample.robotId || 'robot1';
      const img = this.getSprite(rKey);
      if (img) {
        ctx.drawImage(img, gx, gy, ts, ts);
      } else {
        ctx.fillStyle = '#00e5ff';
        this.fillRoundedRect(ctx, gx + ts * 0.2, gy + ts * 0.2, ts * 0.6, ts * 0.6, ts * 0.15);
      }
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(gx + ts * 0.5, gy + ts * 0.5, ts * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#67e8f9';
      ctx.font = `900 ${Math.max(8, Math.round(ts * 0.22))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('👻 GHOST', gx + ts * 0.5, gy - 3);
      ctx.restore();
    }

    drawEffects(ctx, engine, ts) {
      if (engine.shockwaves.length > 0) {
        ctx.save();
        ctx.lineWidth = Math.max(2, ts * 0.08);
        for (let i = 0; i < engine.shockwaves.length; i++) {
          const sw = engine.shockwaves[i];
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = Math.max(0, sw.alpha);
          ctx.beginPath();
          ctx.arc(sw.x * ts, sw.y * ts, sw.r * ts, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (engine.particles.length > 0) {
        ctx.save();
        for (let i = 0; i < engine.particles.length; i++) {
          const p = engine.particles[i];
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.beginPath();
          ctx.arc(p.x * ts, p.y * ts, p.size * ts, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (engine.floatingTexts.length > 0) {
        ctx.save();
        ctx.font = `900 ${Math.max(11, Math.round(ts * 0.3))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < engine.floatingTexts.length; i++) {
          const ft = engine.floatingTexts[i];
          ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
          ctx.fillStyle = '#05070c';
          ctx.fillText(ft.text, ft.x * ts + 1, ft.y * ts + 1);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x * ts, ft.y * ts);
        }
        ctx.restore();
      }
    }

    // ==================== RENDER FIELD GUIDE & ROBOT PORTRAIT ICONS ====================
    renderLegendIcons() {
      const canvases = document.querySelectorAll('.legend-canvas-icon');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvases.forEach(c => {
        const type = c.getAttribute('data-preview');
        const baseW = Number(c.getAttribute('data-base-w')) || c.width || 48;
        const baseH = Number(c.getAttribute('data-base-h')) || c.height || 48;
        if (!c.getAttribute('data-base-w')) {
          c.setAttribute('data-base-w', String(baseW));
          c.setAttribute('data-base-h', String(baseH));
        }
        const targetW = Math.round(baseW * dpr);
        const targetH = Math.round(baseH * dpr);
        if (c.width !== targetW || c.height !== targetH) {
          c.width = targetW;
          c.height = targetH;
        }
        const ctx = c.getContext('2d');
        const ts = 40;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, baseW, baseH);
        ctx.translate((baseW - ts) / 2, (baseH - ts) / 2);

        switch (type) {
          case 'MINER':
            this.drawMiner(ctx, 0, 0, ts, { facingAngle: 0, holdingWeight: true, isDrilling: 0 });
            break;
          case 'ROBOT1':
            this.drawMiner(ctx, 0, 0, ts, { facingAngle: 0, holdingWeight: false, isDrilling: 0 }, 'robot1');
            break;
          case 'ROBOT2':
            this.drawMiner(ctx, 0, 0, ts, { facingAngle: 0, holdingWeight: false, isDrilling: 0 }, 'robot2');
            break;
          case 'ROBOT3':
            this.drawMiner(ctx, 0, 0, ts, { facingAngle: 0, holdingWeight: false, isDrilling: 0, shields: 1 }, 'robot3');
            break;
          case 'ROBOT4':
            this.drawMiner(ctx, 0, 0, ts, { facingAngle: 0, holdingWeight: false, isDrilling: 0 }, 'robot4');
            break;
          case 'BOULDER':
            this.drawBoulder(ctx, 0, 0, ts, 0.2, true);
            break;
          case 'GEM':
            this.drawGem(ctx, 0, 0, ts, 1, false);
            break;
          case 'LAVA':
            this.drawLavaTile(ctx, 0, 0, ts, 0, 0, null, 0, true);
            break;
          case 'LASER':
            this.drawLaserEmitter(ctx, 0, 0, ts, TILE.LASER_R);
            break;
          case 'WISP':
            this.drawWisp(ctx, 0, 0, ts, 1);
            break;
          case 'HUNTER':
            this.drawHunter(ctx, 0, 0, ts, 1, true);
            break;
          case 'NITRO':
            this.drawNitro(ctx, 0, 0, ts, false);
            break;
          case 'WARP':
            this.drawWarpPadTile(ctx, 0, 0, ts);
            break;
          case 'CRYO':
            this.drawCryoOrb(ctx, 0, 0, ts);
            break;
          case 'CRACKED':
            this.drawCrackedTile(ctx, 0, 0, ts);
            break;
          case 'CHARGE':
            this.drawChargePickup(ctx, 0, 0, ts);
            break;
          case 'SWITCH':
            this.drawSwitchTile(ctx, 0, 0, ts, true);
            break;
          case 'BOUNCE':
            this.drawBouncePadTile(ctx, 0, 0, ts);
            break;
          case 'PRISM':
            this.drawPrism(ctx, 0, 0, ts, false, false);
            break;
          case 'GEYSER':
            this.drawGeyserVentTile(ctx, 0, 0, ts, 0, 0, null);
            break;
          case 'PHASE':
            this.drawPhaseBlockTile(ctx, 0, 0, ts, true);
            break;
          case 'CREEPER':
            this.drawCreeper(ctx, 0, 0, ts, 1, false);
            break;
          case 'TESLA':
            this.drawTesla(ctx, 0, 0, ts, 1, false);
            break;
          case 'ANGLER':
            this.drawAngler(ctx, 0, 0, ts, 1, false);
            break;
          case 'WRAITH':
            this.drawWraith(ctx, 0, 0, ts, 1, false);
            break;
          case 'BOSS':
            this.drawBoss(ctx, 0, 0, ts, 2, 3, 3, false);
            break;
        }
        ctx.restore();
      });
    }
  }

  window.ArgonRenderer = ArgonRenderer;
})();
