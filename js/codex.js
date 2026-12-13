// js/codex.js — Contextual First-Encounter Discovery Tips & Live Sector Field Guide (EN / العربية)
(function () {
  const SEEN_KEY = 'argon_codex_seen_v1';

  const CODEX_ENTRIES = [
    {
      id: 'BOULDER',
      category: 'prop',
      preview: 'BOULDER',
      name: 'Heavy Boulder',
      nameAr: 'صخرة ثقيلة',
      how: 'Wobbles briefly, then falls when unsupported and rolls off rounded edges.',
      howAr: 'تهتز قليلاً ثم تسقط عند إزالة التربة تحتها وتتدحرج عن الحواف.',
      tip: 'Your rig safely braces a resting boulder directly overhead. Push sideways to build shields or crush monsters.',
      tipAr: 'حفارتك تسند الصخرة الساكنة فوقها بأمان. ادفعها جانباً لصنع حواجز أو سحق الوحوش.'
    },
    {
      id: 'CRACKED',
      category: 'prop',
      preview: 'CRACKED',
      name: 'Cracked Bedrock',
      nameAr: 'صخر متشقق',
      how: 'Blocks movement and lasers, but shatters under any explosion.',
      howAr: 'يمنع الحركة والليزر، لكنه يتحطم بأي انفجار.',
      tip: 'Blast it open with Volatile Nitro, a Seismic Charge [Space], or drill straight through as Sparky.',
      tipAr: 'فجّره بعبوة نيترو أو شحنة زلزالية [مسافة]، أو احفره مباشرة بشخصية سباركي.'
    },
    {
      id: 'NITRO',
      category: 'prop',
      preview: 'NITRO',
      name: 'Volatile Nitro Barrel',
      nameAr: 'برميل نيترو متفجر',
      how: 'Detonates in a 3×3 blast when dropped, hit by another object, or heated by a laser.',
      howAr: 'ينفجر بمساحة 3×3 عند سقوطه أو اصطدامه أو تسخينه بالليزر.',
      tip: 'Push it off ledges to breach Cracked Bedrock walls or strip HP off armored enemies.',
      tipAr: 'ادفعه ليسقط ويفجّر الجدران المتشققة أو يُلحق الضرر بالزعماء.'
    },
    {
      id: 'CHARGE_PICKUP',
      category: 'prop',
      preview: 'CHARGE',
      name: 'Seismic Charge',
      nameAr: 'شحنة زلزالية',
      how: 'Collectible timed explosive that arms a 2.6-second 3×3 blast.',
      howAr: 'عبوة متفجرة مؤقتة تنفجر بمساحة 3×3 بعد 2.6 ثانية.',
      tip: 'Press [Space] (or tap CHARGE on mobile) to drop it, then step at least 2 tiles clear.',
      tipAr: 'اضغط [مسافة] (أو زر العبوة بالهاتف) لوضعها ثم ابتعد خليتين على الأقل.'
    },
    {
      id: 'SWITCH',
      category: 'prop',
      preview: 'SWITCH',
      name: 'Switch Plate & Force Gate',
      nameAr: 'لوحة الضغط وبوابة الطاقة',
      how: 'Force Gates stay sealed until a Switch Plate is held down.',
      howAr: 'بوابات الطاقة تبقى مغلقة حتى يتم الضغط على اللوحة.',
      tip: 'Push a boulder or prism onto the glowing plate to keep the gate open permanently.',
      tipAr: 'ادفع صخرة أو موشوراً فوق اللوحة المضيئة لإبقاء البوابة مفتوحة.'
    },
    {
      id: 'LAVA',
      category: 'hazard',
      preview: 'LAVA',
      name: 'Spreading Magma',
      nameAr: 'حمم بركانية متدفقة',
      how: 'Creeps steadily into every adjacent open tunnel and melts rigs on touch.',
      howAr: 'تزحف تدريجياً نحو كل نفق مفتوح وتُذيب الحفارة فور ملامستها.',
      tip: 'Earth, rock, and boulders hold it back—leave dirt plugs intact or freeze it with a Cryo-Core.',
      tipAr: 'التربة والصخور تحجزها—اترك سدادات ترابية أو جمّدها بنواة التبريد.'
    },
    {
      id: 'LASER',
      category: 'hazard',
      preview: 'LASER',
      name: 'Ruby Laser Emitter',
      nameAr: 'باعث الليزر الياقوتي',
      how: 'Fires a continuous lethal beam across open space.',
      howAr: 'يطلق شعاعاً قاتلاً مستمراً عبر الفراغات المفتوحة.',
      tip: 'Keep earth in its line or push a boulder in front as a shutter. Beams also vaporize monsters and detonate Nitro.',
      tipAr: 'اترك التربة أمامه أو ادفع صخرة كحاجز. الشعاع يدمر الوحوش ويفجّر النيترو أيضاً.'
    },
    {
      id: 'WARP',
      category: 'prop',
      preview: 'WARP',
      name: 'Quantum Warp Pad',
      nameAr: 'منصة النقل الكمّي',
      how: 'Instantly teleports your rig—or pushed/falling boulders and Nitro—to its linked pad.',
      howAr: 'تنقل حفارتك—أو الصخور والنيترو—فوراً إلى المنصة المقابلة عبر الصخر.',
      tip: 'Push or drop a boulder onto a Warp Pad to bypass solid rock walls or ambush monsters.',
      tipAr: 'ادفع أو أسقط صخرة على المنصة لتجاوز الجدران الصلبة أو مفاجأة الوحوش.'
    },
    {
      id: 'CRYO',
      category: 'prop',
      preview: 'CRYO',
      name: 'Cryo-Stasis Core',
      nameAr: 'نواة التجميد الكمّي',
      how: 'Triggers a frost shockwave the moment you touch or drill it.',
      howAr: 'تطلق موجة تجميد فور لمسها أو حفرها.',
      tip: 'Petrifies all Magma in a 7×7 zone into safe diggable earth and freezes every monster for 4.5s.',
      tipAr: 'تحوّل الحمم في نطاق 7×7 إلى تربة آمنة وتجمّد كل الوحوش لمدة 4.5 ثانية.'
    },
    {
      id: 'BOUNCE',
      category: 'prop',
      preview: 'BOUNCE',
      name: 'Spore Bounce Pad',
      nameAr: 'وسادة الارتداد الفطرية',
      how: 'Boosts your rig 1 extra tile and ricochets falling boulders up to 3 tiles sideways.',
      howAr: 'تدفع حفارتك خلية إضافية وترتد الصخور الساقطة جانبياً حتى 3 خلايا.',
      tip: 'Drop boulders onto Bounce Pads to fire them horizontally onto switches or hazards.',
      tipAr: 'أسقط الصخور عليها لقذفها أفقياً نحو لوحات الضغط أو الوحوش.'
    },
    {
      id: 'PRISM',
      category: 'prop',
      preview: 'PRISM',
      name: '45° Crystal Prism',
      nameAr: 'موشور بلوري 45°',
      how: 'Redirects laser beams 90° along its glowing cyan diagonal mirror plane.',
      howAr: 'يعكس أشعة الليزر بزاوية 90° وفق خطه المائل المضيء.',
      tip: 'Push it sideways into a beam, or use Snap-Drill (Shift+Dir / SNAP) to rotate it 90°.',
      tipAr: 'ادفعه جانباً داخل الشعاع، أو استخدم الحفر الثابت (Shift+اتجاه) لتدويره 90°.'
    },
    {
      id: 'GEYSER',
      category: 'prop',
      preview: 'GEYSER',
      name: 'Hydro-Geyser Vent',
      nameAr: 'فوهة الينبوع المائي',
      how: 'Upward jet lifts boulders, gems, and Nitro up to 4 tiles against gravity.',
      howAr: 'تيار مائي صاعد يرفع الصخور والبلورات والنيترو 4 خلايا للأعلى.',
      tip: 'Push heavy props into the stream to hoist them onto high ledges or into Warp Pads.',
      tipAr: 'ادفع الصخور داخل التيار لرفعها فوق الحواف أو نحو منصات النقل.'
    },
    {
      id: 'PHASE',
      category: 'prop',
      preview: 'PHASE',
      name: 'Quantum Phase Block',
      nameAr: 'مكعب الطور الكمّي',
      how: 'Cycles between solid barrier and open floor every 3.2 seconds.',
      howAr: 'يتبدل بين حاجز صلب وأرضية مفتوحة كل 3.2 ثانية.',
      tip: 'Time your dash through open windows—or weight a Switch Plate to lock Phase Blocks open.',
      tipAr: 'وقّت مرورك عند انفتاحه—أو اضغط لوحة ضغط لتثبيته مفتوحاً.'
    },
    {
      id: 'WISP',
      category: 'monster',
      preview: 'WISP',
      name: 'Plasma Wisp',
      nameAr: 'طيف البلازما',
      how: 'Patrols open tunnels by hugging walls. Fatal on contact.',
      howAr: 'يدور في الأنفاق بمحاذاة الجدران. لمسه قاتل.',
      tip: 'Drop a boulder on it to burst it into a 3×3 ring of up to 9 Argon Gems!',
      tipAr: 'أسقط صخرة فوقه لتفجيره إلى حلقة 3×3 من بلورات الأرجون (حتى 9 بلورات)!'
    },
    {
      id: 'HUNTER',
      category: 'monster',
      preview: 'HUNTER',
      name: 'Stalker Hunter',
      nameAr: 'الصياد المتعقب',
      how: 'Actively hunts you through every open corridor.',
      howAr: 'يطاردك بنشاط عبر كل الممرات المفتوحة.',
      tip: 'Lure it beneath a wobbling boulder or across a ruby laser beam. Drops +1 Gem.',
      tipAr: 'استدرجه تحت صخرة مهتزة أو أمام شعاع ليزر. يُسقط بلورة أرجون.'
    },
    {
      id: 'CREEPER',
      category: 'monster',
      preview: 'CREEPER',
      name: 'Bio-Spore Creeper',
      nameAr: 'زاحف الأبواغ الحيوي',
      how: 'Roams open rooms and regrows diggable earth behind itself every 4 steps.',
      howAr: 'يتجول في الغرف ويعيد إنبات التربة خلفه كل 4 خطوات.',
      tip: 'Crush it with a boulder or laser to claim +3 Gems and spawn a permanent Bounce Pad!',
      tipAr: 'اسحقه بصخرة أو ليزر للحصول على +3 بلورات وإنشاء وسادة ارتداد دائمة!'
    },
    {
      id: 'TESLA',
      category: 'monster',
      preview: 'TESLA',
      name: 'Shielded Tesla Sentry',
      nameAr: 'حارس تيسلا المدرع',
      how: 'Hunts you through tunnels—and its top electric dome deflects falling boulders!',
      howAr: 'يطاردك عبر الأنفاق—وقبته الكهربائية تصد الصخور الساقطة!',
      tip: 'Overload it with a redirected Laser beam, Nitro blast, or Overdrive Super [F]. Drops +4 Gems.',
      tipAr: 'عطّله بشعاع ليزر معكوس أو انفجار نيترو أو القدرة الخارقة [F]. يُسقط +4 بلورات.'
    },
    {
      id: 'ANGLER',
      category: 'monster',
      preview: 'ANGLER',
      name: 'Abyssal Mecha-Angler',
      nameAr: 'صياد الأعماق الآلي',
      how: 'Relentlessly hunts you and burrows straight through solid Earth walls!',
      howAr: 'يطاردك بلا هوادة ويحفر طريقه مباشرة عبر جدران التربة!',
      tip: 'Only solid Rock stops it. Lead it under a hanging boulder or laser for +5 Gems.',
      tipAr: 'الصخر الصلب فقط يوقفه. استدرجه تحت صخرة معلقة أو ليزر للحصول على +5 بلورات.'
    },
    {
      id: 'WRAITH',
      category: 'monster',
      preview: 'WRAITH',
      name: 'Astral Void Wraith',
      nameAr: 'شبح الفراغ النجمي',
      how: 'Chases through corridors and quantum-blinks across 1-tile walls every 2.4 seconds.',
      howAr: 'يطاردك ويقفز آنياً عبر الجدران بسمك خلية واحدة كل 2.4 ثانية.',
      tip: 'Never hide behind a 1-tile wall—drop a boulder or lure it into a laser for a 9-Gem burst!',
      tipAr: 'لا تعتمد على جدار بسمك خلية—أسقط فوقه صخرة أو ليزر لانفجار 9 بلورات!'
    },
    {
      id: 'BOSS',
      category: 'monster',
      preview: 'BOSS',
      name: 'Core Emperor Dreadnought',
      nameAr: 'الإمبراطور الآلي المدرع',
      how: 'Armored multi-HP Boss (3 HP, or 5 HP in the final campaign) that stalks the arena.',
      howAr: 'زعيم مدرع متعدد نقاط الصحة (3 أو 5 نقاط) يطاردك في الساحة.',
      tip: 'Every boulder drop, Nitro blast, or sustained laser hit strips 1 HP, stuns it, and scatters 3 Gems!',
      tipAr: 'كل صخرة ساقطة أو انفجار نيترو أو ليزر ينقص 1 صحة ويشلّه وينثر 3 بلورات!'
    }
  ];

  const ENTRY_MAP = new Map(CODEX_ENTRIES.map(e => [e.id, e]));

  class ArgonCodex {
    constructor() {
      this.seen = this.loadSeen();
      this.queue = [];
      this.activeEntry = null;
    }

    loadSeen() {
      try {
        const raw = localStorage.getItem(SEEN_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return new Set(parsed);
        }
      } catch (e) {}
      return new Set();
    }

    saveSeen() {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(this.seen)));
      } catch (e) {}
    }

    resetSeen() {
      this.seen = new Set();
      this.queue = [];
      this.activeEntry = null;
      try { localStorage.removeItem(SEEN_KEY); } catch (e) {}
    }

    getPresentIds(engine) {
      if (!engine || !engine.terrain) return [];
      const found = new Set();
      const { TILE, FLOOR, ENT_TYPE } = window.ArgonEngine || {};
      if (!TILE) return [];

      for (let y = 0; y < engine.rows; y++) {
        for (let x = 0; x < engine.cols; x++) {
          const t = engine.terrain[y][x];
          const f = engine.floor[y][x];
          if (t === TILE.CRACKED) found.add('CRACKED');
          else if (t === TILE.LAVA) found.add('LAVA');
          else if (t === TILE.CHARGE_PICKUP) found.add('CHARGE_PICKUP');
          else if (t === TILE.CRYO) found.add('CRYO');
          else if (t === TILE.LASER_R || t === TILE.LASER_L || t === TILE.LASER_D || t === TILE.LASER_U) found.add('LASER');

          if (f === FLOOR.SWITCH || f === FLOOR.GATE) found.add('SWITCH');
          else if (f === FLOOR.WARP) found.add('WARP');
          else if (f === FLOOR.BOUNCE) found.add('BOUNCE');
          else if (f === FLOOR.GEYSER) found.add('GEYSER');
          else if (f === FLOOR.PHASE) found.add('PHASE');
        }
      }

      for (let i = 0; i < engine.entities.length; i++) {
        const e = engine.entities[i];
        if (!e || e.dead) continue;
        if (ENTRY_MAP.has(e.type)) found.add(e.type);
      }

      // Return in canonical Codex order (monsters & signature props prioritized cleanly)
      return CODEX_ENTRIES.filter(e => found.has(e.id)).map(e => e.id);
    }

    // Detects newly encountered props/monsters on level load, marks them seen, and queues at most 2 cards
    queueNewForEngine(engine) {
      const present = this.getPresentIds(engine);
      const fresh = [];
      for (const id of present) {
        if (!this.seen.has(id)) {
          this.seen.add(id);
          const entry = ENTRY_MAP.get(id);
          if (entry) fresh.push(entry);
        }
      }
      if (fresh.length === 0) {
        this.queue = [];
        this.activeEntry = null;
        return [];
      }
      this.saveSeen();
      // Prioritize monsters & unique props first, cap toast queue to 3 so we never spam the player
      fresh.sort((a, b) => {
        const rank = c => (c.category === 'monster' ? 0 : (c.category === 'hazard' ? 1 : 2));
        return rank(a) - rank(b);
      });
      this.queue = fresh.slice(0, 3);
      this.activeEntry = this.queue.shift() || null;
      return this.activeEntry ? [this.activeEntry, ...this.queue] : [];
    }

    advance() {
      this.activeEntry = this.queue.shift() || null;
      return this.activeEntry;
    }

    dismissAll() {
      this.queue = [];
      this.activeEntry = null;
    }

    getEntry(id) {
      return ENTRY_MAP.get(id) || null;
    }
  }

  window.ArgonCodex = new ArgonCodex();
  window.ArgonCodex.ENTRIES = CODEX_ENTRIES;
})();
