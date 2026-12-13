// js/main.js — Main Application Controller, Input Manager & Responsive Loop
(function () {
  const PROGRESS_KEY = 'argon_miners_progress_v1';
  const STARS_KEY = 'argon_miners_stars_v1';
  const OVERLAY_IDS = [
    'title-overlay',
    'levels-overlay',
    'share-overlay',
    'settings-overlay',
    'achievements-overlay',
    'p2p-overlay',
    'upgrade-draft-overlay',
    'endless-setup-overlay',
    'mastery-overlay',
    'leaderboard-overlay',
    'guide-overlay'
  ];

  function safeParseObject(raw) {
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  class ArgonGameApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.fxCanvas = document.getElementById('game-canvas-fx');
      this.engine = new window.ArgonEngine.ArgonEngine();
      this.renderer = new window.ArgonRenderer(this.canvas);
      this.postfx = (window.ArgonPostFX2D && this.fxCanvas)
        ? new window.ArgonPostFX2D(this.canvas, this.fxCanvas)
        : null;
      this.renderMode = 'sprites'; // 'sprites' (Ultra 2D) | 'vector'
      this.net = window.ArgonNet ? window.ArgonNet.instance : null;
      this.endless = window.ArgonEndless ? window.ArgonEndless.instance : null;
      this._prevExitOpen = false;
      this._prevShields = 0;
      this._pendingSharedGhost = null;
      this._lastGhostResult = null;
      this._audioIntensityTimer = 0;
      this._selectedMutators = new Set();
      this._deferredInstallPrompt = null;
      this._lbMode = 'daily';
      this.kbBuffer = null; // 110ms desktop keyboard turn buffer (Celeste-style responsiveness)
      this.editor = new window.ArgonEditor(this);

      this.currentLevelIndex = 0;
      this.currentLevelObj = null;
      this.selectedCampaignId = 1;
      this.lastCampaignMusicId = null;
      this.userPinnedTrack = false;
      this.completedLevels = this.loadProgress();
      this.levelStars = this.loadStars();

      // Input state (PC Keyboard — kept completely isolated from mobile touch controls)
      this.heldDirs = []; // Stack of held directions: 'UP', 'DOWN', 'LEFT', 'RIGHT'
      this.snapHeld = false;
      this.mobileControls = null;

      // Toast & achievement queue state
      this._toastTimer = null;
      this.achievementQueue = [];
      this._showingAchievement = false;

      // Haptic tracking across frames
      this._prevGemsCollected = 0;
      this._prevScreenShake = 0;

      // Cached HUD elements & dirty tracking
      this.hud = {};
      this._hudCache = {};

      this.settings = {
        musicVolume: 75,
        sfxVolume: 85,
        floatingJoystick: true,
        haptics: true,
        controlMode: 'swipe',
        dpadPosition: 'left',
        selectedRobot: 'robot1',
        artMode: 'sprites',
        evaVoice: true,
        postFx: true,
        screenShake: 'subtle'
      };
      this.loadAppSettings();
      if (this.settings.artMode === '3d') {
        this.settings.artMode = 'sprites';
      }
      if (this.settings.dpadPosition === 'hidden') {
        this.settings.controlMode = 'swipe';
        this.settings.dpadPosition = 'left';
      }
      if (this.settings.controlMode !== 'pad' && this.settings.controlMode !== 'swipe') {
        this.settings.controlMode = 'swipe';
      }
      this.achievements = this.loadAchievements();

      this.lastFrameTime = performance.now();

      this.engine.onStateChange = (state, reason) => {
        this.handleEngineStateChange(state, reason);
      };

      this.cacheHudRefs();
      this.initControls();
      if (window.ArgonMobileControls && typeof window.ArgonMobileControls.MobileControlsController === 'function') {
        this.mobileControls = new window.ArgonMobileControls.MobileControlsController(this, {
          controlMode: this.settings.controlMode,
          enableHaptics: this.settings.haptics,
          floatingJoystick: this.settings.floatingJoystick,
          dpadPosition: this.settings.dpadPosition
        });
      }
      this.initUI();
      this.initV2Systems();
      this.syncPersistedPreferences();
      this.updateRobotCardsState();
      this.updateTitlePlayButton();
      this.setRenderMode(this.settings.artMode || 'sprites', false);
      this.applyShakeSetting(this.settings.screenShake || 'subtle');
      if (this.postfx) {
        this.postfx.setEnabled(this.settings.postFx !== false);
      }

      // Load Level 1 in background so Title Screen has a live mine behind it
      this.startCampaignLevel(0, true);
      this.renderer.renderLegendIcons();
      if (window.ArgonAssets && typeof window.ArgonAssets.onReady === 'function') {
        window.ArgonAssets.onReady(() => this.renderer.renderLegendIcons());
      } else {
        setTimeout(() => this.renderer.renderLegendIcons(), 150);
      }

      // Check URL hash for shared custom level or Speedrun Ghost challenge
      if (window.location.hash && window.location.hash.startsWith('#level=')) {
        const shared = window.ArgonLevels.decodeLevelFromHash(window.location.hash);
        if (shared) {
          this.closeAllModals();
          this.startLevelObject(shared);
        } else {
          this.showToast('Shared level link could not be decoded.', '#ff2a54');
        }
      } else if (window.location.hash && window.location.hash.startsWith('#ghost=') && window.ArgonGhost) {
        const sharedGhost = window.ArgonGhost.decodeGhostHash(window.location.hash);
        if (sharedGhost) {
          const idx = window.ArgonLevels.CAMPAIGN_LEVELS.findIndex(l => l.id === sharedGhost.levelId);
          if (idx >= 0) {
            this._pendingSharedGhost = sharedGhost;
            this.closeAllModals();
            this.startCampaignLevel(idx, false);
            this.showToast(`👻 Racing shared Ghost (${sharedGhost.time.toFixed(1)}s)!`, '#00e5ff', 3600);
          }
        } else {
          this.showToast('Shared Ghost link could not be decoded.', '#ff2a54');
        }
      } else if (window.location.hash && window.location.hash.startsWith('#score=') && window.ArgonLeaderboard) {
        const friendRun = window.ArgonLeaderboard.decodeScoreHash(window.location.hash);
        if (friendRun) {
          window.ArgonLeaderboard.upsertLocalEntry(friendRun.board, friendRun);
          if (friendRun.board !== 'ALLTIME') window.ArgonLeaderboard.upsertLocalEntry('ALLTIME', friendRun);
          this.openLeaderboardModal(friendRun.board === 'ALLTIME' ? 'alltime' : 'daily');
          this.showToast(`🏆 Added ${friendRun.callsign}'s Depth ${friendRun.depth} run (${friendRun.score.toLocaleString()} pts)!`, '#69f0ae', 3600);
        }
      }

      const doResize = () => this.handleResize();
      window.addEventListener('resize', doResize);
      window.addEventListener('fullscreenchange', doResize);
      window.addEventListener('webkitfullscreenchange', doResize);
      window.addEventListener('orientationchange', () => {
        doResize();
        setTimeout(doResize, 80);
        setTimeout(doResize, 200);
        setTimeout(doResize, 450);
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', doResize);
      }
      if (typeof ResizeObserver !== 'undefined') {
        const stageEl = document.getElementById('stage-area');
        if (stageEl) {
          const ro = new ResizeObserver(() => this.handleResize());
          ro.observe(stageEl);
        }
      }
      this.handleResize();

      requestAnimationFrame(ts => this.loop(ts));
    }

    cacheHudRefs() {
      this.hud = {
        gemsEl: document.getElementById('hud-gems'),
        gemBox: document.getElementById('hud-gem-box'),
        exitPill: document.getElementById('hud-exit-status'),
        timeEl: document.getElementById('hud-time'),
        bombBox: document.getElementById('hud-bomb-box'),
        bombsEl: document.getElementById('hud-bombs'),
        shieldBox: document.getElementById('hud-shield-box'),
        shieldsEl: document.getElementById('hud-shields'),
        superEl: document.getElementById('hud-super'),
        rewindsEl: document.getElementById('hud-rewinds'),
        touchBombBtn: document.getElementById('touch-bomb-btn'),
        touchSuperSub: document.getElementById('touch-super-sub'),
        touchRewindSub: document.getElementById('touch-rewind-sub'),
        parDeltaEl: document.getElementById('hud-par-delta')
      };
    }

    // ==================== MODALS & TOASTS ====================
    hasOpenModal() {
      for (const id of OVERLAY_IDS) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) return true;
      }
      return false;
    }

    closeAllModals(exceptId = null) {
      for (const id of OVERLAY_IDS) {
        if (id === exceptId) continue;
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      }
    }

    openModal(id) {
      this.closeAllModals(id);
      this.hideDiscoveryCard();
      this.clearInputState();
      const el = document.getElementById(id);
      if (el) el.classList.remove('hidden');
    }

    showToast(msg, color = '#00e5ff', durationMs = 2800) {
      const toast = document.getElementById('app-toast');
      if (!toast) return;
      toast.textContent = msg;
      toast.style.borderColor = color;
      toast.classList.remove('hidden');
      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        toast.classList.add('hidden');
        this._toastTimer = null;
      }, durationMs);
    }

    clearInputState() {
      this.heldDirs = [];
      this.snapHeld = false;
      const snapBtn = document.getElementById('touch-snap-btn');
      if (snapBtn) snapBtn.classList.remove('active');
      if (this.mobileControls) {
        this.mobileControls.clearInput();
      }
    }

    triggerHaptic(type = 'tap') {
      if (this.mobileControls) {
        this.mobileControls.triggerHaptic(type);
      }
    }

    // ==================== PERSISTENCE ====================
    loadProgress() {
      try {
        return safeParseObject(localStorage.getItem(PROGRESS_KEY));
      } catch (e) {
        return {};
      }
    }

    loadStars() {
      try {
        return safeParseObject(localStorage.getItem(STARS_KEY));
      } catch (e) {
        return {};
      }
    }

    saveProgress(levelId, timeSec, stars = 1) {
      if (!levelId) return;
      const prev = this.completedLevels[levelId];
      if (prev === undefined || timeSec < prev) {
        this.completedLevels[levelId] = Math.round(timeSec * 10) / 10;
      }
      const prevStars = this.levelStars[levelId] || 0;
      if (stars > prevStars) {
        this.levelStars[levelId] = stars;
      }
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.completedLevels));
        localStorage.setItem(STARS_KEY, JSON.stringify(this.levelStars));
      } catch (e) {}
    }

    loadAppSettings() {
      try {
        const parsed = safeParseObject(localStorage.getItem('argon_app_settings'));
        this.settings = Object.assign(this.settings, parsed);
      } catch (e) {}

      // Sync audio volumes cleanly with ArgonAudio's persisted settings
      if (window.ArgonAudio) {
        if (typeof window.ArgonAudio.musicVolume === 'number') {
          this.settings.musicVolume = Math.round(window.ArgonAudio.musicVolume * 100);
        }
        if (typeof window.ArgonAudio.sfxVolume === 'number') {
          this.settings.sfxVolume = Math.round(window.ArgonAudio.sfxVolume * 100);
        }
      }
    }

    saveAppSettings() {
      try {
        localStorage.setItem('argon_app_settings', JSON.stringify(this.settings));
      } catch (e) {}
    }

    syncPersistedPreferences() {
      // Sync mute icon & music track pills with ArgonAudio
      if (window.ArgonAudio) {
        const audioIcon = document.getElementById('audio-icon');
        if (audioIcon) audioIcon.textContent = window.ArgonAudio.muted ? '🔇' : '🔊';
        const trackInfo = typeof window.ArgonAudio.getCurrentTrackInfo === 'function'
          ? window.ArgonAudio.getCurrentTrackInfo()
          : (typeof window.ArgonAudio.getTrackInfo === 'function' ? window.ArgonAudio.getTrackInfo() : null);
        if (trackInfo) this.syncMusicTrackUI(trackInfo, false);
      }

      // Sync art mode
      if (this.settings.artMode === 'vector') {
        this.renderer.setArtMode(false);
        const lbl = document.getElementById('art-mode-label');
        if (lbl) lbl.textContent = ' Vec';
      }

      // Sync selected robot if unlocked
      const savedRobot = this.settings.selectedRobot || 'robot1';
      if (this.isRobotUnlocked(savedRobot).unlocked) {
        this.setRobotCharacter(savedRobot, true);
      } else {
        this.setRobotCharacter('robot1', true);
      }
    }

    loadAchievements() {
      try {
        return safeParseObject(localStorage.getItem('argon_achievements'));
      } catch (e) {
        return {};
      }
    }

    saveAchievements() {
      try {
        localStorage.setItem('argon_achievements', JSON.stringify(this.achievements));
      } catch (e) {}
    }

    triggerAchievement(id, title, desc) {
      if (this.achievements[id]) return;
      this.achievements[id] = Date.now();
      this.saveAchievements();
      this.achievementQueue.push({ title, desc });
      this.processAchievementQueue();
    }

    processAchievementQueue() {
      if (this._showingAchievement || this.achievementQueue.length === 0) return;
      const toast = document.getElementById('achievement-toast');
      const descEl = document.getElementById('achievement-toast-desc');
      if (!toast || !descEl) {
        this.achievementQueue = [];
        return;
      }

      this._showingAchievement = true;
      const next = this.achievementQueue.shift();
      descEl.textContent = `${next.title}: ${next.desc}`;
      toast.classList.remove('hidden');
      if (window.ArgonAudio) window.ArgonAudio.playPowerupChime();

      setTimeout(() => {
        toast.classList.add('hidden');
        this._showingAchievement = false;
        if (this.achievementQueue.length > 0) {
          setTimeout(() => this.processAchievementQueue(), 220);
        }
      }, 3600);
    }

    openAchievementsModal() {
      const catalog = [
        { id: 'first_gem', title: '💎 First Strike', desc: 'Extracted your first Argon Gem!' },
        { id: 'speed_demon', title: '⚡ Speed Demon', desc: 'Beat par time with 4+ seconds to spare!' },
        { id: 'chrono_purist', title: '⏳ Chrono Purist', desc: 'Cleared a stratum with 0 rewinds used!' },
        { id: 'titan_rig', title: '🛡️ Vulcan Breaker', desc: 'Cleared a stratum piloting Vulcan!' },
        { id: 'deep_core', title: '🏆 Subterranean Ace', desc: 'Cleared all 12 sectors of Campaign 1 (Deep Core Awakening)!' }
      ];

      const unlockedCount = catalog.filter(a => Boolean(this.achievements[a.id])).length;
      const summaryEl = document.getElementById('achievements-summary');
      if (summaryEl) summaryEl.textContent = `${unlockedCount} / ${catalog.length} Unlocked`;

      const listEl = document.getElementById('achievements-list');
      if (listEl) {
        listEl.innerHTML = '';
        for (const item of catalog) {
          const ts = this.achievements[item.id];
          const unlocked = Boolean(ts);
          const row = document.createElement('div');
          row.style.cssText = `
            display: flex; align-items: center; justify-content: space-between; gap: 12px;
            padding: 12px 14px; border-radius: 10px;
            background: ${unlocked ? 'rgba(0, 230, 118, 0.08)' : 'rgba(15, 23, 42, 0.65)'};
            border: 1px solid ${unlocked ? 'rgba(0, 230, 118, 0.35)' : 'var(--border-subtle)'};
            opacity: ${unlocked ? '1' : '0.6'};
          `;
          const dateStr = unlocked ? new Date(ts).toLocaleDateString() : 'Locked';
          row.innerHTML = `
            <div>
              <div style="font-size:0.9rem; font-weight:700; color:${unlocked ? '#69f0ae' : 'var(--text-main)'};">${item.title}</div>
              <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${item.desc}</div>
            </div>
            <span style="font-size:0.72rem; font-weight:700; padding:3px 9px; border-radius:99px; background:${unlocked ? 'rgba(0,230,118,0.16)' : 'rgba(148,163,184,0.12)'}; color:${unlocked ? '#69f0ae' : 'var(--text-muted)'}; white-space:nowrap;">${unlocked ? `✓ ${dateStr}` : '🔒 Locked'}</span>
          `;
          listEl.appendChild(row);
        }
      }

      this.openModal('achievements-overlay');
    }

    isRobotUnlocked(key) {
      const allLvls = window.ArgonLevels.CAMPAIGN_LEVELS;
      const totalStars = allLvls.reduce((sum, l) => sum + (this.levelStars[l.id] || 0), 0);
      if (key === 'robot1') return { unlocked: true };
      if (key === 'robot2') {
        const req = 10;
        return { unlocked: totalStars >= req, reqDesc: `⭐ Earn ${req} Stars to unlock Sparky (${totalStars}/${req})` };
      }
      if (key === 'robot3') {
        const req = 25;
        return { unlocked: totalStars >= req, reqDesc: `⭐ Earn ${req} Stars to unlock Vulcan (${totalStars}/${req})` };
      }
      if (key === 'robot4') {
        const req = 45;
        return { unlocked: totalStars >= req, reqDesc: `⭐ Earn ${req} Stars to unlock Aero (${totalStars}/${req})` };
      }
      return { unlocked: true };
    }

    calculateEarnedStars() {
      const parTime = (this.currentLevelObj && this.currentLevelObj.parTime) || 45;
      const beatPar = this.engine.elapsedTime <= parTime;
      const flawlessOrBonus =
        (this.engine.rewindsUsed || 0) === 0 &&
        this.engine.gemsCollected >= this.engine.gemsRequired;
      const stars = 1 + (beatPar ? 1 : 0) + (flawlessOrBonus ? 1 : 0);
      return { stars, beatPar, flawlessOrBonus, parTime };
    }

    handleResize() {
      const stage = document.getElementById('stage-area');
      const hud = document.getElementById('hud-bar');
      if (!stage || !this.engine) return;

      const isLandscape = window.matchMedia && window.matchMedia('(orientation: landscape)').matches;
      const isLandscapePhone = window.matchMedia && window.matchMedia('(orientation: landscape) and (max-height: 600px)').matches;
      const isEditorActive = Boolean(this.editor && this.editor.active && !this.editor.isTesting);
      const isMobileLandscapeRails = Boolean(
        this.mobileControls &&
        this.mobileControls.isMobile &&
        isLandscape &&
        !isEditorActive
      );

      // In Mobile Landscape Side-Rail mode, #hud-bar & #touch-controls live in dedicated Left/Right rails,
      // giving #stage-area 100% of viewport height with zero floating overlay overlap.
      const hudHeight = isMobileLandscapeRails ? 0 : (hud ? hud.offsetHeight : 0);
      const bannerH = (isLandscapePhone || isMobileLandscapeRails) ? 0 : 34;

      const mobilePad = this.mobileControls
        ? this.mobileControls.getViewportPadding(isLandscape)
        : { bottom: 0, sides: 0 };

      const visualH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const trueViewportH = Math.min(window.innerHeight, visualH);
      const stageH = stage.clientHeight > 50 ? stage.clientHeight : (trueViewportH - hudHeight);
      const safeH = Math.min(stageH, trueViewportH - hudHeight);
      const vPad = isMobileLandscapeRails ? 8 : (isLandscapePhone ? 4 : 10);
      const maxAvailableH = Math.max(120, safeH - bannerH - vPad - mobilePad.bottom);

      const visualW = window.visualViewport ? window.visualViewport.width : window.innerWidth;
      const trueViewportW = Math.min(window.innerWidth, visualW);
      const stageW = stage.clientWidth > 100 ? stage.clientWidth : trueViewportW;
      const safeW = Math.min(stageW, trueViewportW);
      const baseSidePad = isMobileLandscapeRails ? 10 : (isLandscapePhone ? 40 : 10);
      const maxAvailableW = Math.max(180, safeW - Math.max(baseSidePad, mobilePad.sides));

      this.renderer.resizeToFit(this.engine.cols, this.engine.rows, maxAvailableW, maxAvailableH);
    }

    // ==================== LEVEL MANAGEMENT ====================
    setTacticalBanner(label, text) {
      const banner = document.getElementById('tactical-banner');
      if (!banner) return;
      banner.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = `${label}: `;
      banner.appendChild(strong);
      banner.appendChild(document.createTextNode(text || ''));
    }

    startCampaignLevel(idx, keepTitleOpen = false) {
      if (this.endless) this.endless.stopRun();
      this.engine.setRunUpgrades(null);
      const list = window.ArgonLevels.CAMPAIGN_LEVELS;
      this.currentLevelIndex = ((idx % list.length) + list.length) % list.length;
      const lvl = window.ArgonLevels.cloneLevel(list[this.currentLevelIndex]);
      if (lvl.campaignId) {
        this.selectedCampaignId = lvl.campaignId;
        if (!this.userPinnedTrack && this.lastCampaignMusicId !== lvl.campaignId) {
          this.lastCampaignMusicId = lvl.campaignId;
          const camp = (window.ArgonLevels.CAMPAIGNS || []).find(c => c.id === lvl.campaignId);
          if (camp && typeof camp.musicTrack === 'number' && window.ArgonAudio) {
            const info = window.ArgonAudio.setTrack(camp.musicTrack);
            if (info) this.syncMusicTrackUI(info, false);
          }
        }
      }
      this.startLevelObject(lvl, false, keepTitleOpen);
    }

    startLevelObject(lvlObj, fromEditorTest = false, keepTitleOpen = false) {
      if (!fromEditorTest && this.editor.active) {
        this.editor.closeEditor();
      }
      this.clearInputState();
      this.currentLevelObj = lvlObj;
      this.engine.loadLevel(lvlObj);
      this._prevGemsCollected = this.engine.gemsCollected;
      this._prevScreenShake = 0;
      this._lastGhostResult = null;
      document.getElementById('instant-banner').classList.add('hidden');
      const shareBtn = document.getElementById('banner-share-btn');
      if (shareBtn) shareBtn.classList.add('hidden');
      const lbBtn = document.getElementById('banner-leaderboard-btn');
      if (lbBtn) lbBtn.classList.add('hidden');

      if (window.ArgonGhost) {
        if (!fromEditorTest && !lvlObj.isEndless && !lvlObj.isCustom) {
          window.ArgonGhost.beginRun(
            lvlObj.id,
            this.engine.selectedRobot,
            this.engine.miner.x,
            this.engine.miner.y,
            this._pendingSharedGhost
          );
          this._pendingSharedGhost = null;
        } else {
          window.ArgonGhost.activeGhost = null;
        }
      }

      if (!keepTitleOpen) {
        this.closeAllModals();
        window.ArgonAudio.startMusic();
        this.checkCodexDiscoveries();
      } else {
        this.hideDiscoveryCard();
      }

      document.getElementById('hud-level-num').textContent = lvlObj.code || `STRATUM ${lvlObj.id || ''}`;
      document.getElementById('hud-level-name').textContent = lvlObj.name || 'Subterranean Sector';
      this.setTacticalBanner('INTEL', lvlObj.tip || lvlObj.subtitle || '');

      this.updateHUD(true);
      this.handleResize();
    }

    restartCurrentLevel() {
      if (this.editor.active && !this.editor.isTesting) {
        this.editor.syncToEngine();
        return;
      }
      if (this.currentLevelObj) {
        this.startLevelObject(window.ArgonLevels.cloneLevel(this.currentLevelObj), this.editor.isTesting);
      }
    }

    handleEngineStateChange(state, reason) {
      const banner = document.getElementById('instant-banner');
      const titleEl = document.getElementById('banner-title');
      const starsEl = document.getElementById('banner-stars');
      const subEl = document.getElementById('banner-sub');
      const priBtn = document.getElementById('banner-primary-btn');
      const rewBtn = document.getElementById('banner-rewind-btn');
      const lbBtn = document.getElementById('banner-leaderboard-btn');
      const shareBtn = document.getElementById('banner-share-btn');
      const secBtn = document.getElementById('banner-secondary-btn');

      if (state === 'SOFTLOCK') {
        const slBanner = document.getElementById('softlock-banner');
        const slText = document.getElementById('softlock-text');
        const i18n = window.ArgonI18n;
        if (slText) {
          slText.textContent = `⚠️ ${i18n ? i18n.t('CAVERN UNSOLVABLE — [Z] REWIND OR [R] RETRY') : 'CAVERN UNSOLVABLE — [Z] REWIND OR [R] RETRY'}`;
        }
        if (slBanner) slBanner.classList.remove('hidden');
        const rewHud = document.getElementById('btn-rewind');
        if (rewHud) rewHud.classList.add('tut-pulse-ring');
        if (window.ArgonEVA) window.ArgonEVA.speak('EVA_SOFTLOCK', { urgent: true });
        return;
      }

      if (state === 'PLAYING') {
        banner.classList.add('hidden');
        const slBanner = document.getElementById('softlock-banner');
        if (slBanner) slBanner.classList.add('hidden');
        const rewHud = document.getElementById('btn-rewind');
        if (rewHud) rewHud.classList.remove('tut-pulse-ring');
        return;
      }

      const slBannerHide = document.getElementById('softlock-banner');
      if (slBannerHide) slBannerHide.classList.add('hidden');
      const rewHudHide = document.getElementById('btn-rewind');
      if (rewHudHide) rewHudHide.classList.remove('tut-pulse-ring');

      this.clearInputState();
      banner.classList.remove('hidden', 'win');

      if (state === 'LOST') {
        this.triggerHaptic('heavy');
        titleEl.textContent = 'RIG DESTROYED';
        titleEl.style.color = '#ff2a54';
        if (starsEl) starsEl.classList.add('hidden');
        subEl.textContent = reason || 'The mine claimed your hover-rig.';
        priBtn.textContent = '↻ Instant Retry [R / Space]';
        priBtn.onclick = () => this.restartCurrentLevel();

        if (rewBtn) {
          if (this.engine.rewindsLeft > 0) {
            rewBtn.classList.remove('hidden');
            rewBtn.textContent = `⏪ Rewind 3s (${this.engine.rewindsLeft} Left) [Z]`;
            rewBtn.onclick = () => {
              this.engine.rewindTime();
              this.updateHUD(true);
            };
          } else {
            rewBtn.classList.add('hidden');
          }
        }

        if (lbBtn) {
          if (this.currentLevelObj && this.currentLevelObj.isEndless && this.endless && this.endless.active && window.ArgonLeaderboard) {
            const finalScore = (this.endless.totalScore || 0) + (this.engine.score || 0);
            const boardKey = this.endless.isDaily ? this.endless.seed : 'ALLTIME';
            lbBtn.classList.remove('hidden');
            lbBtn.textContent = '🏆 Submit to Leaderboard';
            lbBtn.onclick = async () => {
              lbBtn.disabled = true;
              lbBtn.textContent = '⏳ Submitting...';
              const res = await window.ArgonLeaderboard.submitScore({
                boardKey,
                score: finalScore,
                depth: this.endless.depth || 1,
                maxCombo: Math.max(this.endless.maxComboRun || 1, this.engine.maxCombo || 1),
                robotId: this.engine.selectedRobot || 'robot1',
                mutators: this.endless.activeMutators || []
              });
              lbBtn.disabled = false;
              lbBtn.textContent = res && res.myRank ? `✓ Ranked #${res.myRank}!` : '🏆 View Leaderboard';
              this.openLeaderboardModal(this.endless.isDaily ? 'daily' : 'alltime', res);
            };
          } else {
            lbBtn.classList.add('hidden');
          }
        }

        if (shareBtn) {
          if (this.currentLevelObj && this.currentLevelObj.isEndless && this.endless && this.endless.active && window.ArgonGhost) {
            shareBtn.classList.remove('hidden');
            shareBtn.textContent = '📋 Copy Run Card';
            shareBtn.onclick = () => {
              const spec = this.engine.getRobotSpec();
              const card = window.ArgonGhost.buildDailyScorecard({
                seed: this.endless.seed,
                depth: this.endless.depth,
                score: this.endless.totalScore + (this.engine.score || 0),
                maxCombo: Math.max(this.endless.maxComboRun || 1, this.engine.maxCombo || 1),
                robotName: spec ? spec.name : 'Rusty',
                mutators: this.endless.activeMutators
              });
              this.copyTextToClipboard(card, '📋 Run Scorecard copied! Paste anywhere to challenge friends.');
            };
          } else {
            shareBtn.classList.add('hidden');
          }
        }

        if (this.editor.isTesting) {
          secBtn.textContent = '🛠 Back to Editor';
          secBtn.onclick = () => this.editor.returnFromTestPlay();
        } else if (this.currentLevelObj && this.currentLevelObj.isEndless) {
          secBtn.textContent = '🔥 Endless Setup';
          secBtn.onclick = () => this.openEndlessSetupModal();
        } else {
          secBtn.textContent = '☰ Select Level';
          secBtn.onclick = () => this.openLevelSelect();
        }
      } else if (state === 'WON') {
        if (window.ArgonEVA) window.ArgonEVA.speak('EVA_WIN');
        if (window.ArgonTutorial) window.ArgonTutorial.notifyAction('WON');
        this.triggerHaptic('gem');
        banner.classList.add('win');
        titleEl.textContent = 'STRATUM CLEARED!';
        titleEl.style.color = '#00e676';
        if (rewBtn) rewBtn.classList.add('hidden');
        if (lbBtn) lbBtn.classList.add('hidden');

        const isCampaignLevel = Boolean(this.currentLevelObj && !this.currentLevelObj.isCustom && !this.editor.isTesting);
        const starRes = this.calculateEarnedStars();

        if (starsEl) {
          if (isCampaignLevel) {
            starsEl.classList.remove('hidden');
            const starIcons = '⭐'.repeat(starRes.stars) + '☆'.repeat(3 - starRes.stars);
            starsEl.innerHTML = `
              <div class="banner-stars-icons">${starIcons}</div>
              <div class="banner-stars-sub">
                <span class="star-pill earned">⭐ Cleared</span>
                <span class="star-pill ${starRes.beatPar ? 'earned' : ''}">⭐ Par ${this.formatTime(starRes.parTime)}</span>
                <span class="star-pill ${starRes.flawlessOrBonus ? 'earned' : ''}">⭐ 0-Rewind Flawless</span>
              </div>
            `;
          } else {
            starsEl.classList.add('hidden');
          }
        }

        const timeStr = this.formatTime(this.engine.elapsedTime);
        subEl.textContent = `Extracted ${this.engine.gemsCollected} Argon Gems in ${timeStr}.`;

        if (isCampaignLevel) {
          this.saveProgress(this.currentLevelObj.id, this.engine.elapsedTime, starRes.stars);
          this.updateRobotCardsState();
          this.updateTitlePlayButton();

          if (window.ArgonGhost) {
            const gRes = window.ArgonGhost.finishRun(this.engine.elapsedTime);
            this._lastGhostResult = gRes;
            if (shareBtn && gRes && gRes.ghost) {
              shareBtn.classList.remove('hidden');
              shareBtn.textContent = gRes.isNewBest ? '👻 Share New Best Ghost' : '👻 Share Ghost';
              shareBtn.onclick = () => {
                const hash = window.ArgonGhost.encodeGhostHash(gRes.ghost);
                if (!hash) return;
                const isFileProto = window.location.protocol === 'file:' || !window.location.origin || window.location.origin === 'null';
                const url = isFileProto ? hash : `${window.location.origin}${window.location.pathname}${hash}`;
                this.copyTextToClipboard(url, '👻 Speedrun Ghost link copied! Send it to race your replay.');
              };
            }
          }

          if (this.engine.gemsCollected > 0) {
            this.triggerAchievement('first_gem', '💎 First Strike', 'Extracted your first Argon Gem!');
          }
          if (starRes.beatPar && starRes.parTime - this.engine.elapsedTime >= 4) {
            this.triggerAchievement('speed_demon', '⚡ Speed Demon', 'Beat par time with 4+ seconds to spare!');
          }
          if (starRes.flawlessOrBonus) {
            this.triggerAchievement('chrono_purist', '⏳ Chrono Purist', 'Cleared a stratum with 0 rewinds used!');
          }
          if (this.engine.selectedRobot === 'robot3') {
            this.triggerAchievement('titan_rig', '🛡️ Vulcan Breaker', 'Cleared a stratum piloting Vulcan!');
          }
          const camp1Lvls = window.ArgonLevels.CAMPAIGN_LEVELS.filter(l => (l.campaignId || 1) === 1);
          if (camp1Lvls.length > 0 && camp1Lvls.every(l => this.completedLevels[l.id] !== undefined)) {
            this.triggerAchievement('deep_core', '🏆 Subterranean Ace', 'Cleared all 12 sectors of Campaign 1!');
          }
        } else if (shareBtn) {
          shareBtn.classList.add('hidden');
        }

        if (this.currentLevelObj && this.currentLevelObj.isEndless && this.endless && this.endless.active) {
          this.endless.recordDepthClear(this.engine.score || 0, this.engine.maxCombo || 1);
          banner.classList.add('hidden');
          this.openUpgradeDraftModal();
          return;
        }

        if (this.editor.isTesting) {
          priBtn.textContent = '🛠 Back to Editor [Enter]';
          priBtn.onclick = () => this.editor.returnFromTestPlay();
          secBtn.textContent = '↻ Replay Test';
          secBtn.onclick = () => this.restartCurrentLevel();
        } else if (!isCampaignLevel) {
          priBtn.textContent = '↻ Replay Sector [Enter / Space]';
          priBtn.onclick = () => this.restartCurrentLevel();
          secBtn.textContent = '☰ Campaigns & Levels';
          secBtn.onclick = () => this.openLevelSelect();
        } else {
          const allLvls = window.ArgonLevels.CAMPAIGN_LEVELS;
          const hasNext = this.currentLevelIndex < allLvls.length - 1;
          const nextLvl = hasNext ? allLvls[this.currentLevelIndex + 1] : null;
          const isNewCampaign = nextLvl && this.currentLevelObj && nextLvl.campaignId !== this.currentLevelObj.campaignId;

          if (isNewCampaign) {
            priBtn.textContent = `▶ Launch Campaign ${nextLvl.campaignId}! [Enter / Space]`;
          } else {
            priBtn.textContent = hasNext ? '▶ Next Stratum [Enter / Space]' : '🏆 All 7 Campaigns Complete! Level Select';
          }
          priBtn.onclick = () => {
            if (hasNext) {
              this.startCampaignLevel(this.currentLevelIndex + 1);
            } else {
              this.openLevelSelect();
            }
          };
          secBtn.textContent = '☰ Campaigns & Levels';
          secBtn.onclick = () => this.openLevelSelect();
        }
      }
    }

    // ==================== INPUT CONTROLS (KEYBOARD + TOUCH) ====================
    initControls() {
      const keyToDir = {
        ArrowUp: 'UP',
        KeyW: 'UP',
        ArrowDown: 'DOWN',
        KeyS: 'DOWN',
        ArrowLeft: 'LEFT',
        KeyA: 'LEFT',
        ArrowRight: 'RIGHT',
        KeyD: 'RIGHT'
      };

      window.addEventListener('blur', () => this.clearInputState());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.clearInputState();
      });

      window.addEventListener('keydown', e => {
        if (e.code === 'Escape') {
          if (this.hasOpenModal()) {
            e.preventDefault();
            this.closeAllModals();
          }
          return;
        }

        // Ignore shortcuts when typing in an input, textarea, or select
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        // Global mute toggle works anytime
        if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.toggleAudio();
          return;
        }

        // Suppress gameplay shortcuts while a modal is open
        if (this.hasOpenModal()) return;

        const isEditingStatic = this.editor.active && !this.editor.isTesting;
        if (isEditingStatic) {
          if (e.code === 'KeyE' && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            this.editor.closeEditor();
            this.startCampaignLevel(this.currentLevelIndex);
          }
          return;
        }

        if (e.key === 'Shift') {
          this.snapHeld = true;
          const snapBtn = document.getElementById('touch-snap-btn');
          if (snapBtn) snapBtn.classList.add('active');
        }

        const dir = keyToDir[e.code];
        if (dir) {
          e.preventDefault();
          window.ArgonAudio.startMusic();
          if (!this.heldDirs.includes(dir)) {
            this.heldDirs.unshift(dir);
          }
          // 110ms desktop keyboard turn buffer so rapid cornering feels silky even mid-cooldown!
          this.kbBuffer = { dir, snap: this.snapHeld, at: performance.now() };
          this.processMovementInput();
          return;
        }

        if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          window.ArgonAudio.startMusic();
          this.engine.activateSuperpower();
          this.updateHUD(true);
          return;
        }

        if ((e.code === 'KeyZ' && !e.ctrlKey && !e.metaKey) || e.code === 'Backspace') {
          e.preventDefault();
          this.engine.rewindTime();
          this.updateHUD(true);
          return;
        }

        if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.restartCurrentLevel();
          return;
        }

        if (e.code === 'Space' || e.code === 'Enter') {
          const bannerVisible = !document.getElementById('instant-banner').classList.contains('hidden');
          if (bannerVisible) {
            e.preventDefault();
            document.getElementById('banner-primary-btn').click();
            return;
          }
          if (e.code === 'Space') {
            e.preventDefault();
            this.engine.placeSeismicCharge();
          }
          return;
        }

        if (e.code === 'KeyL' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.openLevelSelect();
          return;
        }

        if (e.code === 'KeyE' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (this.editor.isTesting) {
            this.editor.returnFromTestPlay();
          } else {
            this.editor.openEditor();
          }
          return;
        }

        if (e.code === 'KeyT' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.cycleMusicTrack();
          return;
        }

        if (e.code === 'KeyV' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.toggleArtMode();
          return;
        }

        if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          this.cycleRobotCharacter();
        }
      });

      window.addEventListener('keyup', e => {
        if (e.key === 'Shift') {
          this.snapHeld = false;
          const snapBtn = document.getElementById('touch-snap-btn');
          if (snapBtn) snapBtn.classList.remove('active');
        }
        const dir = keyToDir[e.code];
        if (dir) {
          this.heldDirs = this.heldDirs.filter(d => d !== dir);
        }
      });
    }

    // Shared abstract movement command pipeline used by both PC Keyboard and Mobile Touch Controls
    executeMoveCommand(dir, snapHeld = false) {
      if (!dir) return false;
      if (this.net && this.net.isCoopGuest()) {
        return this.net.sendGuestMove(dir, snapHeld);
      }
      const acted = this.engine.tryMinerAction(dir, snapHeld);
      if (acted && window.ArgonTutorial && window.ArgonTutorial.active) {
        window.ArgonTutorial.notifyAction(snapHeld ? 'SNAP' : 'MOVE');
      }
      return acted;
    }

    processMovementInput() {
      if ((this.editor.active && !this.editor.isTesting) || this.hasOpenModal()) return;

      // 1. PC Keyboard input path with 110ms corner-rounding input buffer
      const now = performance.now();
      if (this.kbBuffer && now - this.kbBuffer.at <= 110) {
        if (this.executeMoveCommand(this.kbBuffer.dir, this.kbBuffer.snap)) {
          this.kbBuffer = null;
          return;
        }
      } else {
        this.kbBuffer = null;
      }

      const kbDir = this.heldDirs[0];
      if (kbDir) {
        this.executeMoveCommand(kbDir, this.snapHeld);
        return;
      }

      // 2. Mobile-only Touch input path (Floating Thumbstick, Oversized D-Pad, 120ms Input Buffer)
      if (this.mobileControls && this.mobileControls.isMobile) {
        this.mobileControls.processFrame(now);
      }
    }

    // ==================== UI & OVERLAYS ====================
    initUI() {
      // Single click binding (touch-action: manipulation removes 300ms delay without double-firing)
      const bindTap = (elementOrId, handler) => {
        const el = typeof elementOrId === 'string' ? document.getElementById(elementOrId) : elementOrId;
        if (!el) return;
        el.addEventListener('click', e => handler(e));
      };

      // Backdrop click closes modal overlays
      for (const id of OVERLAY_IDS) {
        const overlay = document.getElementById(id);
        if (overlay) {
          overlay.addEventListener('click', e => {
            if (e.target === overlay) {
              overlay.classList.add('hidden');
            }
          });
        }
      }

      bindTap('btn-title', () => {
        this.updateTitlePlayButton();
        this.openModal('title-overlay');
        this.renderer.renderLegendIcons();
      });

      bindTap('btn-super', () => {
        if (this.hasOpenModal()) return;
        window.ArgonAudio.startMusic();
        this.engine.activateSuperpower();
        this.updateHUD(true);
      });

      bindTap('btn-rewind', () => {
        if (this.hasOpenModal()) return;
        this.engine.rewindTime();
        this.updateHUD(true);
      });

      bindTap('btn-restart', () => {
        if (this.hasOpenModal()) return;
        this.restartCurrentLevel();
      });

      bindTap('btn-levels', () => {
        this.openLevelSelect();
      });

      bindTap('btn-editor', () => {
        if (this.editor.isTesting) {
          this.editor.returnFromTestPlay();
        } else if (this.editor.active) {
          this.editor.closeEditor();
          this.startCampaignLevel(this.currentLevelIndex);
        } else {
          this.closeAllModals();
          this.editor.openEditor();
        }
      });

      bindTap('btn-touch-toggle', () => {
        if (!this.mobileControls || !this.mobileControls.isMobile) return;
        const nextMode = this.mobileControls.toggleControlMode();
        if (nextMode) {
          this.settings.controlMode = nextMode;
          this.saveAppSettings();
          this.showToast(
            nextMode === 'swipe' ? '🎮 Mode: 4-Way Swipe + Hold' : '🎮 Mode: 4-Button Pad',
            '#00e5ff',
            1800
          );
        }
      });

      bindTap('btn-robot-select', () => {
        this.cycleRobotCharacter();
      });

      document.querySelectorAll('.robot-card').forEach(card => {
        bindTap(card, () => {
          const key = card.getAttribute('data-robot') || 'robot1';
          this.setRobotCharacter(key);
        });
      });

      bindTap('btn-art-mode', () => {
        this.toggleArtMode();
      });

      bindTap('btn-music-track', () => {
        this.cycleMusicTrack();
      });

      document.querySelectorAll('.track-select-pill').forEach(btn => {
        bindTap(btn, () => {
          const idx = Number(btn.getAttribute('data-track')) || 0;
          this.setMusicTrack(idx);
        });
      });

      bindTap('btn-audio', () => {
        this.toggleAudio();
      });

      bindTap('btn-fullscreen', () => {
        this.toggleFullscreen();
      });

      // Settings Modal Wiring
      bindTap('btn-settings', () => {
        this.openModal('settings-overlay');
        const mSlider = document.getElementById('setting-music-vol');
        const sSlider = document.getElementById('setting-sfx-vol');
        const modeSel = document.getElementById('setting-control-mode');
        const dpadSel = document.getElementById('setting-dpad-pos');
        const joyToggle = document.getElementById('setting-joy-toggle');
        const hapToggle = document.getElementById('setting-haptic-toggle');
        const fxToggle = document.getElementById('setting-postfx-toggle');
        const shakeSel = document.getElementById('setting-shake-select');
        if (mSlider) mSlider.value = this.settings.musicVolume;
        if (sSlider) sSlider.value = this.settings.sfxVolume;
        if (modeSel) modeSel.value = this.settings.controlMode === 'swipe' ? 'swipe' : 'pad';
        if (dpadSel) dpadSel.value = this.settings.dpadPosition === 'right' ? 'right' : 'left';
        if (joyToggle) joyToggle.checked = this.settings.floatingJoystick;
        if (hapToggle) hapToggle.checked = this.settings.haptics;
        if (fxToggle) fxToggle.checked = this.settings.postFx !== false;
        if (shakeSel) shakeSel.value = this.settings.screenShake || 'subtle';
        const mLabel = document.getElementById('music-vol-label');
        if (mLabel) mLabel.textContent = `${this.settings.musicVolume}%`;
        const sLabel = document.getElementById('sfx-vol-label');
        if (sLabel) sLabel.textContent = `${this.settings.sfxVolume}%`;
      });

      bindTap('settings-close-btn', () => {
        this.closeAllModals();
      });

      bindTap('settings-save-btn', () => {
        this.closeAllModals();
      });

      const mSlider = document.getElementById('setting-music-vol');
      if (mSlider) {
        mSlider.addEventListener('input', e => {
          const val = Number(e.target.value);
          this.settings.musicVolume = val;
          const lbl = document.getElementById('music-vol-label');
          if (lbl) lbl.textContent = `${val}%`;
          if (window.ArgonAudio) window.ArgonAudio.setMusicVolume(val / 100);
          this.saveAppSettings();
        });
      }

      const sSlider = document.getElementById('setting-sfx-vol');
      if (sSlider) {
        sSlider.addEventListener('input', e => {
          const val = Number(e.target.value);
          this.settings.sfxVolume = val;
          const lbl = document.getElementById('sfx-vol-label');
          if (lbl) lbl.textContent = `${val}%`;
          if (window.ArgonAudio) window.ArgonAudio.setSfxVolume(val / 100);
          this.saveAppSettings();
        });
      }

      const modeSel = document.getElementById('setting-control-mode');
      if (modeSel) {
        modeSel.addEventListener('change', e => {
          const mode = e.target.value === 'swipe' ? 'swipe' : 'pad';
          this.settings.controlMode = mode;
          if (this.mobileControls) {
            this.mobileControls.setControlMode(mode);
          }
          this.saveAppSettings();
        });
      }

      const dpadSel = document.getElementById('setting-dpad-pos');
      if (dpadSel) {
        dpadSel.addEventListener('change', e => {
          const pos = e.target.value === 'right' ? 'right' : 'left';
          this.settings.dpadPosition = pos;
          if (this.mobileControls) {
            this.mobileControls.updateConfig({ dpadPosition: this.settings.dpadPosition });
          }
          this.saveAppSettings();
        });
      }

      const joyToggle = document.getElementById('setting-joy-toggle');
      if (joyToggle) {
        joyToggle.addEventListener('change', e => {
          this.settings.floatingJoystick = e.target.checked;
          if (this.mobileControls) {
            this.mobileControls.updateConfig({ floatingJoystick: this.settings.floatingJoystick });
          } else if (!this.settings.floatingJoystick && this.renderer.touchJoystick) {
            this.renderer.touchJoystick.active = false;
          }
          this.saveAppSettings();
        });
      }

      const hapToggle = document.getElementById('setting-haptic-toggle');
      if (hapToggle) {
        hapToggle.addEventListener('change', e => {
          this.settings.haptics = e.target.checked;
          if (this.mobileControls) {
            this.mobileControls.updateConfig({ enableHaptics: this.settings.haptics });
          }
          this.saveAppSettings();
        });
      }

      const fxToggle = document.getElementById('setting-postfx-toggle');
      if (fxToggle) {
        fxToggle.checked = this.settings.postFx !== false;
        fxToggle.addEventListener('change', e => {
          this.settings.postFx = e.target.checked;
          if (this.postfx) this.postfx.setEnabled(this.settings.postFx);
          this.saveAppSettings();
          this.showToast(
            this.settings.postFx ? '✨ 2D GPU Bloom & Shockwaves Enabled' : '🎨 Standard 2D Canvas Mode',
            '#00e5ff',
            1800
          );
        });
      }

      const shakeSel = document.getElementById('setting-shake-select');
      if (shakeSel) {
        shakeSel.value = this.settings.screenShake || 'subtle';
        shakeSel.addEventListener('change', e => {
          this.settings.screenShake = e.target.value;
          this.applyShakeSetting(this.settings.screenShake);
          this.saveAppSettings();
        });
      }

      bindTap('title-track-btn', () => this.cycleMusicTrack());
      bindTap('title-lang-btn', () => {
        if (window.ArgonI18n) window.ArgonI18n.toggleLang();
      });
      bindTap('title-guide-btn', () => this.openFieldGuide());
      bindTap('btn-guide', () => this.openFieldGuide());
      bindTap('guide-close-btn', () => this.closeAllModals());
      bindTap('discovery-next-btn', () => this.advanceDiscoveryCard());

      // Mobile 1-Tap Full-Cavern Overview Peek button
      bindTap('btn-mobile-peek', () => {
        this.renderer.peekMode = !this.renderer.peekMode;
        const peekBtn = document.getElementById('btn-mobile-peek');
        if (peekBtn) peekBtn.classList.toggle('active', this.renderer.peekMode);
        this.showToast(
          this.renderer.peekMode ? '👁 Full Cavern Overview' : '🔍 Auto-Follow Camera',
          '#00e5ff',
          1500
        );
      });

      // PWA Install Prompt (beforeinstallprompt)
      window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        this._deferredInstallPrompt = e;
        const instBtn = document.getElementById('title-install-btn');
        if (instBtn) instBtn.classList.remove('hidden');
      });
      bindTap('title-install-btn', async () => {
        if (!this._deferredInstallPrompt) return;
        try {
          this._deferredInstallPrompt.prompt();
          const res = await this._deferredInstallPrompt.userChoice;
          if (res && res.outcome === 'accepted') {
            this.showToast('📲 Argon Miners installed!', '#00e676', 2400);
          }
        } catch (err) {}
        this._deferredInstallPrompt = null;
        const instBtn = document.getElementById('title-install-btn');
        if (instBtn) instBtn.classList.add('hidden');
      });

      bindTap('setting-reset-progress-btn', () => {
        if (confirm('Are you sure you want to reset all earned stars, achievements, and progress?')) {
          this.completedLevels = {};
          this.levelStars = {};
          this.achievements = {};
          this.achievementQueue = [];
          try {
            localStorage.removeItem(PROGRESS_KEY);
            localStorage.removeItem(STARS_KEY);
            localStorage.removeItem('argon_achievements');
          } catch (e) {}
          this.setRobotCharacter('robot1', true);
          this.updateRobotCardsState();
          this.openLevelSelect();
          this.showToast('Saved progress and stars have been reset.', '#ffab00');
        }
      });

      bindTap('setting-achievements-btn', () => {
        this.openAchievementsModal();
      });

      bindTap('achievements-close-btn', () => {
        this.closeAllModals();
      });

      // Title Overlay Buttons
      bindTap('title-play-btn', () => {
        this.closeAllModals();
        window.ArgonAudio.startMusic();
        const resumeIdx = this.getResumeLevelIndex();
        this.startCampaignLevel(resumeIdx);
      });

      bindTap('title-levels-btn', () => {
        this.openLevelSelect();
      });

      bindTap('title-editor-btn', () => {
        this.closeAllModals();
        this.editor.openEditor();
      });

      // Level Select Buttons
      bindTap('levels-close-btn', () => {
        this.closeAllModals();
      });

      bindTap('levels-editor-btn', () => {
        this.closeAllModals();
        this.editor.openEditor();
      });

      // Share Modal Buttons
      bindTap('share-close-btn', () => {
        this.closeAllModals();
      });

      bindTap('share-copy-url-btn', () => {
        const hash = window.ArgonLevels.encodeLevelToHash(this.editor.draftLevel);
        const isFileProto = window.location.protocol === 'file:' || !window.location.origin || window.location.origin === 'null';
        const url = isFileProto
          ? `#level=${hash}`
          : `${window.location.origin}${window.location.pathname}#level=${hash}`;
        const ta = document.getElementById('share-textarea');
        ta.value = url;
        ta.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url)
            .then(() => this.showToast('🔗 Shareable link copied to clipboard!', '#00e676'))
            .catch(() => this.showToast('Link selected — press Ctrl+C to copy.', '#00e5ff'));
        } else {
          this.showToast('Link selected — press Ctrl+C to copy.', '#00e5ff');
        }
      });

      bindTap('share-load-btn', () => {
        const raw = document.getElementById('share-textarea').value;
        const decoded = window.ArgonLevels.decodeLevelFromHash(raw);
        if (decoded) {
          this.closeAllModals();
          if (this.editor.active) {
            this.editor.openEditor(decoded);
          } else {
            this.startLevelObject(decoded);
          }
          this.showToast(`📤 Loaded "${decoded.name}"!`, '#00e676');
        } else {
          this.showToast('Invalid share link or level JSON.', '#ff2a54');
        }
      });
    }

    toggleAudio() {
      const muted = window.ArgonAudio.toggleMute();
      document.getElementById('audio-icon').textContent = muted ? '🔇' : '🔊';
      this.showToast(muted ? '🔇 Audio Muted' : '🔊 Audio Enabled', muted ? '#94a3b8' : '#00e5ff', 1600);
    }

    toggleFullscreen() {
      const docEl = document.getElementById('app') || document.documentElement;
      const isFs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;

      if (!isFs) {
        if (docEl.requestFullscreen) {
          docEl.requestFullscreen().catch(() => {});
        } else if (docEl.webkitRequestFullscreen) {
          docEl.webkitRequestFullscreen();
        } else if (docEl.mozRequestFullScreen) {
          docEl.mozRequestFullScreen();
        } else if (docEl.msRequestFullscreen) {
          docEl.msRequestFullscreen();
        } else {
          this.showToast('📲 On iPhone: Tap Share → Add to Home Screen for fullscreen!', '#00e5ff', 3600);
        }
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      }
      setTimeout(() => this.handleResize(), 150);
      setTimeout(() => this.handleResize(), 400);
    }

    syncMusicTrackUI(info, announce = false) {
      if (!info) return;
      const lbl = document.getElementById('music-track-label');
      if (lbl) lbl.textContent = ` ${info.short}`;
      const titleTrackBtn = document.getElementById('title-track-btn');
      if (titleTrackBtn) titleTrackBtn.textContent = `♪ ${info.name}`;
      document.querySelectorAll('.track-select-pill').forEach(btn => {
        btn.classList.toggle('accent', Number(btn.getAttribute('data-track')) === info.id);
      });
      if (announce) {
        this.showToast(`🎵 Soundtrack: ${info.name}`, '#00e5ff', 1800);
      }
    }

    setMusicTrack(idx) {
      this.userPinnedTrack = true;
      const info = window.ArgonAudio.setTrack(idx);
      this.syncMusicTrackUI(info, true);
    }

    cycleMusicTrack() {
      this.userPinnedTrack = true;
      const info = window.ArgonAudio.cycleTrack();
      this.syncMusicTrackUI(info, true);
    }

    toggleArtMode() {
      const next = this.renderMode === 'sprites' ? 'vector' : 'sprites';
      this.setRenderMode(next, true);
    }

    setRenderMode(mode, announce = false) {
      const desired = mode === 'vector' ? 'vector' : 'sprites';
      this.renderMode = desired;
      this.settings.artMode = desired;
      this.saveAppSettings();

      this.renderer.setArtMode(desired === 'sprites');

      const i18n = window.ArgonI18n;
      const lbl = document.getElementById('art-mode-label');
      if (lbl) {
        lbl.textContent = desired === 'sprites'
          ? ` ${i18n ? i18n.t('Ultra 2D') : 'Ultra 2D'}`
          : ` ${i18n ? i18n.t('2D Vector') : '2D Vec'}`;
      }
      const sel = document.getElementById('setting-render-mode');
      if (sel) sel.value = desired;

      if (announce) {
        const msg = desired === 'sprites' ? '🎨 Ultra 2D Mode (Auto-Tiled + Dynamic Lighting)' : '🎨 2D Crisp Vector Mode';
        this.showToast(msg, '#00e5ff', 1800);
      }
    }

    copyTextToClipboard(text, successMsg = '📋 Copied to clipboard!') {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => this.showToast(successMsg, '#00e676', 2800))
          .catch(() => this.showToast('Copy blocked by browser — try HTTPS.', '#ffab00', 2400));
      } else {
        this.showToast(successMsg, '#00e5ff', 2400);
      }
    }

    getTotalCampaignStars() {
      const allLvls = window.ArgonLevels ? window.ArgonLevels.CAMPAIGN_LEVELS : [];
      return allLvls.reduce((sum, l) => sum + (this.levelStars[l.id] || 0), 0);
    }

    getResumeLevelIndex() {
      const allLvls = window.ArgonLevels ? window.ArgonLevels.CAMPAIGN_LEVELS : [];
      for (let i = 0; i < allLvls.length; i++) {
        if (this.completedLevels[allLvls[i].id] === undefined) return i;
      }
      return this.currentLevelIndex || 0;
    }

    applyShakeSetting(level) {
      const map = { off: 0, subtle: 0.65, full: 1.1 };
      const scale = map[level] !== undefined ? map[level] : 0.65;
      if (this.renderer) this.renderer.shakeScale = scale;
    }

    checkCodexDiscoveries() {
      if (!window.ArgonCodex || !this.engine) return;
      // Don't overlap with Boot Camp tutorial
      if (window.ArgonTutorial && window.ArgonTutorial.active) {
        this.hideDiscoveryCard();
        return;
      }
      const queued = window.ArgonCodex.queueNewForEngine(this.engine);
      if (queued.length > 0) {
        this.renderDiscoveryCard();
      } else {
        this.hideDiscoveryCard();
      }
    }

    hideDiscoveryCard() {
      const card = document.getElementById('discovery-card');
      if (card) card.classList.add('hidden');
      if (window.ArgonCodex) window.ArgonCodex.dismissAll();
    }

    advanceDiscoveryCard() {
      if (!window.ArgonCodex) return;
      const next = window.ArgonCodex.advance();
      if (next) {
        this.renderDiscoveryCard();
      } else {
        this.hideDiscoveryCard();
      }
    }

    renderDiscoveryCard() {
      const card = document.getElementById('discovery-card');
      const entry = window.ArgonCodex && window.ArgonCodex.activeEntry;
      if (!card || !entry) {
        if (card) card.classList.add('hidden');
        return;
      }
      const isAr = window.ArgonI18n && window.ArgonI18n.isAr();
      const remaining = (window.ArgonCodex.queue && window.ArgonCodex.queue.length) || 0;

      card.classList.remove('hidden', 'cat-monster', 'cat-hazard', 'cat-prop');
      card.classList.add(`cat-${entry.category}`);

      const tagLabels = {
        monster: isAr ? 'وحش جديد' : 'NEW MONSTER',
        hazard: isAr ? 'خطر جديد' : 'NEW HAZARD',
        prop: isAr ? 'أداة جديدة' : 'NEW PROP'
      };
      const tagEl = document.getElementById('discovery-tag');
      const cntEl = document.getElementById('discovery-count');
      const titEl = document.getElementById('discovery-title');
      const howEl = document.getElementById('discovery-how');
      const tipEl = document.getElementById('discovery-tip');
      const btnEl = document.getElementById('discovery-next-btn');
      const icoEl = document.getElementById('discovery-icon-canvas');

      if (tagEl) tagEl.textContent = tagLabels[entry.category] || 'INTEL';
      if (cntEl) cntEl.textContent = remaining > 0 ? `+${remaining} more` : '';
      if (titEl) titEl.textContent = isAr ? entry.nameAr : entry.name;
      if (howEl) howEl.textContent = isAr ? entry.howAr : entry.how;
      if (tipEl) tipEl.textContent = `${isAr ? 'نصيحة: ' : 'Tip: '}${isAr ? entry.tipAr : entry.tip}`;
      if (btnEl) btnEl.textContent = remaining > 0 ? (isAr ? 'التالي ←' : 'Next →') : (isAr ? 'فهمت' : 'Got it');
      if (icoEl) {
        icoEl.setAttribute('data-preview', entry.preview);
        this.renderer.renderLegendIcons();
      }
    }

    openFieldGuide() {
      if (!window.ArgonCodex) return;
      const isAr = window.ArgonI18n && window.ArgonI18n.isAr();
      const presentIds = window.ArgonCodex.getPresentIds(this.engine);

      const renderList = (containerId, entries) => {
        const el = document.getElementById(containerId);
        if (!el) return;
        el.innerHTML = '';
        for (const item of entries) {
          const row = document.createElement('div');
          row.className = 'codex-item';
          row.innerHTML = `
            <canvas class="legend-canvas-icon" width="46" height="46" data-preview="${item.preview}" style="flex-shrink:0;"></canvas>
            <div>
              <div class="codex-item-title"></div>
              <div class="codex-item-how"></div>
              <div class="codex-item-tip"></div>
            </div>
          `;
          row.querySelector('.codex-item-title').textContent = isAr ? item.nameAr : item.name;
          row.querySelector('.codex-item-how').textContent = isAr ? item.howAr : item.how;
          row.querySelector('.codex-item-tip').textContent = `${isAr ? 'نصيحة: ' : 'Tip: '}${isAr ? item.tipAr : item.tip}`;
          el.appendChild(row);
        }
      };

      const sectorSec = document.getElementById('guide-current-sector');
      if (sectorSec) {
        if (presentIds.length > 0) {
          sectorSec.classList.remove('hidden');
          renderList('guide-sector-grid', presentIds.map(id => window.ArgonCodex.getEntry(id)).filter(Boolean));
        } else {
          sectorSec.classList.add('hidden');
        }
      }

      renderList('guide-monsters-grid', window.ArgonCodex.ENTRIES.filter(e => e.category === 'monster'));
      renderList('guide-props-grid', window.ArgonCodex.ENTRIES.filter(e => e.category !== 'monster'));

      this.openModal('guide-overlay');
      this.renderer.renderLegendIcons();
    }

    updateTitlePlayButton() {
      const btn = document.getElementById('title-play-btn');
      if (!btn || !window.ArgonLevels) return;
      const allLvls = window.ArgonLevels.CAMPAIGN_LEVELS || [];
      const cleared = Object.keys(this.completedLevels || {}).length;
      const idx = this.getResumeLevelIndex();
      const target = allLvls[idx];
      if (cleared > 0 && target) {
        btn.textContent = `▶ Continue · ${target.code}`;
      } else {
        btn.textContent = window.ArgonI18n ? window.ArgonI18n.t('▶ Play Now') : '▶ Play Now';
      }
    }

    async openLeaderboardModal(mode = 'daily', preloadedData = null) {
      if (!window.ArgonLeaderboard) return;
      this._lbMode = mode === 'alltime' ? 'alltime' : 'daily';
      const boardKey = this._lbMode === 'daily'
        ? window.ArgonLeaderboard.getTodayBoardKey()
        : 'ALLTIME';

      const tabDaily = document.getElementById('lb-tab-daily');
      const tabAll = document.getElementById('lb-tab-alltime');
      if (tabDaily) tabDaily.classList.toggle('accent', this._lbMode === 'daily');
      if (tabAll) tabAll.classList.toggle('accent', this._lbMode === 'alltime');

      const eye = document.getElementById('lb-eyebrow');
      if (eye) {
        eye.textContent = this._lbMode === 'daily'
          ? `GLOBAL DAILY SEED • ${boardKey}`
          : 'ALL-TIME ENDLESS DESCENT HALL OF FAME';
      }

      const csInput = document.getElementById('lb-callsign-input');
      if (csInput) csInput.value = window.ArgonLeaderboard.callsign;

      const wrap = document.getElementById('lb-table-wrap');
      if (wrap && !preloadedData) {
        wrap.innerHTML = '<div class="lb-empty">⏳ Fetching Global Deep-Core rankings...</div>';
      }
      this.openModal('leaderboard-overlay');

      const data = preloadedData || await window.ArgonLeaderboard.fetchBoard(boardKey);
      this.renderLeaderboardData(data);
    }

    renderLeaderboardData(data) {
      const badge = document.getElementById('lb-source-badge');
      const rankBanner = document.getElementById('lb-my-rank-banner');
      const wrap = document.getElementById('lb-table-wrap');
      if (!wrap) return;

      const isGlobal = data && data.source === 'global';
      if (badge) {
        badge.textContent = isGlobal ? '🌐 GITHUB LIVE' : '💾 LOCAL / OFFLINE';
        badge.classList.toggle('local', !isGlobal);
      }

      const lastRun = window.ArgonLeaderboard && (data && data.myEntry ? Object.assign({ board: data.board }, data.myEntry) : window.ArgonLeaderboard.lastRun);
      const ghBtn = document.getElementById('lb-github-submit-btn');
      const shareScoreBtn = document.getElementById('lb-share-score-btn');
      if (ghBtn) {
        if (lastRun && lastRun.score > 0) {
          ghBtn.classList.remove('hidden');
          ghBtn.onclick = () => {
            const url = window.ArgonLeaderboard.buildGitHubSubmitUrl(lastRun);
            if (url) window.open(url, '_blank', 'noopener,noreferrer');
          };
        } else {
          ghBtn.classList.add('hidden');
        }
      }
      if (shareScoreBtn) {
        if (lastRun && lastRun.score > 0) {
          shareScoreBtn.classList.remove('hidden');
          shareScoreBtn.onclick = () => {
            const hash = window.ArgonLeaderboard.encodeScoreHash(lastRun);
            if (!hash) return;
            const isFileProto = window.location.protocol === 'file:' || !window.location.origin || window.location.origin === 'null';
            const url = isFileProto ? hash : `${window.location.origin}${window.location.pathname}${hash}`;
            this.copyTextToClipboard(url, '🔗 Friend Score Challenge link copied! Send it to compete.');
          };
        } else {
          shareScoreBtn.classList.add('hidden');
        }
      }

      if (rankBanner) {
        if (data && data.myRank && data.myEntry) {
          rankBanner.classList.remove('hidden');
          rankBanner.textContent = `🎖️ Your Rank: #${data.myRank} of ${data.totalPlayers} • Depth ${data.myEntry.depth} • ${data.myEntry.score.toLocaleString()} pts`;
        } else {
          rankBanner.classList.add('hidden');
        }
      }

      const entries = (data && Array.isArray(data.entries)) ? data.entries : [];
      if (entries.length === 0) {
        wrap.innerHTML = '<div class="lb-empty">⛏️ No runs submitted on this board yet. Launch Today\'s Daily Run to claim #1!</div>';
        return;
      }

      const ROBOT_LABELS = { robot1: 'Rusty', robot2: 'Sparky', robot3: 'Vulcan', robot4: 'Aero' };
      const table = document.createElement('table');
      table.className = 'lb-table';
      table.innerHTML = `
        <thead>
          <tr>
            <th>#</th>
            <th>Pilot</th>
            <th>Depth</th>
            <th>Score</th>
            <th>Combo</th>
            <th>Rig</th>
          </tr>
        </thead>
        <tbody></tbody>
      `;
      const tbody = table.querySelector('tbody');
      const myId = window.ArgonLeaderboard ? window.ArgonLeaderboard.playerId : '';
      const toFlag = window.ArgonLeaderboard ? window.ArgonLeaderboard.countryCodeToFlag : () => '';

      for (const row of entries) {
        const tr = document.createElement('tr');
        if (row.playerId === myId) tr.className = 'me';
        const medal = row.rank === 1 ? '🥇' : (row.rank === 2 ? '🥈' : (row.rank === 3 ? '🥉' : `#${row.rank}`));
        const flag = toFlag(row.country);
        const mutIcons = (row.mutators || []).map(m => m === 'volatile' ? '🧨' : (m === 'magma' ? '🌋' : '💀')).join('');

        const tdRank = document.createElement('td');
        tdRank.className = 'lb-rank-cell';
        tdRank.textContent = medal;

        const tdName = document.createElement('td');
        tdName.textContent = `${flag ? flag + ' ' : ''}${row.callsign || 'Miner'}${mutIcons ? ' ' + mutIcons : ''}`;

        const tdDepth = document.createElement('td');
        tdDepth.textContent = `D${row.depth}`;

        const tdScore = document.createElement('td');
        tdScore.className = 'lb-score-cell';
        tdScore.textContent = (row.score || 0).toLocaleString();

        const tdCombo = document.createElement('td');
        tdCombo.textContent = `×${row.maxCombo || 1}`;

        const tdRig = document.createElement('td');
        tdRig.textContent = ROBOT_LABELS[row.robotId] || 'Rusty';

        tr.append(tdRank, tdName, tdDepth, tdScore, tdCombo, tdRig);
        tbody.appendChild(tr);
      }

      wrap.innerHTML = '';
      wrap.appendChild(table);
    }

    openEndlessSetupModal() {
      if (!this.endless || !window.ArgonEndless) return;
      const listEl = document.getElementById('endless-mutator-list');
      const multEl = document.getElementById('endless-mult-pill');
      const isAr = window.ArgonI18n && window.ArgonI18n.isAr();

      const updateMult = () => {
        let mult = 1.0;
        for (const m of window.ArgonEndless.MUTATORS) {
          if (this._selectedMutators.has(m.id)) mult += m.bonus;
        }
        if (multEl) multEl.textContent = `Score Multiplier: ${mult.toFixed(2)}×`;
      };

      if (listEl) {
        listEl.innerHTML = '';
        for (const m of window.ArgonEndless.MUTATORS) {
          const active = this._selectedMutators.has(m.id);
          const row = document.createElement('div');
          row.className = 'mutator-row' + (active ? ' active' : '');
          row.innerHTML = `
            <div style="display:flex; align-items:center; gap:10px;">
              <span style="font-size:1.3rem;">${m.icon}</span>
              <div>
                <div style="font-size:0.86rem; font-weight:800; color:#fff;">${isAr ? m.nameAr : m.name}</div>
                <div style="font-size:0.72rem; color:var(--text-muted);">${isAr ? m.descAr : m.desc}</div>
              </div>
            </div>
            <span class="mutator-bonus">+${Math.round(m.bonus * 100)}%</span>
          `;
          row.addEventListener('click', () => {
            if (this._selectedMutators.has(m.id)) this._selectedMutators.delete(m.id);
            else this._selectedMutators.add(m.id);
            row.classList.toggle('active', this._selectedMutators.has(m.id));
            updateMult();
          });
          listEl.appendChild(row);
        }
      }
      updateMult();
      this.openModal('endless-setup-overlay');
    }

    openMasteryLab() {
      if (!window.ArgonMastery) return;
      const totalStars = this.getTotalCampaignStars();
      const eStats = (this.endless && this.endless.stats) || {};
      const available = window.ArgonMastery.getAvailableShards(
        totalStars,
        eStats.bestDepth || 0,
        eStats.totalClears || 0
      );
      const badge = document.getElementById('mastery-shards-badge');
      if (badge) badge.textContent = `💠 ${available} Shards`;

      const campToggle = document.getElementById('mastery-campaign-toggle');
      if (campToggle) campToggle.checked = Boolean(window.ArgonMastery.state.enabledInCampaign);

      const grid = document.getElementById('mastery-nodes-grid');
      const isAr = window.ArgonI18n && window.ArgonI18n.isAr();
      if (grid) {
        grid.innerHTML = '';
        for (const node of window.ArgonMastery.NODES) {
          const unlocked = window.ArgonMastery.isUnlocked(node.robotId);
          const canAfford = !unlocked && available >= node.cost;
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'upgrade-card' + (unlocked ? ' unlocked' : '');
          card.innerHTML = `
            <div class="upgrade-card-icon">${node.icon}</div>
            <div class="upgrade-card-title">${isAr ? node.titleAr : node.title}</div>
            <div class="upgrade-card-desc">${isAr ? node.descAr : node.desc}</div>
            <div style="margin-top:8px; font-size:0.74rem; font-weight:900; color:${unlocked ? '#69f0ae' : (canAfford ? '#00e5ff' : '#94a3b8')};">
              ${unlocked ? '✓ MK.II ACTIVE' : `💠 Unlock (${node.cost} Shards)`}
            </div>
          `;
          card.addEventListener('click', () => {
            if (unlocked) {
              this.showToast(`${node.icon} ${node.title} is already unlocked!`, '#69f0ae', 1800);
              return;
            }
            const res = window.ArgonMastery.unlock(node.robotId, available);
            if (res.ok) {
              if (window.ArgonAudio) window.ArgonAudio.playPowerupChime();
              this.setRobotCharacter(this.settings.selectedRobot || 'robot1', true);
              this.showToast(`🧬 Unlocked ${node.title}!`, '#ea80fc', 2800);
              this.openMasteryLab();
            } else {
              this.showToast(`Need ${node.cost} Core Shards (you have ${available}). Earn Stars or Endless Depths!`, '#ffab00', 2600);
            }
          });
          grid.appendChild(card);
        }
      }
      this.openModal('mastery-overlay');
    }

    startEndlessRun(isDaily = false, mutators = null) {
      if (!this.endless) return;
      this.closeAllModals();
      if (this.editor && this.editor.active) this.editor.closeEditor();
      const chosen = Array.isArray(mutators) ? mutators : Array.from(this._selectedMutators || []);
      const lvl = this.endless.startRun(isDaily, chosen);
      this.engine.setRunUpgrades(this.endless.upgrades);
      this.startLevelObject(lvl, false);
      const mult = this.endless.getScoreMultiplier();
      const multStr = mult > 1 ? ` (${mult.toFixed(2)}× Score)` : '';
      const label = isDaily
        ? `📅 Daily Deep-Core (${lvl.seed})${multStr}`
        : `🔥 Endless Descent — Depth 1${multStr}`;
      this.showToast(label, '#ffea00', 2600);
    }

    openUpgradeDraftModal() {
      if (!this.endless) return;
      const choices = this.endless.rollUpgradeChoices();
      const i18n = window.ArgonI18n;
      const isAr = i18n && i18n.isAr();
      const isBossDraft = this.endless.depth % 5 === 0;
      const eye = document.getElementById('draft-depth-eyebrow');
      const stats = document.getElementById('draft-run-stats');
      const grid = document.getElementById('upgrade-draft-cards');
      if (eye) {
        eye.textContent = isBossDraft
          ? `🏆 BOSS DEPTH ${this.endless.depth} CLEARED • EPIC RELIC DRAFT!`
          : `ENDLESS DESCENT • DEPTH ${this.endless.depth} CLEARED!`;
      }
      if (stats) stats.textContent = `Total Score: ${this.endless.totalScore.toLocaleString()} (${this.endless.getScoreMultiplier().toFixed(2)}×) • Best Depth: ${this.endless.stats.bestDepth}`;
      if (grid) {
        grid.innerHTML = '';
        for (const up of choices) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'upgrade-card' + (up.epic ? ' epic' : '');
          const ico = document.createElement('div');
          ico.className = 'upgrade-card-icon';
          ico.textContent = up.icon;
          const tit = document.createElement('div');
          tit.className = 'upgrade-card-title';
          tit.textContent = isAr ? up.titleAr : up.title;
          const desc = document.createElement('div');
          desc.className = 'upgrade-card-desc';
          desc.textContent = isAr ? up.descAr : up.desc;
          btn.append(ico, tit, desc);
          btn.addEventListener('click', () => {
            const nextLvl = this.endless.applyUpgradeAndAdvance(up.id);
            this.engine.setRunUpgrades(this.endless.upgrades);
            this.closeAllModals();
            this.startLevelObject(nextLvl, false);
            this.showToast(`${up.icon} ${isAr ? up.titleAr : up.title} installed! Depth ${nextLvl.depth}`, '#ffea00', 2600);
          });
          grid.appendChild(btn);
        }
      }
      this.openModal('upgrade-draft-overlay');
    }

    closeAllOverlays() {
      this.closeAllModals();
    }

    loadLevelObject(lvl) {
      this.startLevelObject(lvl);
    }

    initV2Systems() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', fn);
      };

      // Bilingual EN / العربية RTL
      if (window.ArgonI18n) {
        window.ArgonI18n.applyToDOM();
        window.ArgonI18n.onChange(() => {
          this.setRenderMode(this.renderMode, false);
          this.updateTitlePlayButton();
          const titleLangBtn = document.getElementById('title-lang-btn');
          if (titleLangBtn) titleLangBtn.textContent = window.ArgonI18n.isAr() ? 'EN' : 'عربي';
          if (window.ArgonTutorial && window.ArgonTutorial.active) window.ArgonTutorial.render();
          if (window.ArgonCodex && window.ArgonCodex.activeEntry) this.renderDiscoveryCard();
          this.updateHUD(true);
        });
      }
      bind('btn-lang', () => {
        if (window.ArgonI18n) window.ArgonI18n.toggleLang();
      });
      const langSel = document.getElementById('setting-lang-select');
      if (langSel) {
        langSel.addEventListener('change', e => {
          if (window.ArgonI18n) window.ArgonI18n.setLang(e.target.value);
        });
      }

      // Render engine & EVA Voice settings
      const renderSel = document.getElementById('setting-render-mode');
      if (renderSel) {
        renderSel.addEventListener('change', e => this.setRenderMode(e.target.value, true));
      }
      const evaToggle = document.getElementById('setting-eva-toggle');
      if (evaToggle && window.ArgonEVA) {
        evaToggle.checked = window.ArgonEVA.enabled;
        evaToggle.addEventListener('change', e => {
          window.ArgonEVA.setEnabled(e.target.checked);
          this.settings.evaVoice = e.target.checked;
          this.saveAppSettings();
        });
      }

      // Softlock banner quick actions
      bind('softlock-rewind-btn', () => {
        if (this.engine.rewindTime()) {
          if (window.ArgonEVA) window.ArgonEVA.speak('EVA_REWIND');
          if (window.ArgonTutorial) window.ArgonTutorial.notifyAction('REWIND');
          this.updateHUD(true);
        }
      });
      bind('softlock-retry-btn', () => this.restartCurrentLevel());

      // Interactive 5-Step Boot-Camp + Endless Descent 2.0 / Daily Run + Mastery Lab + Global Leaderboard
      bind('title-endless-btn', () => this.openEndlessSetupModal());
      bind('title-daily-btn', () => this.startEndlessRun(true, []));
      bind('title-leaderboard-btn', () => this.openLeaderboardModal('daily'));
      bind('btn-leaderboard', () => this.openLeaderboardModal('daily'));
      bind('lb-close-btn', () => this.closeAllModals());
      bind('lb-tab-daily', () => this.openLeaderboardModal('daily'));
      bind('lb-tab-alltime', () => this.openLeaderboardModal('alltime'));
      bind('lb-play-daily-btn', () => this.startEndlessRun(true, []));
      bind('lb-callsign-save-btn', () => {
        const inp = document.getElementById('lb-callsign-input');
        if (!inp || !window.ArgonLeaderboard) return;
        const res = window.ArgonLeaderboard.setCallsign(inp.value);
        if (res.ok) {
          inp.value = res.callsign;
          this.showToast(`🪪 Pilot callsign set to "${res.callsign}"`, '#00e676', 2200);
        } else {
          this.showToast('Callsign must be 2–16 characters.', '#ffab00', 2200);
        }
      });
      bind('endless-setup-close-btn', () => this.closeAllModals());
      bind('endless-launch-btn', () => this.startEndlessRun(false, Array.from(this._selectedMutators)));
      bind('endless-launch-daily-btn', () => this.startEndlessRun(true, Array.from(this._selectedMutators)));

      bind('title-mastery-btn', () => this.openMasteryLab());
      bind('mastery-close-btn', () => this.closeAllModals());
      const masteryToggle = document.getElementById('mastery-campaign-toggle');
      if (masteryToggle && window.ArgonMastery) {
        masteryToggle.checked = Boolean(window.ArgonMastery.state.enabledInCampaign);
        masteryToggle.addEventListener('change', e => {
          window.ArgonMastery.setEnabledInCampaign(e.target.checked);
          this.setRobotCharacter(this.settings.selectedRobot || 'robot1', true);
        });
      }

      bind('title-bootcamp-btn', () => {
        this.closeAllModals();
        this.startCampaignLevel(0, false);
        if (window.ArgonTutorial) window.ArgonTutorial.start();
      });
      bind('bootcamp-next-btn', () => {
        if (window.ArgonTutorial) window.ArgonTutorial.nextStep();
      });
      bind('bootcamp-skip-btn', () => {
        if (window.ArgonTutorial) window.ArgonTutorial.stop(true);
      });

      // Hook HUD rewind & super buttons to EVA + Boot-Camp notifications
      bind('btn-rewind', () => {
        if (window.ArgonEVA) window.ArgonEVA.speak('EVA_REWIND');
        if (window.ArgonTutorial) window.ArgonTutorial.notifyAction('REWIND');
      });
      bind('btn-super', () => {
        if (window.ArgonEVA) window.ArgonEVA.speak('EVA_OVERDRIVE');
        if (window.ArgonTutorial) window.ArgonTutorial.notifyAction('SUPER');
      });

      // Serverless WebRTC P2P Multiplayer
      if (this.net) {
        this.net.attachApp(this);
        const statusPill = document.getElementById('p2p-status-pill');
        const sigBox = document.getElementById('p2p-signal-box');
        const chatLog = document.getElementById('p2p-chat-log');
        const modeSel = document.getElementById('p2p-mode-select');

        this.net.onStatusChange = (msg, connected) => {
          if (statusPill) {
            statusPill.textContent = String(msg).toUpperCase();
            statusPill.classList.toggle('open', Boolean(connected));
          }
          const raceHud = document.getElementById('p2p-race-hud');
          if (raceHud) raceHud.classList.toggle('hidden', !this.net.isRace());
        };

        this.net.onChat = (from, text) => {
          if (chatLog) {
            const line = document.createElement('div');
            line.textContent = `[${from}] ${text}`;
            chatLog.appendChild(line);
            chatLog.scrollTop = chatLog.scrollHeight;
          }
          this.showToast(`💬 ${from}: ${text}`, '#00e5ff', 2800);
        };

        bind('btn-p2p', () => this.openModal('p2p-overlay'));
        bind('title-p2p-btn', () => this.openModal('p2p-overlay'));
        bind('p2p-close-btn', () => this.closeAllModals());

        bind('p2p-create-btn', async () => {
          try {
            const mode = modeSel ? modeSel.value : 'coop';
            const res = await this.net.createOffer(mode);
            if (sigBox) sigBox.value = res.url;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(res.url).catch(() => {});
            }
            this.showToast('🔗 Invite link copied! Send it to your peer.', '#00e676', 3200);
          } catch (err) {
            this.showToast(`P2P Error: ${err.message}`, '#ff2a54', 3200);
          }
        });

        bind('p2p-join-btn', async () => {
          try {
            const res = await this.net.acceptOffer(sigBox ? sigBox.value : '');
            if (sigBox) sigBox.value = res.code;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(res.code).catch(() => {});
            }
            this.showToast('📋 Reply code copied! Send it back to Host.', '#00e5ff', 3200);
          } catch (err) {
            this.showToast(`Join Error: ${err.message}`, '#ff2a54', 3200);
          }
        });

        bind('p2p-answer-btn', async () => {
          try {
            await this.net.acceptAnswer(sigBox ? sigBox.value : '');
            this.showToast('🤝 Connecting peer...', '#00e676', 2400);
          } catch (err) {
            this.showToast(`Answer Error: ${err.message}`, '#ff2a54', 3200);
          }
        });

        bind('p2p-disconnect-btn', () => {
          this.net.disconnect();
          this.showToast('Disconnected from P2P session.', '#ffab00', 2200);
        });

        const sendChat = () => {
          const inp = document.getElementById('p2p-chat-input');
          if (!inp || !inp.value.trim()) return;
          this.net.sendChat(inp.value);
          inp.value = '';
        };
        bind('p2p-chat-send-btn', sendChat);
        const chatInp = document.getElementById('p2p-chat-input');
        if (chatInp) {
          chatInp.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
          });
        }

        const firePing = () => {
          if (this.engine && this.engine.miner) {
            this.net.sendPing(this.engine.miner.x, this.engine.miner.y);
          }
        };
        bind('p2p-modal-ping-btn', firePing);
        bind('btn-p2p-ping', firePing);

        // Auto-detect incoming #p2p=... invite link on boot
        const incomingInvite = this.net.checkUrlInvite();
        if (incomingInvite) {
          if (sigBox) sigBox.value = window.location.href;
          this.openModal('p2p-overlay');
          this.showToast('🌐 P2P Invite detected! Click Join Room.', '#00e5ff', 3500);
        }
      }
    }

    updateRobotCardsState() {
      document.querySelectorAll('.robot-card').forEach(card => {
        const key = card.getAttribute('data-robot') || 'robot1';
        const check = this.isRobotUnlocked(key);
        card.classList.toggle('locked', !check.unlocked);
        if (!check.unlocked && check.reqDesc) {
          card.setAttribute('title', check.reqDesc);
        } else {
          card.removeAttribute('title');
        }
      });
    }

    setRobotCharacter(key, silent = false) {
      const check = this.isRobotUnlocked(key);
      if (!check.unlocked) {
        if (!silent) {
          this.showToast(check.reqDesc, '#ffd600', 2600);
        }
        return;
      }
      const selected = this.renderer.setRobot(key);
      const spec = this.engine.setRobotId(selected);
      this.settings.selectedRobot = selected;
      this.saveAppSettings();

      const lbl = document.getElementById('robot-select-label');
      if (lbl) lbl.textContent = ` ${spec.name}`;
      document.querySelectorAll('.robot-card').forEach(card => {
        card.classList.toggle('active', card.getAttribute('data-robot') === selected);
      });
      const perkBanner = document.getElementById('robot-perk-banner');
      if (perkBanner) {
        perkBanner.textContent = '';
        const strong = document.createElement('strong');
        strong.textContent = `${spec.name.toUpperCase()} · `;
        perkBanner.appendChild(strong);
        perkBanner.appendChild(document.createTextNode(spec.perkDesc));
      }
      this.renderer.renderLegendIcons();
      this.updateHUD(true);
      if (!silent) {
        this.showToast(`🤖 ${spec.name}: ${spec.perkShort}`, spec.color || '#00e5ff', 2200);
      }
    }

    cycleRobotCharacter() {
      const order = ['robot1', 'robot2', 'robot3', 'robot4'];
      const idx = order.indexOf(this.renderer.selectedRobot);
      for (let i = 1; i <= order.length; i++) {
        const next = order[(idx + i) % order.length];
        if (this.isRobotUnlocked(next).unlocked) {
          this.setRobotCharacter(next);
          break;
        }
      }
    }

    openLevelSelect(campaignIdOverride = null) {
      if (campaignIdOverride) {
        this.selectedCampaignId = campaignIdOverride;
      }
      const tabsRow = document.getElementById('campaign-tabs-row');
      const subBar = document.getElementById('campaign-subtitle-bar');
      const grid = document.getElementById('campaign-levels-grid');
      const totalBadge = document.getElementById('total-stars-badge');
      grid.innerHTML = '';

      const allLvls = window.ArgonLevels.CAMPAIGN_LEVELS;
      const totalEarnedStars = allLvls.reduce((sum, l) => sum + (this.levelStars[l.id] || 0), 0);
      if (totalBadge) {
        totalBadge.textContent = `⭐ ${totalEarnedStars} / ${allLvls.length * 3}`;
      }

      const campaigns = window.ArgonLevels.CAMPAIGNS || [
        { id: 1, title: 'Campaign 1: Deep Core Awakening', shortTitle: 'Campaign 1', subtitle: 'Standard Progression', badge: 'STANDARD' }
      ];

      // Vertical Subterranean Descent Map (Depth 0m -> 6,000m)
      const shaft = document.getElementById('descent-shaft');
      if (shaft) {
        const BIOME_COLORS = {
          1: '#e0884d',
          2: '#38bdf8',
          3: '#f97316',
          4: '#00e676',
          5: '#ffd740',
          6: '#18ffff',
          7: '#ea80fc'
        };
        shaft.innerHTML = '';
        campaigns.forEach((camp, idx) => {
          const campLvls = allLvls.filter(l => (l.campaignId || 1) === camp.id);
          const campStars = campLvls.reduce((sum, l) => sum + (this.levelStars[l.id] || 0), 0);
          const node = document.createElement('button');
          node.type = 'button';
          node.className = 'descent-node' + (camp.id === this.selectedCampaignId ? ' active' : '');
          const col = BIOME_COLORS[camp.id] || '#00e5ff';
          node.style.borderLeftColor = col;
          node.innerHTML = `
            <span class="descent-depth" style="color:${col};">-${idx * 1000}m</span>
            <span class="descent-name">${camp.shortTitle || camp.title}</span>
            <span class="descent-stars">⭐ ${campStars}/${campLvls.length * 3}</span>
          `;
          node.addEventListener('click', () => this.openLevelSelect(camp.id));
          shaft.appendChild(node);
        });
      }

      if (tabsRow) {
        tabsRow.innerHTML = '';
        campaigns.forEach(camp => {
          const campLvls = allLvls.filter(l => (l.campaignId || 1) === camp.id);
          const clearedCount = campLvls.filter(l => this.completedLevels[l.id] !== undefined).length;
          const campStars = campLvls.reduce((sum, l) => sum + (this.levelStars[l.id] || 0), 0);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'campaign-tab-btn' + (camp.id === this.selectedCampaignId ? ' active' : '');
          btn.innerHTML = `
            <div class="campaign-tab-top">
              <span class="campaign-tab-badge">${camp.badge}</span>
              <span class="campaign-tab-progress">✓ ${clearedCount}/${campLvls.length} • ⭐ ${campStars}/${campLvls.length * 3}</span>
            </div>
            <div class="campaign-tab-title">${camp.shortTitle || camp.title}</div>
          `;
          btn.addEventListener('click', () => {
            this.openLevelSelect(camp.id);
          });
          tabsRow.appendChild(btn);
        });
      }

      const activeCamp = campaigns.find(c => c.id === this.selectedCampaignId) || campaigns[0];
      if (subBar && activeCamp) {
        subBar.textContent = '';
        const strong = document.createElement('strong');
        strong.style.color = 'var(--argon-cyan)';
        strong.textContent = `${activeCamp.title}: `;
        subBar.appendChild(strong);
        subBar.appendChild(document.createTextNode(activeCamp.subtitle || ''));
      }

      allLvls.forEach((lvl, idx) => {
        if ((lvl.campaignId || 1) !== this.selectedCampaignId) return;
        const bestTime = this.completedLevels[lvl.id];
        const hasBest = bestTime !== undefined;
        const earnedStars = this.levelStars[lvl.id] || 0;
        const starsHtml = '⭐'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);
        const card = document.createElement('div');
        card.className = 'level-card' + (hasBest ? ' completed' : '');
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');

        const tagsHtml = (lvl.tags || [])
          .map(t => {
            const cls = t.toLowerCase().split(' ')[0];
            return `<span class="hazard-tag ${cls}">${t}</span>`;
          })
          .join('');

        card.innerHTML = `
          <div>
            <div class="level-card-top">
              <span class="level-card-num">${lvl.code}</span>
              <span class="level-card-stars" title="Mastery Stars (Par: ${this.formatTime(lvl.parTime || 45)})">${starsHtml}</span>
              <span class="level-card-status">${hasBest ? `✓ ${this.formatTime(bestTime)}` : `💎 ${lvl.gemsRequired}`}</span>
            </div>
            <div class="level-card-title"></div>
            <div class="level-card-desc"></div>
          </div>
          <div class="level-card-tags">${tagsHtml}</div>
        `;
        card.querySelector('.level-card-title').textContent = lvl.name;
        card.querySelector('.level-card-desc').textContent = lvl.subtitle;

        const launch = () => {
          this.closeAllModals();
          this.startCampaignLevel(idx);
        };
        card.addEventListener('click', launch);
        card.addEventListener('keydown', e => {
          if (e.code === 'Enter' || e.code === 'Space') {
            e.preventDefault();
            launch();
          }
        });
        grid.appendChild(card);
      });

      // Custom Workshop Levels (safe DOM text insertion prevents XSS)
      const customList = window.ArgonLevels.getCustomLevels();
      const customSec = document.getElementById('custom-levels-section');
      const customGrid = document.getElementById('custom-levels-grid');
      customGrid.innerHTML = '';

      if (customList.length > 0) {
        customSec.classList.remove('hidden');
        customList.forEach(cLvl => {
          const cols = cLvl.grid && cLvl.grid[0] ? cLvl.grid[0].length : 0;
          const rows = cLvl.grid ? cLvl.grid.length : 0;
          const card = document.createElement('div');
          card.className = 'level-card';
          card.innerHTML = `
            <div>
              <div class="level-card-top">
                <span class="level-card-num">WORKSHOP</span>
                <span class="level-card-status">💎 ${Number(cLvl.gemsRequired) || 1}</span>
              </div>
              <div class="level-card-title"></div>
              <div class="level-card-desc">Custom ${cols}×${rows} Sector</div>
            </div>
            <div style="display:flex; gap:6px; margin-top:6px;">
              <button type="button" class="hud-btn accent play-c-btn">▶ Play</button>
              <button type="button" class="hud-btn edit-c-btn">🛠 Edit</button>
              <button type="button" class="hud-btn danger-btn del-c-btn" aria-label="Delete custom level">✕</button>
            </div>
          `;
          card.querySelector('.level-card-title').textContent = cLvl.name || 'Custom Cavern';

          card.querySelector('.play-c-btn').addEventListener('click', e => {
            e.stopPropagation();
            this.closeAllModals();
            this.startLevelObject(window.ArgonLevels.cloneLevel(cLvl));
          });
          card.querySelector('.edit-c-btn').addEventListener('click', e => {
            e.stopPropagation();
            this.closeAllModals();
            this.editor.openEditor(cLvl);
          });
          card.querySelector('.del-c-btn').addEventListener('click', e => {
            e.stopPropagation();
            if (confirm(`Delete custom level "${cLvl.name || 'Custom Cavern'}"?`)) {
              window.ArgonLevels.deleteCustomLevel(cLvl.id);
              this.openLevelSelect();
            }
          });
          customGrid.appendChild(card);
        });
      } else {
        customSec.classList.add('hidden');
      }

      this.openModal('levels-overlay');
    }

    updateHUD(force = false) {
      const h = this.hud;
      const c = this._hudCache;

      const gemsText = `${this.engine.gemsCollected} / ${this.engine.gemsRequired}`;
      if (force || c.gemsText !== gemsText) {
        c.gemsText = gemsText;
        if (h.gemsEl) h.gemsEl.textContent = gemsText;
      }

      const exitOpen = Boolean(this.engine.exitOpen);
      if (force || c.exitOpen !== exitOpen) {
        c.exitOpen = exitOpen;
        if (h.gemBox) h.gemBox.classList.toggle('ready', exitOpen);
        if (h.exitPill) {
          h.exitPill.textContent = exitOpen ? 'EXIT UNSEALED' : 'EXIT SEALED';
          h.exitPill.classList.toggle('open', exitOpen);
        }
      }

      const superCharges = this.engine.miner.superCharges || 0;
      if (force || c.superCharges !== superCharges) {
        c.superCharges = superCharges;
        if (h.superEl) h.superEl.textContent = String(superCharges);
        if (h.touchSuperSub) h.touchSuperSub.textContent = `${superCharges} Ready`;
      }

      const rewindsLeft = this.engine.rewindsLeft || 0;
      if (force || c.rewindsLeft !== rewindsLeft) {
        c.rewindsLeft = rewindsLeft;
        if (h.rewindsEl) h.rewindsEl.textContent = String(rewindsLeft);
        if (h.touchRewindSub) h.touchRewindSub.textContent = `${rewindsLeft} Left`;
      }

      const shields = this.engine.miner.shields || 0;
      if (force || c.shields !== shields) {
        c.shields = shields;
        if (h.shieldBox && h.shieldsEl) {
          if (shields > 0) {
            h.shieldBox.style.display = 'flex';
            h.shieldsEl.textContent = String(shields);
          } else {
            h.shieldBox.style.display = 'none';
          }
        }
      }

      const bombs = this.engine.miner.bombs || 0;
      if (force || c.bombs !== bombs) {
        c.bombs = bombs;
        if (h.bombBox && h.bombsEl) {
          if (bombs > 0) {
            h.bombBox.style.display = 'flex';
            h.bombsEl.textContent = String(bombs);
            if (h.touchBombBtn) h.touchBombBtn.style.display = 'flex';
          } else {
            h.bombBox.style.display = 'none';
            if (h.touchBombBtn) h.touchBombBtn.style.display = 'none';
          }
        }
      }

      const timeText = this.formatTime(this.engine.elapsedTime);
      if (force || c.timeText !== timeText) {
        c.timeText = timeText;
        if (h.timeEl) h.timeEl.textContent = timeText;
      }

      if (h.parDeltaEl) {
        const hasPar = Boolean(this.currentLevelObj && this.currentLevelObj.parTime && !this.currentLevelObj.isCustom);
        if (hasPar) {
          const par = this.currentLevelObj.parTime;
          const diff = this.engine.elapsedTime - par;
          const tenths = Math.round(diff * 10);
          if (force || c.parTenths !== tenths || c.hasPar !== true) {
            c.parTenths = tenths;
            c.hasPar = true;
            h.parDeltaEl.style.display = 'inline-flex';
            if (diff <= 0) {
              h.parDeltaEl.textContent = `⚡ ${diff.toFixed(1)}s`;
              h.parDeltaEl.style.color = '#00e676';
              h.parDeltaEl.style.borderColor = 'rgba(0, 230, 118, 0.4)';
            } else {
              h.parDeltaEl.textContent = `⏱ +${diff.toFixed(1)}s`;
              h.parDeltaEl.style.color = '#ffb300';
              h.parDeltaEl.style.borderColor = 'rgba(255, 179, 0, 0.4)';
            }
          }
        } else if (force || c.hasPar !== false) {
          c.hasPar = false;
          h.parDeltaEl.style.display = 'none';
        }
      }
    }

    formatTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      const mins = Math.floor(s / 60);
      const rem = s % 60;
      return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
    }

    // ==================== MAIN LOOP ====================
    loop(timestamp) {
      const dt = Math.max(0, Math.min(0.05, (timestamp - this.lastFrameTime) / 1000));
      this.lastFrameTime = timestamp;

      const isEditingStatic = this.editor.active && !this.editor.isTesting;
      const isPausedByModal = this.hasOpenModal();

      if (!isEditingStatic && !isPausedByModal) {
        this.processMovementInput();
        if (!this.net || !this.net.isCoopGuest()) {
          this.engine.update(dt);
        } else {
          // Smooth visual interpolation on Co-op Guest between Host snapshots
          this.engine.updateEffects(dt);
          const l = Math.min(1, dt * 18);
          this.engine.miner.rx += (this.engine.miner.x - this.engine.miner.rx) * l;
          this.engine.miner.ry += (this.engine.miner.y - this.engine.miner.ry) * l;
          if (this.engine.coopMiner) {
            this.engine.coopMiner.rx += (this.engine.coopMiner.x - this.engine.coopMiner.rx) * l;
            this.engine.coopMiner.ry += (this.engine.coopMiner.y - this.engine.coopMiner.ry) * l;
          }
          for (const e of this.engine.entities) {
            e.rx += (e.x - e.rx) * l;
            e.ry += (e.y - e.ry) * l;
          }
        }

        if (this.net) this.net.update(dt);

        // EVA Callouts for exit unseal & shield loss
        if (this.engine.exitOpen && !this._prevExitOpen) {
          if (window.ArgonEVA) window.ArgonEVA.speak('EVA_EXIT_OPEN');
          if (window.ArgonTutorial) window.ArgonTutorial.notifyAction('EXIT_OPEN');
        }
        this._prevExitOpen = Boolean(this.engine.exitOpen);

        const curShields = (this.engine.miner && this.engine.miner.shields) || 0;
        if (this._prevShields > 0 && curShields < this._prevShields && this.engine.miner.alive) {
          if (window.ArgonEVA) window.ArgonEVA.speak('EVA_SHIELD_LOST', { urgent: true });
        }
        this._prevShields = curShields;

        // Clear softlock banner automatically if player rewound out of softlock
        if (this.engine.softlockState && !this.engine.softlockState.softlocked) {
          const slBanner = document.getElementById('softlock-banner');
          if (slBanner && !slBanner.classList.contains('hidden')) {
            slBanner.classList.add('hidden');
            const rewHud = document.getElementById('btn-rewind');
            if (rewHud) rewHud.classList.remove('tut-pulse-ring');
          }
        }

        // Update 1v1 Race HUD bar
        if (this.net && this.net.isRace()) {
          const youPct = Math.min(100, (this.engine.gemsCollected / Math.max(1, this.engine.gemsRequired)) * 100);
          const yb = document.getElementById('race-you-bar');
          const ys = document.getElementById('race-you-stat');
          if (yb) yb.style.width = `${youPct}%`;
          if (ys) ys.textContent = `${this.engine.gemsCollected}/${this.engine.gemsRequired}`;
          if (this.net.rivalState) {
            const rs = this.net.rivalState;
            const rPct = Math.min(100, (rs.gems / Math.max(1, rs.req)) * 100);
            const rb = document.getElementById('race-rival-bar');
            const rst = document.getElementById('race-rival-stat');
            if (rb) rb.style.width = `${rPct}%`;
            if (rst) rst.textContent = `${rs.gems}/${rs.req}`;
          }
        }

        // Trigger haptics on gem pickup or sudden explosion shake
        if (this.engine.gemsCollected > this._prevGemsCollected) {
          this.triggerHaptic('gem');
        }
        this._prevGemsCollected = this.engine.gemsCollected;

        if (this.engine.screenShake > this._prevScreenShake + 0.15 && this.engine.screenShake >= 0.45) {
          this.triggerHaptic('explosion');
        }
        this._prevScreenShake = this.engine.screenShake;

        // Live HUD Combo Multiplier Pill
        const comboBox = document.getElementById('hud-combo-box');
        const comboEl = document.getElementById('hud-combo');
        if (comboBox && comboEl) {
          if (this.engine.comboCount >= 2 && this.engine.comboTimer > 0) {
            comboBox.style.display = 'flex';
            comboEl.textContent = `×${this.engine.comboCount}`;
          } else {
            comboBox.style.display = 'none';
          }
        }

        // Record Speedrun Ghost keyframe on tile movement
        if (window.ArgonGhost && this.engine.state === 'PLAYING' && this.currentLevelObj && !this.currentLevelObj.isEndless && !this.currentLevelObj.isCustom) {
          window.ArgonGhost.recordTick(this.engine.elapsedTime, this.engine.miner.x, this.engine.miner.y);
        }

        // Adaptive Dynamic Audio Intensity (combo / boss / active lava / cascades)
        this._audioIntensityTimer += dt;
        if (this._audioIntensityTimer >= 0.22 && window.ArgonAudio && typeof window.ArgonAudio.setIntensity === 'function') {
          this._audioIntensityTimer = 0;
          let intensity = 0;
          if (this.engine.comboCount >= 3) intensity += Math.min(0.45, this.engine.comboCount * 0.11);
          if (this.engine.exitOpen) intensity += 0.25;
          let hasBoss = false, fallingCount = 0;
          for (let i = 0; i < this.engine.entities.length; i++) {
            const e = this.engine.entities[i];
            if (e.type === 'BOSS') hasBoss = true;
            if (e.state === 'FALLING' || e.state === 'WOBBLING') fallingCount++;
          }
          if (hasBoss) intensity += 0.45;
          if (fallingCount >= 2) intensity += Math.min(0.3, fallingCount * 0.1);
          window.ArgonAudio.setIntensity(Math.min(1, intensity), this.engine.campaignBiome || 1);
        }

        this.updateHUD();
      }

      // Ultra 2D Orthographic Renderer + Optional 2D WebGL Post-FX (Bloom, Shockwaves, Heat Shimmer)
      this.renderer.render(this.engine, dt, isEditingStatic);
      if (this.postfx) {
        this.postfx.render(this.engine, dt, isEditingStatic);
      }

      requestAnimationFrame(ts => this.loop(ts));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.game = new ArgonGameApp();
  });
})();
