// js/tutorial.js — Interactive 5-Step Guided Boot-Camp Tutorial (EN + العربية)
// Adapted from Tiberium Watch src/68-tutorial.js pattern for Argon Miners 2.0
(function () {
  const STORAGE_KEY = 'argon_bootcamp_done_v1';

  const STEPS = [
    {
      id: 'dig',
      titleKey: 'TUT_1_TITLE',
      bodyKey: 'TUT_1_BODY',
      highlightSelector: '#canvas-wrapper',
      check: (evt) => evt.type === 'MOVE' || evt.type === 'DIG'
    },
    {
      id: 'snap',
      titleKey: 'TUT_2_TITLE',
      bodyKey: 'TUT_2_BODY',
      highlightSelector: '#touch-snap-btn',
      check: (evt) => evt.type === 'SNAP'
    },
    {
      id: 'rewind',
      titleKey: 'TUT_3_TITLE',
      bodyKey: 'TUT_3_BODY',
      highlightSelector: '#btn-rewind',
      check: (evt) => evt.type === 'REWIND'
    },
    {
      id: 'super',
      titleKey: 'TUT_4_TITLE',
      bodyKey: 'TUT_4_BODY',
      highlightSelector: '#btn-super',
      check: (evt) => evt.type === 'SUPER'
    },
    {
      id: 'extract',
      titleKey: 'TUT_5_TITLE',
      bodyKey: 'TUT_5_BODY',
      highlightSelector: '#hud-gem-box',
      check: (evt) => evt.type === 'EXIT_OPEN' || evt.type === 'WON'
    }
  ];

  class ArgonTutorial {
    constructor() {
      this.active = false;
      this.stepIdx = 0;
      this.completed = false;
      this._highlightedEl = null;
      try {
        this.completed = localStorage.getItem(STORAGE_KEY) === '1';
      } catch (e) {}
    }

    start() {
      this.active = true;
      this.stepIdx = 0;
      this.render();
      if (window.ArgonEVA) {
        window.ArgonEVA.playRadioChirp(false);
      }
    }

    stop(markDone = false) {
      this.active = false;
      this.clearHighlight();
      if (markDone) {
        this.completed = true;
        try { localStorage.setItem(STORAGE_KEY, '1'); } catch (e) {}
      }
      if (typeof document !== 'undefined') {
        const panel = document.getElementById('bootcamp-coach');
        if (panel) panel.classList.add('hidden');
      }
    }

    nextStep() {
      if (!this.active) return;
      if (this.stepIdx + 1 >= STEPS.length) {
        this.stop(true);
        return;
      }
      this.stepIdx++;
      this.render();
    }

    notifyAction(type) {
      if (!this.active) return false;
      const step = STEPS[this.stepIdx];
      if (step && step.check({ type })) {
        this.nextStep();
        return true;
      }
      return false;
    }

    clearHighlight() {
      if (this._highlightedEl) {
        this._highlightedEl.classList.remove('tut-pulse-ring');
        this._highlightedEl = null;
      }
    }

    render() {
      if (typeof document === 'undefined') return;
      const panel = document.getElementById('bootcamp-coach');
      if (!panel) return;
      if (!this.active) {
        panel.classList.add('hidden');
        this.clearHighlight();
        return;
      }

      const step = STEPS[this.stepIdx];
      const i18n = window.ArgonI18n;
      const t = (k) => (i18n ? i18n.t(k) : k);

      panel.classList.remove('hidden');
      const badge = document.getElementById('bootcamp-step-badge');
      const title = document.getElementById('bootcamp-step-title');
      const body = document.getElementById('bootcamp-step-body');
      const nextBtn = document.getElementById('bootcamp-next-btn');
      const skipBtn = document.getElementById('bootcamp-skip-btn');

      if (badge) badge.textContent = `${t('BOOT CAMP — STEP')} ${this.stepIdx + 1} / ${STEPS.length}`;
      if (title) title.textContent = t(step.titleKey);
      if (body) body.textContent = t(step.bodyKey);
      if (nextBtn) {
        nextBtn.textContent = this.stepIdx + 1 >= STEPS.length ? t('Finish Boot Camp') : t('Next Step →');
      }
      if (skipBtn) skipBtn.textContent = t('Skip Tutorial');

      this.clearHighlight();
      if (step.highlightSelector) {
        const el = document.querySelector(step.highlightSelector);
        if (el) {
          el.classList.add('tut-pulse-ring');
          this._highlightedEl = el;
        }
      }
    }
  }

  window.ArgonTutorial = new ArgonTutorial();
})();
