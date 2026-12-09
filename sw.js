'use strict';

/* DOWNFALL CITY — offline cache (bump CACHE jab app files badlo) */
const CACHE = 'karachi-theft-auto-v1';
const ASSETS = [
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/util.js',
  './js/audio.js',
  './js/world.js',
  './js/entities.js',
  './js/missions.js',
  './js/game.js',
  './js/touch.js',
  './assets/audio/azan.mp3',
  './assets/map-karachi.webp',
  './assets/logo.webp',
  './assets/chars/ch1.webp',
  './assets/chars/ch2.webp',
  './assets/chars/ch3.webp',
  './assets/chars/ch4.webp',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-512-maskable.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => (
        e.request.mode === 'navigate'
          ? caches.match('./index.html')
          : new Response('', { status: 504, statusText: 'Offline' })
      ));
    })
  );
});
