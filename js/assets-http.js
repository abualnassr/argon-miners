// js/assets-http.js — Lightweight HTTP Sprite Loader (replaces 1.5MB inline base64 when served via HTTP)
(function () {
  const SPRITE_KEYS = [
    'abyss_angler',
    'boss_mech',
    'boulder',
    'cracked',
    'cryo_orb',
    'exit_sealed',
    'force_gate',
    'gem',
    'geyser_vent',
    'hunter',
    'laser_turret',
    'mushroom_pad',
    'nitro',
    'phase_block',
    'portal',
    'prism_mirror',
    'robot1',
    'robot2',
    'robot3',
    'robot4',
    'rock',
    'spore_creeper',
    'switch_plate',
    'tesla_bot',
    'tnt',
    'void_phantom',
    'warp_pad',
    'wisp'
  ];

  const images = {};
  const readyCallbacks = [];
  let loadedCount = 0;
  const totalCount = SPRITE_KEYS.length;

  let resolveReady;
  const ready = new Promise(resolve => {
    resolveReady = resolve;
  });

  function checkComplete() {
    loadedCount++;
    if (loadedCount >= totalCount) {
      resolveReady();
      while (readyCallbacks.length > 0) {
        const cb = readyCallbacks.shift();
        try { cb(); } catch (e) {}
      }
    }
  }

  for (const key of SPRITE_KEYS) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = checkComplete;
    img.onerror = checkComplete;
    img.src = `assets/sprites/${key}.png`;
    images[key] = img;
  }

  window.ArgonAssets = {
    images,
    ready,
    isReady: () => loadedCount >= totalCount,
    onReady: cb => {
      if (typeof cb !== 'function') return;
      if (loadedCount >= totalCount) {
        cb();
      } else {
        readyCallbacks.push(cb);
      }
    }
  };
})();
