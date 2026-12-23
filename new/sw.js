// 오프라인 저장: 한 번 열면 인터넷 없이도 동작 + 느린 망에서 3.5초 타임아웃 시 저장본 즉시 응답
const VERSION = 'starmath2-v148';
const NET_TIMEOUT_MS = 3500;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('starmath2-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(req, ms) {
  if (typeof AbortController !== 'function') return fetch(req);
  const ctrl = new AbortController();
  const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { /* */ } }, ms);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

function matchFromCache(req) {
  return caches.open(VERSION).then((c) =>
    c.match(req)
      .then((m) => m || c.match(req, { ignoreSearch: true }))
      .then((m) => m || (req.mode === 'navigate' ? c.match('./index.html').then((i) => i || c.match('./')) : undefined))
  );
}

// 인터넷이 빠르면 새 버전 먼저(최대 3.5초 대기), 느리거나 오프라인이면 저장본 즉시 응답
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const req = e.request;
  e.respondWith(
    fetchWithTimeout(req, NET_TIMEOUT_MS).then((r) => {
      const cp = r.clone();
      const work = caches.open(VERSION)
        .then((c) => c.put(req, cp).then(() => (req.mode === 'navigate' ? c.match('./manifest.webmanifest').then((m) => m || c.addAll(FILES)) : null)))
        .catch(() => {});
      try { e.waitUntil(work); } catch (x) { /* 이미 응답이 끝남 */ }
      return r;
    }).catch(() => matchFromCache(req).then((m) => m || Response.error()))
  );
});
