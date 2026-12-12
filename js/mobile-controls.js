// js/mobile-controls.js — Mobile-Only Exclusive Pad / Swipe+Hold Controls (Engine-Paced + Safe Hold-Snap + iOS Taptic)
(function () {
  // ==================== ABSTRACT MOVEMENT COMMANDS ====================
  const MoveDirection = Object.freeze({
    NONE: null,
    UP: 'UP',
    DOWN: 'DOWN',
    LEFT: 'LEFT',
    RIGHT: 'RIGHT'
  });

  const ControlMode = Object.freeze({
    PAD: 'pad',
    SWIPE: 'swipe'
  });

  // ==================== CONFIGURABLE MOBILE CONSTANTS ====================
  const MOBILE_CONTROL_CONFIG = {
    controlMode: ControlMode.SWIPE, // 'swipe' (Floating Thumbstick + Quick Flick, default) | 'pad' (Oversized 4-Way D-Pad)
    swipeThreshold: 14,             // Snappy 14px activation radius (instant thumbstick response)
    reanchorDistance: 30,           // Smooth pivot follow behind sliding thumb
    midHoldTurnThreshold: 16,       // Crisp 16px corner turn without lifting thumb
    holdInitialDelay: 120,          // Snappy 120ms grace window before continuous robot-speed hold
    inputBufferWindow: 120,         // 120ms corner-rounding input buffer window
    dpadDeadZone: 0.12,             // 12% of D-Pad radius center dead-zone
    enableHaptics: true,            // iOS Taptic Engine (UIImpactFeedbackGenerator) / mobile vibration
    floatingJoystick: true,         // Render glowing floating thumbstick under active thumb
    dpadPosition: 'left'            // 'left' | 'right' (mirrors Pad vs. opposite-thumb Drill/Action buttons)
  };

  const DIR_VECTORS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 }
  };

  function normalizeControlMode(cfg) {
    if (!cfg) return ControlMode.PAD;
    if (cfg.controlMode === ControlMode.SWIPE) return ControlMode.SWIPE;
    if (cfg.controlMode === ControlMode.PAD) return ControlMode.PAD;
    // Legacy compatibility: older saved setting used dpadPosition: 'hidden' for Swipe-Only
    if (cfg.dpadPosition === 'hidden') return ControlMode.SWIPE;
    return ControlMode.PAD;
  }

  // ==================== STRICT PLATFORM DETECTION ====================
  function isIOSPlatform(env) {
    const nav = (env && env.navigator) || (typeof navigator !== 'undefined' ? navigator : null);
    if (!nav) return false;
    const ua = nav.userAgent || '';
    const platform = nav.platform || '';
    const maxTouch = nav.maxTouchPoints || 0;
    return /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouch > 1);
  }

  /**
   * Strict mobile touch platform check.
   * Returns false on desktop PCs (Windows/macOS/Linux with mouse/trackpad),
   * guaranteeing zero virtual D-Pad rendering and zero mouse-drag swipe interference on PC.
   */
  function isMobilePlatform(env) {
    const win = (env && env.window) || (typeof window !== 'undefined' ? window : null);
    const nav = (env && env.navigator) || (typeof navigator !== 'undefined' ? navigator : null);
    if (!win || !nav) return false;

    // Explicit QA/preview query override (?mobile=1) for inspecting mobile layout in desktop browsers
    try {
      const search = win.location && typeof win.location.search === 'string' ? win.location.search : '';
      if (/(?:^|[?&])mobile=(?:1|true)(?:&|$)/i.test(search)) return true;
    } catch (e) {}

    const ua = nav.userAgent || '';
    const mobileUA = /iPhone|iPad|iPod|Android|Mobile|Silk|Kindle|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    if (mobileUA || isIOSPlatform(env)) return true;

    if (typeof win.matchMedia === 'function') {
      const hasCoarse = Boolean(win.matchMedia('(pointer: coarse)').matches);
      const hasFine = Boolean(win.matchMedia('(pointer: fine)').matches);
      // Only treat as mobile if primary pointer is coarse and there is no fine desktop mouse
      if (hasCoarse && !hasFine) return true;
    }

    return false;
  }

  // ==================== STRICT 4-WAY CARDINAL RESOLVERS ====================
  function resolveCardinalDirection(dx, dy) {
    if (dx === 0 && dy === 0) return MoveDirection.NONE;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx > 0 ? MoveDirection.RIGHT : MoveDirection.LEFT;
    }
    return dy > 0 ? MoveDirection.DOWN : MoveDirection.UP;
  }

  /**
   * Divides the circular D-Pad into 4 non-overlapping 90-degree wedges
   * with a center dead-zone (default 12% of radius) to prevent diagonal jitter.
   */
  function resolveDpadWedge(dx, dy, radius, deadZoneRatio = MOBILE_CONTROL_CONFIG.dpadDeadZone) {
    if (!radius || radius <= 0) return MoveDirection.NONE;
    const dist = Math.hypot(dx, dy);
    if (dist < radius * deadZoneRatio) return MoveDirection.NONE;
    return resolveCardinalDirection(dx, dy);
  }

  // ==================== iOS TAPTIC ENGINE & MOBILE HAPTICS ====================
  class TapticBridge {
    constructor(isMobile, config) {
      this.isMobile = Boolean(isMobile);
      this.config = config;
    }

    impact(style = 'light') {
      if (!this.isMobile || !this.config.enableHaptics) return false;
      const safeStyle = style === 'soft' || style === 'medium' || style === 'heavy' ? style : 'light';

      try {
        // 1. Native iOS WKWebView UIImpactFeedbackGenerator bridge
        if (
          typeof window !== 'undefined' &&
          window.webkit &&
          window.webkit.messageHandlers &&
          window.webkit.messageHandlers.haptics &&
          typeof window.webkit.messageHandlers.haptics.postMessage === 'function'
        ) {
          window.webkit.messageHandlers.haptics.postMessage({ type: 'impact', style: safeStyle });
          return true;
        }

        // 2. Capacitor iOS/Android Haptics plugin (maps to UIImpactFeedbackGenerator on iOS)
        if (
          typeof window !== 'undefined' &&
          window.Capacitor &&
          window.Capacitor.Plugins &&
          window.Capacitor.Plugins.Haptics &&
          typeof window.Capacitor.Plugins.Haptics.impact === 'function'
        ) {
          window.Capacitor.Plugins.Haptics.impact({ style: safeStyle.toUpperCase() });
          return true;
        }

        // 3. Cordova TapticEngine plugin (iOS UIImpactFeedbackGenerator)
        if (
          typeof window !== 'undefined' &&
          window.TapticEngine &&
          typeof window.TapticEngine.impact === 'function'
        ) {
          window.TapticEngine.impact({ style: safeStyle });
          return true;
        }

        // 4. Web Vibration API fallback (Android mobile browsers; safely no-oped on iOS Safari & PC)
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          const patternMap = {
            light: 8,
            soft: 10,
            medium: 18,
            heavy: 30
          };
          navigator.vibrate(patternMap[safeStyle] || 8);
          return true;
        }
      } catch (e) {}

      return false;
    }

    triggerEvent(eventType) {
      if (!this.isMobile || !this.config.enableHaptics) return false;
      switch (eventType) {
        case 'swipeThreshold':
          return this.impact('light');
        case 'dig':
          return this.impact('light');
        case 'push':
          return this.impact('soft');
        case 'gem':
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try { navigator.vibrate([10, 24, 16]); return true; } catch (e) {}
          }
          return this.impact('light');
        case 'explosion':
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try { navigator.vibrate([36, 22, 50]); return true; } catch (e) {}
          }
          return this.impact('heavy');
        case 'heavy':
          return this.impact('heavy');
        default:
          return this.impact('light');
      }
    }
  }

  // ==================== DECOUPLED MOBILE TOUCH INPUT PROVIDER ====================
  class MobileTouchInputProvider {
    constructor(config, onCommand, onVisualUpdate, taptic) {
      this.config = config;
      this.onCommand = onCommand || (() => {});
      this.onVisualUpdate = onVisualUpdate || (() => {});
      this.taptic = taptic || null;

      this.snapHeld = false;
      this.reset();
    }

    getControlMode() {
      return normalizeControlMode(this.config);
    }

    reset() {
      this.activePointerId = null;
      this.activeSource = null; // 'swipe' | 'dpad' | null
      this.activeDir = MoveDirection.NONE;
      this.hasCrossedThreshold = false;

      this.pivotX = 0;
      this.pivotY = 0;
      this.currX = 0;
      this.currY = 0;

      // Engine-paced continuous hold state
      this.holdEligibleAt = 0;
      this.waitingForFirstAcceptance = false;
      this.holdDisarmed = false;

      this.onVisualUpdate({ active: false, source: null, dir: MoveDirection.NONE });
    }

    /**
     * Momentary Snap-Drill modifier state.
     * Releasing Snap while a movement finger is still held MUST disarm the live hold
     * until a fresh directional press/turn occurs, preventing an accidental walk into danger.
     */
    setSnapHeld(isHeld) {
      const next = Boolean(isHeld);
      const prev = this.snapHeld;
      this.snapHeld = next;

      if (prev && !next && this.activePointerId !== null) {
        this.disarmLiveHold();
      }
      return this.snapHeld;
    }

    disarmLiveHold() {
      this.holdDisarmed = true;
      this.holdEligibleAt = 0;
      this.waitingForFirstAcceptance = false;
    }

    /**
     * Anchors the holdInitialDelay grace window to the moment the engine accepts
     * the initial singleStep (so tapping slightly early during cooldown never double-steps).
     */
    notifyStepAccepted(now, direction) {
      if (this.activePointerId === null || this.holdDisarmed) return;
      if (this.activeDir !== direction) return;
      if (this.waitingForFirstAcceptance) {
        this.holdEligibleAt = now + this.config.holdInitialDelay;
        this.waitingForFirstAcceptance = false;
      }
    }

    // --- Exclusive Mode 1: 4-Way Swipe + Hold (active ONLY in 'swipe' mode) ---
    beginSwipe(x, y, pointerId, now) {
      if (this.getControlMode() !== ControlMode.SWIPE) return false;
      if (this.activePointerId !== null) return false;

      this.activePointerId = pointerId;
      this.activeSource = 'swipe';
      this.activeDir = MoveDirection.NONE;
      this.hasCrossedThreshold = false;
      this.pivotX = x;
      this.pivotY = y;
      this.currX = x;
      this.currY = y;
      this.holdEligibleAt = 0;
      this.waitingForFirstAcceptance = false;
      this.holdDisarmed = false;

      this.onVisualUpdate({
        active: true,
        source: 'swipe',
        pivotX: x,
        pivotY: y,
        currX: x,
        currY: y,
        dir: MoveDirection.NONE
      });
      return true;
    }

    moveSwipe(x, y, pointerId, now) {
      if (this.getControlMode() !== ControlMode.SWIPE) return;
      if (this.activePointerId !== pointerId || this.activeSource !== 'swipe') return;
      this.currX = x;
      this.currY = y;

      const dx = x - this.pivotX;
      const dy = y - this.pivotY;
      const dist = Math.hypot(dx, dy);

      if (!this.hasCrossedThreshold) {
        if (dist >= this.config.swipeThreshold) {
          const dir = resolveCardinalDirection(dx, dy);
          if (dir) {
            this.hasCrossedThreshold = true;
            this.activeDir = dir;
            this.holdDisarmed = false;
            this.waitingForFirstAcceptance = true;
            this.holdEligibleAt = now + this.config.holdInitialDelay;

            // Dynamically anchor pivot slightly behind thumb along swipe axis
            const vec = DIR_VECTORS[dir];
            this.pivotX = x - vec.x * (this.config.swipeThreshold * 0.5);
            this.pivotY = y - vec.y * (this.config.swipeThreshold * 0.5);

            if (this.taptic) this.taptic.triggerEvent('swipeThreshold');
            this.onCommand({
              direction: dir,
              mode: 'singleStep',
              snap: this.snapHeld,
              source: 'swipe',
              timestamp: now
            });
          }
        }
      } else {
        // Mid-Hold Direction Change via dynamically re-anchored pivot
        if (dist >= this.config.midHoldTurnThreshold) {
          const candidateDir = resolveCardinalDirection(dx, dy);
          if (candidateDir && candidateDir !== this.activeDir) {
            // Fresh cardinal direction re-arms movement even if prior hold was disarmed by Snap release
            this.activeDir = candidateDir;
            this.pivotX = x;
            this.pivotY = y;
            this.holdDisarmed = false;
            this.waitingForFirstAcceptance = true;
            this.holdEligibleAt = now + this.config.holdInitialDelay;

            if (this.taptic) this.taptic.triggerEvent('swipeThreshold');
            this.onCommand({
              direction: candidateDir,
              mode: 'singleStep',
              snap: this.snapHeld,
              source: 'swipe',
              isTurn: true,
              timestamp: now
            });
          } else if (dist > this.config.reanchorDistance && this.activeDir) {
            // Pull pivot forward behind thumb so a later turn or reversal is instant
            const vec = DIR_VECTORS[this.activeDir];
            this.pivotX = x - vec.x * this.config.reanchorDistance;
            this.pivotY = y - vec.y * this.config.reanchorDistance;
          }
        }
      }

      this.onVisualUpdate({
        active: true,
        source: 'swipe',
        pivotX: this.pivotX,
        pivotY: this.pivotY,
        currX: x,
        currY: y,
        dir: this.activeDir
      });
    }

    // --- Exclusive Mode 2: Fixed 4-Button Pad (active ONLY in 'pad' mode) ---
    beginDpad(clientX, clientY, rect, pointerId, now, explicitDir = null) {
      if (this.getControlMode() !== ControlMode.PAD) return false;
      if (this.activePointerId !== null) return false;

      this.activePointerId = pointerId;
      this.activeSource = 'dpad';
      this.activeDir = MoveDirection.NONE;
      this.hasCrossedThreshold = false;
      this.holdEligibleAt = 0;
      this.waitingForFirstAcceptance = false;
      this.holdDisarmed = false;

      this.updateDpadPointer(clientX, clientY, rect, now, explicitDir);
      return true;
    }

    moveDpad(clientX, clientY, rect, pointerId, now) {
      if (this.getControlMode() !== ControlMode.PAD) return;
      if (this.activePointerId !== pointerId || this.activeSource !== 'dpad') return;
      this.updateDpadPointer(clientX, clientY, rect, now, null);
    }

    updateDpadPointer(clientX, clientY, rect, now, explicitDir = null) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.min(rect.width, rect.height) / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;

      const resolved = explicitDir && DIR_VECTORS[explicitDir]
        ? explicitDir
        : resolveDpadWedge(dx, dy, radius, this.config.dpadDeadZone);

      if (resolved !== this.activeDir) {
        const hadPrevDir = this.activeDir !== MoveDirection.NONE;
        this.activeDir = resolved;
        if (resolved !== MoveDirection.NONE) {
          this.hasCrossedThreshold = true;
          this.holdDisarmed = false;
          this.waitingForFirstAcceptance = true;
          this.holdEligibleAt = now + this.config.holdInitialDelay;

          if (this.taptic) this.taptic.triggerEvent('swipeThreshold');
          this.onCommand({
            direction: resolved,
            mode: 'singleStep',
            snap: this.snapHeld,
            source: 'dpad',
            isTurn: hadPrevDir,
            timestamp: now
          });
        } else {
          // Entering 12% center dead-zone aborts active hold & any unconsumed turn cleanly
          this.holdEligibleAt = 0;
          this.waitingForFirstAcceptance = false;
          this.holdDisarmed = false;
          this.onCommand({
            direction: MoveDirection.NONE,
            mode: 'cancel',
            cancelled: true,
            source: 'dpad',
            timestamp: now
          });
        }
      }

      this.onVisualUpdate({
        active: true,
        source: 'dpad',
        dx,
        dy,
        radius,
        dir: this.activeDir
      });
    }

    /**
     * Distinguishes a clean pointerup ('release' — preserves a timely unconsumed tap in buffer)
     * from an abort/pointercancel ('cancel' — immediately discards any buffered turn/step).
     */
    endPointer(pointerId, now, options = {}) {
      if (this.activePointerId !== pointerId) return;
      const prevSource = this.activeSource;
      const cancelled = Boolean(options && options.cancelled);
      this.reset();
      this.onCommand({
        direction: MoveDirection.NONE,
        mode: cancelled ? 'cancel' : 'release',
        cancelled,
        source: prevSource,
        timestamp: now
      });
    }

    /**
     * Returns continuous hold intent once holdInitialDelay has elapsed.
     * Does NOT impose a recurring touch timer — the engine's moveCooldown gate
     * exclusively sets sustained robot-paced speed (e.g. Aero 92ms, Sparky dig 86ms).
     */
    pollContinuousHold(now) {
      if (
        this.activePointerId === null ||
        this.activeDir === MoveDirection.NONE ||
        this.holdDisarmed
      ) {
        return null;
      }
      if (this.holdEligibleAt > 0 && now >= this.holdEligibleAt) {
        this.waitingForFirstAcceptance = false;
        return {
          direction: this.activeDir,
          mode: 'continuousHold',
          snap: this.snapHeld,
          source: this.activeSource,
          timestamp: now
        };
      }
      return null;
    }
  }

  // ==================== SHARED INTENT REDUCER & GRID-LOCK BRIDGE ====================
  class MobileMovementBridge {
    constructor(config, provider) {
      this.config = config;
      this.provider = provider;
      this.bufferedCommand = null; // { direction, snap, expiresAt, source, isTurn }
      this.state = 'IDLE';         // 'IDLE' | 'STEPPING' | 'HOLDING'
      this.lastActionFromMobile = false;
    }

    clear() {
      this.bufferedCommand = null;
      this.state = 'IDLE';
      this.lastActionFromMobile = false;
    }

    enqueueCommand(cmd, now) {
      if (!cmd) return;

      // Hard abort / pointercancel / dead-zone exit: discard unconsumed turn & stop hold
      if (cmd.mode === 'cancel' || cmd.cancelled === true) {
        this.bufferedCommand = null;
        this.state = 'IDLE';
        return;
      }

      // Clean finger release: stop continuous hold, preserve timely unconsumed single-step tap
      if (cmd.direction === MoveDirection.NONE || cmd.mode === 'release' || cmd.mode === 'none') {
        if (this.state === 'HOLDING') this.state = 'IDLE';
        return;
      }

      if (cmd.mode === 'singleStep') {
        this.bufferedCommand = {
          direction: cmd.direction,
          snap: cmd.snap !== undefined ? Boolean(cmd.snap) : undefined,
          expiresAt: now + this.config.inputBufferWindow,
          source: cmd.source,
          isTurn: Boolean(cmd.isTurn)
        };
      }
    }

    /**
     * Advances the mobile grid-lock movement bridge and feeds normalized
     * MoveDirection commands into the shared movement pipeline.
     * Engine cooldown (engine.miner.moveCooldown > 0) is strictly authoritative.
     */
    processFrame(now, engine, fallbackSnapHeld, executeMoveFn) {
      if (!engine || !engine.miner || !engine.miner.alive || engine.miner.won) {
        this.bufferedCommand = null;
        this.state = 'IDLE';
        return false;
      }

      // Expire stale corner-rounding buffer past 100ms-120ms window
      if (this.bufferedCommand && now > this.bufferedCommand.expiresAt) {
        this.bufferedCommand = null;
      }

      // Authoritative Grid-Lock Gate: wait until miner cleanly resolves engine moveCooldown
      if (engine.miner.moveCooldown > 0) {
        this.state = 'STEPPING';
        return false;
      }

      // Priority 1: Buffered single-step or corner-rounding turn (preserves stamped snap intent)
      if (this.bufferedCommand) {
        const buffered = this.bufferedCommand;
        this.bufferedCommand = null;
        const useSnap = buffered.snap !== undefined ? buffered.snap : Boolean(fallbackSnapHeld);

        this.lastActionFromMobile = true;
        const moved = Boolean(executeMoveFn(buffered.direction, useSnap));
        this.lastActionFromMobile = false;

        if (moved && this.provider && typeof this.provider.notifyStepAccepted === 'function') {
          this.provider.notifyStepAccepted(now, buffered.direction);
        }
        this.state = moved ? 'STEPPING' : 'IDLE';
        return moved;
      }

      // Priority 2: Engine-paced continuous hold (Pad Hold or Swipe+Hold; disarmed after Snap release)
      const holdCmd = this.provider ? this.provider.pollContinuousHold(now) : null;
      if (holdCmd && holdCmd.direction !== MoveDirection.NONE) {
        const useSnap = holdCmd.snap !== undefined ? holdCmd.snap : Boolean(fallbackSnapHeld);

        this.lastActionFromMobile = true;
        const moved = Boolean(executeMoveFn(holdCmd.direction, useSnap));
        this.lastActionFromMobile = false;
        this.state = moved ? 'HOLDING' : 'IDLE';
        return moved;
      }

      this.state = 'IDLE';
      return false;
    }
  }

  // ==================== MOBILE CONTROLS CONTROLLER (UI + LIFECYCLE) ====================
  class MobileControlsController {
    constructor(app, options = {}) {
      this.app = app;
      this.config = Object.assign({}, MOBILE_CONTROL_CONFIG, options);
      this.config.controlMode = normalizeControlMode(this.config);
      if (this.config.dpadPosition !== 'right') {
        this.config.dpadPosition = 'left';
      }

      this.isMobile = options.forceMobile !== undefined ? Boolean(options.forceMobile) : isMobilePlatform();

      this.taptic = new TapticBridge(this.isMobile, this.config);
      this.provider = null;
      this.bridge = null;
      this._dpadBtns = [];
      this._dpadCenter = null;
      this._snapPointerId = null;

      if (!this.isMobile) {
        // STRICT PC ISOLATION: ensure mobile D-Pad UI & classes are never mounted on desktop
        this.teardownDesktopUI();
        return;
      }

      this.mountMobileControls();
    }

    getControlMode() {
      return normalizeControlMode(this.config);
    }

    teardownDesktopUI() {
      if (typeof document === 'undefined' || !document.body) return;
      document.body.classList.remove(
        'mobile-platform',
        'show-touch',
        'mobile-mode-pad',
        'mobile-mode-swipe',
        'dpad-pos-left',
        'dpad-pos-right',
        'dpad-pos-hidden'
      );
      const touchDock = document.getElementById('touch-controls');
      if (touchDock) touchDock.setAttribute('aria-hidden', 'true');
    }

    mountMobileControls() {
      document.body.classList.add('mobile-platform', 'show-touch');
      const touchDock = document.getElementById('touch-controls');
      if (touchDock) touchDock.removeAttribute('aria-hidden');

      const dpadZone = document.getElementById('dpad-zone');
      this._dpadCenter = dpadZone ? dpadZone.querySelector('.dpad-center') : null;
      this._dpadBtns = dpadZone ? Array.from(dpadZone.querySelectorAll('.dpad-btn[data-dir]')) : [];

      this.provider = new MobileTouchInputProvider(
        this.config,
        cmd => {
          if (this.bridge) {
            const now = performance.now();
            this.bridge.enqueueCommand(cmd, now);
            // Event-time immediate dispatch for first step when miner is already idle at tile center
            if (cmd.mode === 'singleStep') {
              this.processFrame(now);
            }
          }
        },
        vis => this.renderVisualFeedback(vis),
        this.taptic
      );

      this.bridge = new MobileMovementBridge(this.config, this.provider);

      // Hook engine dig/push callbacks for subtle iOS Taptic Engine feedback on mobile actions
      if (this.app && this.app.engine) {
        const prevActionCb = this.app.engine.onMinerAction;
        this.app.engine.onMinerAction = actionType => {
          if (prevActionCb) prevActionCb(actionType);
          if (this.bridge && this.bridge.lastActionFromMobile) {
            if (actionType === 'dig') this.taptic.triggerEvent('dig');
            else if (actionType === 'push') this.taptic.triggerEvent('push');
          }
        };
      }

      this.applyControlModeClasses();
      this.bindMobileListeners();
    }

    applyControlModeClasses() {
      if (!this.isMobile || typeof document === 'undefined' || !document.body) return;
      const mode = this.getControlMode();
      const side = this.config.dpadPosition === 'right' ? 'right' : 'left';

      document.body.classList.remove(
        'mobile-mode-pad',
        'mobile-mode-swipe',
        'dpad-pos-left',
        'dpad-pos-right',
        'dpad-pos-hidden'
      );

      document.body.classList.add(mode === ControlMode.SWIPE ? 'mobile-mode-swipe' : 'mobile-mode-pad');
      document.body.classList.add(side === 'right' ? 'dpad-pos-right' : 'dpad-pos-left');
      if (mode === ControlMode.SWIPE) {
        document.body.classList.add('dpad-pos-hidden');
      }

      const helpNote = document.querySelector('.touch-help-note');
      if (helpNote) {
        helpNote.textContent = mode === ControlMode.SWIPE
          ? '🕹 Floating Stick • Touch & drag anywhere • Tap SNAP to arm 1-hand drill'
          : '✚ Oversized D-Pad • Slide thumb across arrows • Tap or Hold SNAP to drill';
      }
      const modeBtn = document.getElementById('touch-mode-btn');
      if (modeBtn) {
        const lbl = modeBtn.querySelector('span');
        const sub = modeBtn.querySelector('small');
        if (lbl) lbl.textContent = mode === ControlMode.SWIPE ? '🕹 STICK' : '✚ D-PAD';
        if (sub) sub.textContent = mode === ControlMode.SWIPE ? 'Switch to Pad' : 'Switch to Stick';
      }
    }

    updateConfig(partial) {
      if (!partial || typeof partial !== 'object') return;
      const prevMode = this.getControlMode();
      Object.assign(this.config, partial);
      this.config.controlMode = normalizeControlMode(this.config);
      if (this.config.dpadPosition !== 'right') {
        this.config.dpadPosition = 'left';
      }

      if (!this.isMobile) return;
      if (prevMode !== this.getControlMode()) {
        this.clearInput();
      }
      if (!this.config.floatingJoystick && this.app && this.app.renderer && this.app.renderer.touchJoystick) {
        this.app.renderer.touchJoystick.active = false;
      }
      this.applyControlModeClasses();
      if (this.app && typeof this.app.handleResize === 'function') {
        this.app.handleResize();
      }
    }

    setControlMode(mode) {
      if (!this.isMobile) return null;
      const next = mode === ControlMode.SWIPE ? ControlMode.SWIPE : ControlMode.PAD;
      this.updateConfig({ controlMode: next });
      return next;
    }

    toggleControlMode() {
      if (!this.isMobile) return null;
      const next = this.getControlMode() === ControlMode.PAD ? ControlMode.SWIPE : ControlMode.PAD;
      return this.setControlMode(next);
    }

    // Legacy alias kept for callers expecting toggleDpadVisibility()
    toggleDpadVisibility() {
      return this.toggleControlMode();
    }

    setMobileSnapHeld(isHeld) {
      const next = Boolean(isHeld);
      if (this.app) this.app.snapHeld = next;
      if (this.provider) this.provider.setSnapHeld(next);
      const snapBtn = document.getElementById('touch-snap-btn');
      if (snapBtn) snapBtn.classList.toggle('active', next);
    }

    /**
     * Mobile-only camera/viewport framing clearance so the bottom Virtual D-Pad
     * never obscures bottom-row walls, gems, or exit doors.
     * Always returns { bottom: 0, sides: 0 } on desktop PC.
     */
    getViewportPadding(isLandscape) {
      if (!this.isMobile) return { bottom: 0, sides: 0 };
      if (this.app && this.app.editor && this.app.editor.active && !this.app.editor.isTesting) {
        return { bottom: 0, sides: 0 };
      }
      // In landscape mobile, HUD & controls occupy dedicated Left/Right side rails outside #stage-area
      if (isLandscape) {
        return { bottom: 0, sides: 0 };
      }
      // In portrait mobile, #touch-controls sits in flex flow below #stage-area; add subtle bottom clearance
      return { bottom: 8, sides: 8 };
    }

    canAcceptGameplayTouch() {
      if (!this.isMobile || !this.app) return false;
      if (typeof this.app.hasOpenModal === 'function' && this.app.hasOpenModal()) return false;
      if (this.app.editor && this.app.editor.active && !this.app.editor.isTesting) return false;
      if (!this.app.engine || !this.app.engine.miner.alive || this.app.engine.miner.won) return false;
      return true;
    }

    bindMobileListeners() {
      const dpadZone = document.getElementById('dpad-zone');
      const stageArea = document.getElementById('stage-area');

      // 1. Exclusive Pad Mode Recognizer: Fixed 4-Button Pad (strict 90° wedges + 12% dead-zone)
      if (dpadZone) {
        dpadZone.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (this.getControlMode() !== ControlMode.PAD) return;
          if (!this.canAcceptGameplayTouch()) return;
          e.preventDefault();
          e.stopPropagation();
          if (window.ArgonAudio) window.ArgonAudio.startMusic();
          try { dpadZone.setPointerCapture(e.pointerId); } catch (err) {}
          const btn = e.target && typeof e.target.closest === 'function'
            ? e.target.closest('.dpad-btn[data-dir]')
            : null;
          const explicitDir = btn && btn.dataset ? btn.dataset.dir : null;
          this.provider.beginDpad(
            e.clientX,
            e.clientY,
            dpadZone.getBoundingClientRect(),
            e.pointerId,
            performance.now(),
            explicitDir
          );
        });

        dpadZone.addEventListener('pointermove', e => {
          if (this.provider.activePointerId !== e.pointerId) return;
          e.preventDefault();
          this.provider.moveDpad(e.clientX, e.clientY, dpadZone.getBoundingClientRect(), e.pointerId, performance.now());
        });

        dpadZone.addEventListener('pointerup', e => {
          if (this.provider.activePointerId === e.pointerId) {
            this.provider.endPointer(e.pointerId, performance.now(), { cancelled: false });
          }
        });

        dpadZone.addEventListener('pointercancel', e => {
          if (this.provider.activePointerId === e.pointerId) {
            this.provider.endPointer(e.pointerId, performance.now(), { cancelled: true });
          }
        });
      }

      // 2. Exclusive Floating Thumbstick / Swipe Mode Recognizer (Stage Area + Touch Deck)
      const bindStickSurface = (el) => {
        if (!el) return;
        el.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (this.getControlMode() !== ControlMode.SWIPE) return;
          if (!this.canAcceptGameplayTouch()) return;
          if (e.target && e.target.closest('#instant-banner, #dpad-zone, #softlock-banner, #bootcamp-coach, button, a, input, select, textarea')) return;
          e.preventDefault();
          if (window.ArgonAudio) window.ArgonAudio.startMusic();
          try { el.setPointerCapture(e.pointerId); } catch (err) {}
          this.provider.beginSwipe(e.clientX, e.clientY, e.pointerId, performance.now());
        });

        el.addEventListener('pointermove', e => {
          if (this.provider.activePointerId !== e.pointerId) return;
          e.preventDefault();
          this.provider.moveSwipe(e.clientX, e.clientY, e.pointerId, performance.now());
        });

        el.addEventListener('pointerup', e => {
          if (this.provider.activePointerId === e.pointerId) {
            this.provider.endPointer(e.pointerId, performance.now(), { cancelled: false });
          }
        });

        el.addEventListener('pointercancel', e => {
          if (this.provider.activePointerId === e.pointerId) {
            this.provider.endPointer(e.pointerId, performance.now(), { cancelled: true });
          }
        });
      };
      bindStickSurface(stageArea);
      bindStickSurface(document.getElementById('touch-controls'));

      // Hard-block Safari/Chrome pull-to-refresh & rubber-band scrolling during gameplay
      const blockBrowserScroll = e => {
        if (!this.canAcceptGameplayTouch()) return;
        if (e.target && e.target.closest('.overlay-screen:not(.hidden), .modal-card, input, select, textarea')) return;
        if (e.cancelable) e.preventDefault();
      };
      if (stageArea) stageArea.addEventListener('touchmove', blockBrowserScroll, { passive: false });
      const touchDockEl = document.getElementById('touch-controls');
      if (touchDockEl) touchDockEl.addEventListener('touchmove', blockBrowserScroll, { passive: false });

      // 1-Tap Control Mode Switcher right on the Touch Deck (Stick <-> D-Pad)
      const modeBtn = document.getElementById('touch-mode-btn');
      if (modeBtn) {
        modeBtn.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen' && e.pointerType !== 'mouse') return;
          e.preventDefault();
          e.stopPropagation();
          const next = this.toggleControlMode();
          if (this.app && this.app.settings) {
            this.app.settings.controlMode = next;
            this.app.saveAppSettings();
          }
          this.taptic.impact('light');
        });
      }

      // 3. Mobile Action Pill Buttons (Super, Rewind, Momentary Hold Snap-Drill, Charge, Retry)
      const touchSuperBtn = document.getElementById('touch-super-btn');
      if (touchSuperBtn) {
        touchSuperBtn.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (this.app.hasOpenModal()) return;
          e.preventDefault();
          if (window.ArgonAudio) window.ArgonAudio.startMusic();
          this.app.engine.activateSuperpower();
          this.app.updateHUD(true);
        });
      }

      const touchRewindBtn = document.getElementById('touch-rewind-btn');
      if (touchRewindBtn) {
        touchRewindBtn.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (this.app.hasOpenModal()) return;
          e.preventDefault();
          this.app.engine.rewindTime();
          this.app.updateHUD(true);
        });
      }

      // Hybrid Snap-Drill Button: Quick tap toggles Armed ON/OFF (1-handed friendly!), Hold + Dir auto-disarms on release
      const snapBtn = document.getElementById('touch-snap-btn');
      if (snapBtn) {
        this._snapDownAt = 0;
        this._snapWasToggleOn = false;
        this._snapUsedDuringHold = false;
        snapBtn.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (!this.canAcceptGameplayTouch()) return;
          e.preventDefault();
          e.stopPropagation();
          this._snapPointerId = e.pointerId;
          this._snapDownAt = performance.now();
          this._snapWasToggleOn = Boolean(this.provider && this.provider.snapHeld);
          this._snapUsedDuringHold = false;
          try { snapBtn.setPointerCapture(e.pointerId); } catch (err) {}
          this.setMobileSnapHeld(true);
          this.taptic.impact('light');
        });

        const onSnapRelease = e => {
          if (this._snapPointerId !== null && e.pointerId !== this._snapPointerId) return;
          this._snapPointerId = null;
          const heldMs = performance.now() - (this._snapDownAt || 0);
          if (e.type === 'pointercancel') {
            this.setMobileSnapHeld(false);
            return;
          }
          // Quick tap (< 240ms without firing a drill while held) toggles Snap Armed for effortless 1-thumb play!
          if (heldMs < 240 && !this._snapUsedDuringHold) {
            this.setMobileSnapHeld(!this._snapWasToggleOn);
          } else {
            this.setMobileSnapHeld(false);
          }
        };
        snapBtn.addEventListener('pointerup', onSnapRelease);
        snapBtn.addEventListener('pointercancel', onSnapRelease);
        snapBtn.addEventListener('lostpointercapture', onSnapRelease);
      }

      const bombBtn = document.getElementById('touch-bomb-btn');
      if (bombBtn) {
        bombBtn.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (this.app.hasOpenModal()) return;
          e.preventDefault();
          this.app.engine.placeSeismicCharge();
          this.taptic.impact('soft');
        });
      }

      const retryBtn = document.getElementById('touch-retry-btn');
      if (retryBtn) {
        retryBtn.addEventListener('pointerdown', e => {
          if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
          if (this.app.hasOpenModal()) return;
          e.preventDefault();
          this.app.restartCurrentLevel();
        });
      }

      // Clear any active touch/snap state if browser loses focus or hides tab
      window.addEventListener('blur', () => this.clearInput());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.clearInput();
      });

      // iOS Safari ghost-touch reconciliation (Tiberium Watch fix(ios) pattern)
      const reconcileOnZeroTouches = e => {
        if (!e.touches || e.touches.length === 0) {
          if (this._snapPointerId !== null || (this.provider && this.provider.activePointerId !== null)) {
            this._snapPointerId = null;
            if (this.provider) this.provider.reset();
            if (this.bridge) this.bridge.clear();
          }
        }
      };
      window.addEventListener('touchend', reconcileOnZeroTouches, { passive: true });
      window.addEventListener('touchcancel', () => this.clearInput(), { passive: true });
    }

    renderVisualFeedback(vis) {
      // Update D-Pad directional highlight & center nub deflection
      const dir = vis && vis.active ? vis.dir : MoveDirection.NONE;
      for (const btn of this._dpadBtns) {
        btn.classList.toggle('active', Boolean(dir && btn.dataset.dir === dir));
      }

      if (this._dpadCenter) {
        if (vis && vis.active && vis.source === 'dpad' && vis.dir !== MoveDirection.NONE) {
          const maxDeflect = 14;
          const nx = Math.max(-maxDeflect, Math.min(maxDeflect, (vis.dx || 0) * 0.45));
          const ny = Math.max(-maxDeflect, Math.min(maxDeflect, (vis.dy || 0) * 0.45));
          this._dpadCenter.style.transform = `translate(${nx}px, ${ny}px)`;
        } else {
          this._dpadCenter.style.transform = 'translate(0px, 0px)';
        }
      }

      // Update floating swipe visual on canvas (only during Swipe + Hold when enabled)
      const renderer = this.app && this.app.renderer;
      const canvasEl = this.app && this.app.canvas;
      if (!renderer || !canvasEl) return;

      if (!this.config.floatingJoystick || !vis || !vis.active || vis.source !== 'swipe') {
        if (renderer.touchJoystick) renderer.touchJoystick.active = false;
        return;
      }

      const rect = canvasEl.getBoundingClientRect();
      renderer.touchJoystick = {
        active: true,
        x: vis.pivotX - rect.left,
        y: vis.pivotY - rect.top,
        currX: vis.currX - rect.left,
        currY: vis.currY - rect.top,
        dir: vis.dir,
        alpha: 0.72
      };
    }

    clearInput() {
      if (!this.isMobile) return;
      this._snapPointerId = null;
      if (this.provider) {
        this.provider.snapHeld = false;
        this.provider.reset();
      }
      if (this.bridge) this.bridge.clear();
      if (this.app) this.app.snapHeld = false;
      const snapBtn = document.getElementById('touch-snap-btn');
      if (snapBtn) snapBtn.classList.remove('active');
    }

    triggerHaptic(eventType) {
      if (!this.isMobile) return;
      this.taptic.triggerEvent(eventType);
    }

    processFrame(now = performance.now()) {
      if (!this.isMobile || !this.bridge || !this.app) return false;
      if (!this.canAcceptGameplayTouch()) return false;

      const snapActive = this.provider ? this.provider.snapHeld : this.app.snapHeld;
      const acted = this.bridge.processFrame(
        now,
        this.app.engine,
        snapActive,
        (dir, snap) => this.app.executeMoveCommand(dir, snap)
      );
      if (acted && snapActive) {
        if (this._snapPointerId !== null) {
          this._snapUsedDuringHold = true;
        } else {
          // Auto-disarm 1-handed tap-toggle Snap after performing a clean snap-drill!
          this.setMobileSnapHeld(false);
        }
      }
      return acted;
    }
  }

  window.ArgonMobileControls = {
    MoveDirection,
    ControlMode,
    MOBILE_CONTROL_CONFIG,
    normalizeControlMode,
    isMobilePlatform,
    isIOSPlatform,
    resolveCardinalDirection,
    resolveDpadWedge,
    TapticBridge,
    MobileTouchInputProvider,
    MobileMovementBridge,
    MobileControlsController
  };
})();
