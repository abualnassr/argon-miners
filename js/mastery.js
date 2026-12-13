// js/mastery.js — Rig Mastery Lab (Spend Campaign Stars & Endless Shards to Unlock Mk.II Rig Upgrades & Prestige Auras)
(function () {
  const STORAGE_KEY = 'argon_mastery_v1';

  const MASTERY_NODES = [
    {
      robotId: 'robot1',
      cost: 30,
      icon: '👑',
      title: 'Rusty Mk.II — Gold Titan',
      titleAr: 'راستي Mk.II — التيتان الذهبي',
      desc: '+0.20s Overhead Boulder Brace, +10% Push Speed & Golden Prestige Aura',
      descAr: '+0.20 ثانية إضافية لتثبيت الصخور، +10% سرعة دفع وهالة ذهبية',
      mods: { extraWobble: 0.20, moveSpeedMult: 1.10 }
    },
    {
      robotId: 'robot2',
      cost: 50,
      icon: '⚡',
      title: 'Sparky Mk.II — Plasma Mole',
      titleAr: 'سباركي Mk.II — المثقاب البلازمي',
      desc: '+18% Hyper-Drill Speed, +1 Starting Charge & Neon Cyan Aura',
      descAr: '+18% سرعة حفر فائقة، +1 عبوة متفجرة وهالة سيان متوهجة',
      mods: { drillSpeedMult: 1.18, bonusBombs: 1 }
    },
    {
      robotId: 'robot3',
      cost: 70,
      icon: '🔥',
      title: 'Vulcan Mk.II — Obsidian Forge',
      titleAr: 'فولكان Mk.II — مصهر الأوبسيديان',
      desc: '+1 Extra Thermal Shield (2 Total) & Magma Prestige Aura',
      descAr: '+1 درع حراري إضافي (درعان إجمالاً) وهالة صهارة متوهجة',
      mods: { bonusShields: 1 }
    },
    {
      robotId: 'robot4',
      cost: 90,
      icon: '🌌',
      title: 'Aero Mk.II — Hyper-Flux',
      titleAr: 'إيرو Mk.II — التدفق النجمي',
      desc: '+1 Extra Argon Tractor Range (3 Tiles!) & Astral Prestige Aura',
      descAr: '+1 مدى إضافي لجاذب البلورات (3 خلايا!) وهالة نجمية',
      mods: { tractorBonus: 1, moveSpeedMult: 1.06 }
    }
  ];

  class ArgonMastery {
    constructor() {
      this.state = this.load();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              unlocked: parsed.unlocked || {},
              enabledInCampaign: parsed.enabledInCampaign !== false,
              spentShards: Number(parsed.spentShards) || 0
            };
          }
        }
      } catch (e) {}
      return { unlocked: {}, enabledInCampaign: true, spentShards: 0 };
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (e) {}
    }

    getTotalEarnedShards(totalStars = 0, endlessBestDepth = 0, endlessClears = 0) {
      return (totalStars * 10) + (endlessBestDepth * 15) + (endlessClears * 5);
    }

    getAvailableShards(totalStars = 0, endlessBestDepth = 0, endlessClears = 0) {
      return Math.max(0, this.getTotalEarnedShards(totalStars, endlessBestDepth, endlessClears) - (this.state.spentShards || 0));
    }

    isUnlocked(robotId) {
      return Boolean(this.state.unlocked && this.state.unlocked[robotId]);
    }

    isMk2Active(robotId) {
      return this.state.enabledInCampaign && this.isUnlocked(robotId);
    }

    setEnabledInCampaign(val) {
      this.state.enabledInCampaign = Boolean(val);
      this.save();
    }

    unlock(robotId, availableShards) {
      const node = MASTERY_NODES.find(n => n.robotId === robotId);
      if (!node || this.isUnlocked(robotId)) return { ok: false, reason: 'already_unlocked' };
      if (availableShards < node.cost) return { ok: false, reason: 'insufficient_shards', needed: node.cost };
      this.state.unlocked[robotId] = true;
      this.state.spentShards = (this.state.spentShards || 0) + node.cost;
      this.save();
      return { ok: true, node };
    }

    getModsForRobot(robotId) {
      if (!this.isMk2Active(robotId)) return null;
      const node = MASTERY_NODES.find(n => n.robotId === robotId);
      return node ? node.mods : null;
    }
  }

  window.ArgonMastery = new ArgonMastery();
  window.ArgonMastery.NODES = MASTERY_NODES;
})();
