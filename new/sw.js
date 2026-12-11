// 오프라인 저장: 한 번 열면 인터넷 없이도 동작
const VERSION = 'starmath2-v112';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('starmath2-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// 인터넷 되면 새 버전 먼저, 안 되면 저장본
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => {
    const cp = r.clone();
    // 옛 앱이 저장본을 통째로 지웠으면(첫 화면 파일이 없으면) 화면을 열 때 다시 채운다
    const work = caches.open(VERSION).then((c) => c.put(e.request, cp).then(() => e.request.mode === 'navigate' ? c.match('./manifest.webmanifest').then((m) => m || c.addAll(FILES)) : null)).catch(() => {});
    try { e.waitUntil(work); } catch (x) { /* 이미 응답이 끝남 */ }
    return r;
  }).catch(() => caches.open(VERSION).then((c) => c.match(e.request).then((m) => m || c.match(e.request, { ignoreSearch: true })).then((m) => m || (e.request.mode === 'navigate' ? c.match('./index.html').then((i) => i || c.match('./')) : undefined)).then((m) => m || Response.error()))));
});
