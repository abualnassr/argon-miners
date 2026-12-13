// js/i18n.js — Full Bilingual Localization Engine (English + العربية RTL)
// Adapted from Tiberium Watch i18n architecture for Argon Miners 2.0
(function () {
  const STORAGE_KEY = 'argon_lang';

  let currentLang = 'en';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') currentLang = saved;
  } catch (e) {}

  try {
    if (typeof window !== 'undefined' && window.location) {
      const search = window.location.search || '';
      const hash = window.location.hash || '';
      if (/(?:^|[?&#])lang=ar(?:&|$)/i.test(search) || /(?:^|[?&#])lang=ar(?:&|$)/i.test(hash)) {
        currentLang = 'ar';
      } else if (/(?:^|[?&#])lang=en(?:&|$)/i.test(search) || /(?:^|[?&#])lang=en(?:&|$)/i.test(hash)) {
        currentLang = 'en';
      }
    }
  } catch (e) {}

  const STR_AR = {
    // Brand & Title
    'Argon Miners': 'منقبو الأرجون',
    'ARGON MINERS': 'منقبو الأرجون',
    'DEEP CORE EXCAVATION SIMULATOR': 'محاكي التنقيب في الأعماق السحيقة',
    'ARGON MINERS 2.0 • ULTRA 2D EDITION': 'منقبو الأرجون 2.0 • النسخة الثنائية المطوّرة',
    '🔥 Endless Descent': '🔥 هبوط لا نهائي',
    '📅 Daily Run': '📅 تحدي اليوم',
    '🧬 Mastery Lab': '🧬 مختبر التطوير',
    '🧬 RIG MASTERY LAB': '🧬 مختبر تطوير الحفارات Mk.II',
    '🔥 ENDLESS DESCENT SETUP': '🔥 إعداد الهبوط اللانهائي',
    '✨ GPU Bloom & Shockwave Post-FX': '✨ توهّج GPU وموجات الصدمة الثنائية',
    '2D WebGL HDR glow, magma shimmer & blast warp (pure 2D)': 'توهج HDR ثنائي الأبعاد وتموّج الصهارة بدون ثلاثي أبعاد',
    'CHOOSE A RIG UPGRADE': 'اختر ترقية للحفارة',
    'Ultra 2D': 'ثنائي فائق',
    'Read the terrain → Dig the earth → Disturb the weight above you → Grab the glowing Argon crystals → Escape what you set off.':
      'اقرأ التضاريس ← احفر الأرض ← حرّك الصخور فوقك ← اجمع بلورات الأرجون المتوهجة ← اهرب مما أطلقته!',
    '▶ Launch Expedition': '▶ ابدأ الرحلة',
    '☰ Campaigns & Levels (7 Campaigns)': '☰ الحملات والمراحل (7 حملات)',
    '🌐 Multiplayer (P2P)': '🌐 لعب جماعي مباشر (P2P)',
    '🎓 Boot Camp': '🎓 تدريب سريع',
    '🛠 Level Workshop': '🛠 ورشة المراحل',
    '📦 Classic 2D (v1)': '📦 النسخة الكلاسيكية (v1)',

    // HUD
    'Argon': 'أرجون',
    'Time': 'الوقت',
    'EXIT SEALED': 'المخرج مغلق',
    'EXIT OPEN!': 'المخرج مفتوح!',
    ' Super': ' خارق',
    ' Rewind': ' إرجاع',
    ' Retry': ' إعادة',
    ' Levels': ' المراحل',
    ' Workshop': ' الورشة',
    ' P2P': ' جماعي',
    '3D PBR': 'ثلاثي PBR',
    '2D HD': 'ثنائي HD',
    '2D Vector': 'متجهي 2D',
    'EN': 'عربي',
    'AR': 'EN',

    // Robots
    '1. RUSTY': '1. راستي',
    '2. SPARKY': '2. سباركي',
    '3. VULCAN': '3. فولكان',
    '4. AERO': '4. إيرو',
    'Fast Push + Long Wobble': 'دفع سريع + تأخير سقوط الصخور',
    'Fast Dig + Drill Cracked Walls': 'حفر سريع + تكسير الجدران المتشققة',
    '1 Shield + 1 Bonus Charge': 'درع حراري + عبوة متفجرة إضافية',
    '+20% Speed + Gem Tractor': 'سرعة +20% + جاذب البلورات',
    'Rusty': 'راستي',
    'Sparky': 'سباركي',
    'Vulcan': 'فولكان',
    'Aero': 'إيرو',

    // Soundtracks
    '🎵 Soundtrack:': '🎵 الموسيقى:',
    '1. Crystal Caverns': '1. كهوف البلورات',
    '2. Magma Pulse': '2. نبض الصهارة',
    '3. Argon Chiptune': '3. أرجون كلاسيك',
    '4. Deep Core Chill': '4. هدوء الأعماق',
    'T1: Caverns': 'م1: كهوف',
    'T2: Magma': 'م2: صهارة',
    'T3: Arcade': 'م3: أركيد',
    'T4: Abyss': 'م4: أعماق',

    // Banners & Softlock
    'RIG CRUSHED': 'تحطمت الحفارة',
    'SECTOR CLEARED!': 'تم اجتياز القطاع!',
    'CAVERN UNSOLVABLE': 'الكهف غير قابل للحل',
    'CAVERN UNSOLVABLE — [Z] REWIND OR [R] RETRY': 'الكهف غير قابل للحل — [Z] إرجاع أو [R] إعادة',
    'Not enough Argon remains to unseal the exit.': 'لا توجد بلورات أرجون كافية لفتح المخرج.',
    'The extraction exit is permanently blocked or destroyed.': 'تم إغلاق أو تدمير مخرج الإخلاء نهائياً.',
    'Retry [R / Space]': 'إعادة [R / مسافة]',
    'Next Sector [Space]': 'القطاع التالي [مسافة]',
    '⏪ Rewind 3s [Z]': '⏪ إرجاع 3 ثوانٍ [Z]',
    'Level Select': 'اختيار المرحلة',

    // Settings
    '⚙️ AUDIO & GAMEPLAY SETTINGS': '⚙️ إعدادات الصوت واللعب',
    '🎵 Music Volume': '🎵 مستوى الموسيقى',
    '🔊 Sound Effects (SFX)': '🔊 المؤثرات الصوتية',
    '🗣️ EVA Voice Callouts': '🗣️ نداءات صوت إيفا التكتيكية',
    'Spoken sci-fi tactical alerts for exit, shields & softlocks': 'تنبيهات صوتية تكتيكية للمخرج والدرع وحالة الكهف',
    '🎨 Render Engine': '🎨 محرك الرسوميات',
    'Switch between 2.5D WebGL PBR Diorama, 2D HD Sprites, or Vector': 'التبديل بين المجسم ثلاثي الأبعاد والرسوم الثنائية',
    '🌍 Language / اللغة': '🌍 اللغة / Language',
    'Instant bilingual English & Arabic RTL interface': 'تبديل فوري بين الإنجليزية والعربية (من اليمين لليسار)',
    '🎮 Mobile Movement Mode': '🎮 نمط التحكم باللمس',
    'Exclusive recognizer: Fixed 4-Button Pad or 4-Way Swipe + Hold': 'أزرار اتجاهات ثابتة أو السحب والضغط المستمر',
    '4-Button Pad (Default)': 'أزرار 4 اتجاهات (افتراضي)',
    '4-Way Swipe + Hold': 'سحب + ضغط مستمر',
    '↔️ Control Side (Mirror)': '↔️ جهة التحكم (عكس)',
    'Place movement pad & Snap-Drill under preferred thumbs': 'اختر موقع أزرار الحركة وزر الحفر الثابت',
    'Pad Left / Drill Right': 'حركة يسار / حفر يمين',
    'Pad Right / Drill Left': 'حركة يمين / حفر يسار',
    '🕹️ Floating Swipe Indicator': '🕹️ مؤشر السحب العائم',
    '📳 Mobile Haptics & iOS Taptic': '📳 الاهتزاز التفاعلي للهاتف',
    '🏆 Achievements': '🏆 الإنجازات',
    '⚠️ Reset Saved Progress': '⚠️ مسح التقدم المحفوظ',
    'Done': 'تم',
    '✕ Close': '✕ إغلاق',
    'Close': 'إغلاق',

    // Campaigns
    'SELECT CAMPAIGN & STRATUM': 'اختر الحملة والقطاع',
    '7 EXPEDITION CAMPAIGNS • 84 SECTORS • 252 STARS': '7 حملات استكشافية • 84 قطاعاً • 252 نجمة',
    '🛠 New Custom Level': '🛠 مرحلة مخصصة جديدة',
    'YOUR WORKSHOP LEVELS': 'مراحل ورشتك المخصصة',
    'Campaign 1: Deep Core Awakening': 'الحملة 1: صحوة الأعماق',
    'Campaign 2: Quantum Cobalt Vaults': 'الحملة 2: خزائن الكوبالت الكمّي',
    'Campaign 3: Obsidian Inferno': 'الحملة 3: جحيم الأوبسيديان',
    'Campaign 4: Bio-Spore Abyss': 'الحملة 4: هاوية الأبواغ الحيوية',
    'Campaign 5: Clockwork Prism Foundry': 'الحملة 5: مصهر الموشور الآلي',
    'Campaign 6: Sunken Abyssal Trench': 'الحملة 6: الخندق السحيق الغارق',
    'Campaign 7: Astral Void Singularity': 'الحملة 7: تفرد الفراغ النجمي',

    // Touch controls
    '⚡ SUPER': '⚡ خارق',
    '⏪ REWIND': '⏪ إرجاع',
    '⚡ SNAP DRILL': '⚡ حفر ثابت',
    '🧨 CHARGE': '🧨 عبوة',
    '↻ RETRY': '↻ إعادة',
    'Hold + Dir': 'اضغط + اتجاه',
    'Drop Bomb': 'إسقاط عبوة',
    'Instant': 'فوري',

    // P2P Multiplayer
    '🌐 SERVERLESS WEBRTC P2P': '🌐 لعب جماعي مباشر WebRTC P2P',
    'Zero backend servers — direct peer-to-peer Co-op Excavation or 1v1 Crystal Race via a 1-click invite link.':
      'بدون خوادم — تعاون مباشر في التنقيب أو سباق بلورات 1 ضد 1 عبر رابط دعوة بنقرة واحدة.',
    '2P Co-op Excavation': 'تعاون ثنائي في التنقيب',
    '1v1 Crystal Race': 'سباق البلورات 1 ضد 1',
    'Create Room & Copy Invite Link': 'إنشاء غرفة ونسخ رابط الدعوة',
    'Join Room (Paste Offer / Link)': 'انضمام للغرفة (الصق الرابط أو الكود)',
    'Complete Handshake (Host Paste Answer)': 'إتمام الربط (الصق كود الرد هنا)',
    'Disconnect': 'قطع الاتصال',
    'Connected': 'متصل',
    'Waiting for peer...': 'بانتظار اللاعب الآخر...',
    'Send': 'إرسال',
    'Ping Cavern': 'إشارة تكتيكية',

    // Boot Camp Tutorial
    'BOOT CAMP — STEP': 'المعسكر التدريبي — خطوة',
    'Skip Tutorial': 'تخطي التدريب',
    'Next Step →': 'الخطوة التالية ←',
    'Finish Boot Camp': 'إنهاء التدريب',
    'TUT_1_TITLE': 'التنقيب ودعم الصخور',
    'TUT_1_BODY': 'تحرك بـ WASD أو الأسهم لحفر التربة. حفارتك تسند الصخرة التي فوقك مباشرة — تحرك جانباً وشاهدها تهتز ثم تسقط!',
    'TUT_2_TITLE': 'الحفر الثابت (Snap-Drill)',
    'TUT_2_BODY': 'اضغط باستمرار على Shift + اتجاه (أو زر الحفر الثابت على الهاتف) لحفر خلية مجاورة أو سحب بلورة دون الدخول تحت صخرة ساقطة.',
    'TUT_3_TITLE': 'إرجاع الزمن (Chrono-Rewind)',
    'TUT_3_BODY': 'أخطأت أو حاصرتك صخرة؟ اضغط [Z] في أي وقت لإرجاع الزمن 3 ثوانٍ للخلف وإنقاذ رحلتك!',
    'TUT_4_TITLE': 'القدرات الخارقة للروبوتات',
    'TUT_4_BODY': 'لكل روبوت قدرة خارقة بالزر [F]: راستي يدفع الصخور بقوة، سباركي يحفر نفقاً ثلاثياً، فولكان يفجر موجة درع آمنة، وإيرو ينتقل آنياً!',
    'TUT_5_TITLE': 'جمع الأرجون وفتح المخرج',
    'TUT_5_BODY': 'اجمع العدد المطلوب من بلورات الأرجون لفتح بوابة المخرج، ثم اهرب قبل أن يلحق بك ما أطلقته في الكهف!',

    // EVA Voice Lines
    'EVA_EXIT_OPEN': 'تم بلوغ حصة الأرجون. بوابة المخرج مفتوحة.',
    'EVA_SOFTLOCK': 'تحذير: الكهف غير قابل للحل. يُنصح بإرجاع الزمن.',
    'EVA_SHIELD_LOST': 'تم استنفاد الدرع الحراري.',
    'EVA_OVERDRIVE': 'تفعيل الطاقة الخارقة.',
    'EVA_REWIND': 'تم تفعيل الإرجاع الزمني.',
    'EVA_BOSS_DOWN': 'تم تدمير زعيم الأعماق!',
    'EVA_WIN': 'تم تأمين القطاع بنجاح.',
    'EVA_P2P_JOIN': 'تم اتصال الشريك بنجاح.',
    'ARGON MINERS 2.5 • ULTRA 2D EDITION': 'منقبو الأرجون 2.5 • نسخة ثنائية الأبعاد فائقة',
    'Dig earth → Drop boulders → Grab glowing Argon → Escape alive.': 'احفر التربة ← أسقط الصخور ← اجمع الأرجون المتوهج ← اهرب حياً.',
    '▶ Play Now': '▶ العب الآن',
    '🏆 Leaderboard': '🏆 لوحة الصدارة',
    '🏆 GLOBAL LEADERBOARD': '🏆 لوحة الصدارة العالمية',
    '☰ Campaigns (84)': '☰ الحملات (84)',
    '🔥 Endless': '🔥 لا نهائي',
    '🧬 Mastery': '🧬 المختبر',
    '🌐 P2P': '🌐 جماعي',
    '🛠 Workshop': '🛠 الورشة',
    'Campaigns & Strata': 'الحملات والقطاعات',
    'Daily Deep-Core': 'التحدي اليومي',
    'Endless Descent': 'النزول اللانهائي',
    'Global Leaderboard': 'لوحة الصدارة العالمية',
    'Rig Mastery Lab': 'مختبر تطوير الحفارات',
    'Multiplayer (P2P)': 'اللعب الجماعي',
    'Workshop': 'الورشة',
    'Field Guide': 'دليل الوحوش والأدوات',
    'Boot Camp': 'المعسكر التدريبي',
    'Field Guide & Hazard Intel': 'دليل الميدان والوحوش والأدوات'
  };

  const STR_EN = {
    'TUT_1_TITLE': 'Digging & Overhead Weight',
    'TUT_1_BODY': 'Move with WASD or Arrow keys to carve earth. Your rig braces any resting boulder directly overhead — step aside and watch it wobble, then crash!',
    'TUT_2_TITLE': 'Precision Snap-Drill',
    'TUT_2_BODY': 'Hold SHIFT + Direction (or hold SNAP DRILL on phone) to dig an adjacent tile or snag a crystal without stepping under falling stone.',
    'TUT_3_TITLE': 'Chrono-Rewind Safety Net',
    'TUT_3_BODY': 'Triggered a bad avalanche or softlocked a gem? Press [Z] anytime to rewind 3 seconds and try a cleaner route.',
    'TUT_4_TITLE': 'Robot Overdrive Supers [F]',
    'TUT_4_BODY': 'Press [F] for your rig\'s signature Overdrive: Rusty mega-shoves boulders, Sparky bores a 3-tile tunnel, Vulcan triggers a safe 3×3 nova, and Aero phase-blinks!',
    'TUT_5_TITLE': 'Quota & Extraction',
    'TUT_5_BODY': 'Collect the required Argon crystals to unseal the extraction portal, then escape what you set off!',

    'EVA_EXIT_OPEN': 'Argon quota reached. Extraction portal unsealed.',
    'EVA_SOFTLOCK': 'Warning: cavern unsolvable. Chrono-rewind recommended.',
    'EVA_SHIELD_LOST': 'Thermal shield depleted.',
    'EVA_OVERDRIVE': 'Overdrive engaged.',
    'EVA_REWIND': 'Chrono rewind active.',
    'EVA_BOSS_DOWN': 'Core dreadnought neutralized.',
    'EVA_WIN': 'Sector secured. Extraction complete.',
    'EVA_P2P_JOIN': 'Co-op rig uplink established.'
  };

  const listeners = new Set();

  function isAr() {
    return currentLang === 'ar';
  }

  function getLang() {
    return currentLang;
  }

  function t(key, fallback) {
    if (isAr()) {
      if (Object.prototype.hasOwnProperty.call(STR_AR, key)) return STR_AR[key];
      return fallback !== undefined ? fallback : key;
    }
    if (Object.prototype.hasOwnProperty.call(STR_EN, key)) return STR_EN[key];
    return fallback !== undefined ? fallback : key;
  }

  function applyToDOM() {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    if (html) {
      html.lang = currentLang;
      html.dir = isAr() ? 'rtl' : 'ltr';
    }
    if (document.body) {
      document.body.classList.toggle('rtl-mode', isAr());
    }

    // Translate all elements with data-i18n
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (!key) return;
      el.textContent = t(key);
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (!key) return;
      el.title = t(key);
    });

    // Update language toggle buttons
    const langBtn = document.getElementById('lang-toggle-label');
    if (langBtn) langBtn.textContent = isAr() ? 'EN' : 'عربي';
    const langSelect = document.getElementById('setting-lang-select');
    if (langSelect) langSelect.value = currentLang;
  }

  function setLang(lang) {
    const next = lang === 'ar' ? 'ar' : 'en';
    currentLang = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (e) {}
    applyToDOM();
    listeners.forEach(fn => {
      try { fn(next); } catch (e) {}
    });
  }

  function toggleLang() {
    setLang(isAr() ? 'en' : 'ar');
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  window.ArgonI18n = {
    t,
    isAr,
    getLang,
    setLang,
    toggleLang,
    applyToDOM,
    onChange,
    STR_AR,
    STR_EN
  };
})();
