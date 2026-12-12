// sw.js — Offline PWA Service Worker for Argon Miners 2.0
const CACHE_NAME = 'argon-miners-v6';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './vendor/three.module.min.js',
  './vendor/meshopt_decoder.js',
  './js/three-boot.js',
  './js/i18n.js',
  './js/eva.js',
  './js/tutorial.js',
  './js/assets-http.js',
  './js/audio.js',
  './js/levels.js',
  './js/engine.js',
  './js/glb-loader.js',
  './js/renderer.js',
  './js/renderer3d.js',
  './js/net.js',
  './js/editor.js',
  './js/mobile-controls.js',
  './js/main.js',
  './assets/models/manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/sprites/abyss_angler.png',
  './assets/sprites/boss_mech.png',
  './assets/sprites/boulder.png',
  './assets/sprites/cracked.png',
  './assets/sprites/cryo_orb.png',
  './assets/sprites/exit_sealed.png',
  './assets/sprites/force_gate.png',
  './assets/sprites/gem.png',
  './assets/sprites/geyser_vent.png',
  './assets/sprites/hunter.png',
  './assets/sprites/laser_turret.png',
  './assets/sprites/mushroom_pad.png',
  './assets/sprites/nitro.png',
  './assets/sprites/phase_block.png',
  './assets/sprites/portal.png',
  './assets/sprites/prism_mirror.png',
  './assets/sprites/robot1.png',
  './assets/sprites/robot2.png',
  './assets/sprites/robot3.png',
  './assets/sprites/robot4.png',
  './assets/sprites/rock.png',
  './assets/sprites/spore_creeper.png',
  './assets/sprites/switch_plate.png',
  './assets/sprites/tesla_bot.png',
  './assets/sprites/tnt.png',
  './assets/sprites/void_phantom.png',
  './assets/sprites/warp_pad.png',
  './assets/sprites/wisp.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

function isImageRequest(request) {
  const url = new URL(request.url);
  return /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname);
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for static sprite/icon images
  if (isImageRequest(event.request)) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        const networkFetch = fetch(event.request)
          .then(response => {
            if (response && response.status === 200 && response.type === 'basic') {
              const clone = response.clone();
              event.waitUntil(
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone))
              );
            }
            return response;
          })
          .catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));

        return cached || networkFetch;
      })
    );
    return;
  }

  // Network-first for HTML/JS/CSS/JSON so fresh deploys appear immediately while working offline
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone))
          );
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then(
          cached => cached || new Response('Offline — please reconnect to load Argon Miners.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          })
        )
      )
  );
});
