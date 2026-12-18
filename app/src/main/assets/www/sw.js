// 不朽之旅 v1.0.0 - PWA 离线缓存 Service Worker（支持手机端安装到桌面后离线全屏运行）
const CACHE_NAME = 'immortal-journey-v1.0.0-r4';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './src/icons.js',
  './src/audio.js',
  './src/cards.js',
  './src/engine.js',
  './src/ai.js',
  './src/rulebook.js',
  './src/profile.js',
  './src/deckbuilder.js',
  './src/tutorial.js',
  './src/ui.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/home-keyart.jpg',
  './assets/table-bg.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => cached);
    })
  );
});
