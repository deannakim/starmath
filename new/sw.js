// 오프라인 저장: 한 번 열면 인터넷 없이도 동작 + 느린 망에서 3.5초 타임아웃 시 저장본 즉시 응답
// 앱(코드)은 버전마다 새 칸에, 그림·글꼴(a/)은 버전과 상관없는 칸에 둔다. a/ 의 정리는 js/assets.js 가 한다
const VERSION = 'starmath2-v172';
const ASSETS = 'starmoa-assets';
const NET_TIMEOUT_MS = 3500;
const FILES = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const HOME = new URL('./', self.location).href, ADIR = HOME + 'a/';

// 방금 화면이 받은 index.html 을 또 통째로 받지 않게, 바뀌었는지만 묻는다(no-cache)
function fillShell() {
  return caches.open(VERSION).then((c) => Promise.all([c.addAll(FILES), fetch(HOME, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('index ' + r.status); return c.put(HOME, r); })]));
}
self.addEventListener('install', (e) => {
  e.waitUntil(fillShell().then(() => self.skipWaiting()));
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
    (req.mode === 'navigate' ? c.match(HOME) : c.match(req, { ignoreSearch: true })));
}

// 그림·글꼴: 이름이 곧 내용이라 저장본이 있으면 그대로 쓴다
function asset(e) {
  return caches.open(ASSETS).then((c) => c.match(e.request.url).then((m) => m || fetch(e.request).then((r) => {
    if (r.status === 200) { const cp = r.clone(); try { e.waitUntil(c.put(e.request.url, cp).catch(() => {})); } catch (x) { /* 이미 끝남 */ } }
    return r;
  })));
}

// 인터넷이 빠르면 새 버전 먼저(최대 3.5초 대기), 느리거나 오프라인이면 저장본 즉시 응답
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const req = e.request;
  if (req.url.startsWith(ADIR)) { e.respondWith(asset(e)); return; }
  e.respondWith(
    fetchWithTimeout(req, NET_TIMEOUT_MS).then((r) => {
      const own = req.url.startsWith(HOME), nav = req.mode === 'navigate', at = req.url.split(/[?#]/)[0];
      if ((own && (r.status !== 200 || r.redirected)) || (nav && at !== HOME && at !== HOME + 'index.html')) return r;   // 오류 쪽이나 다른 문서를 앱 자리에 저장하지 않는다
      const cp = r.clone(), key = nav ? HOME : req;
      const work = caches.open(VERSION)
        .then((c) => c.put(key, cp).then(() => (nav ? c.match('./manifest.webmanifest').then((m) => m || c.addAll(FILES)) : null)))
        .catch(() => {});
      try { e.waitUntil(work); } catch (x) { /* 이미 응답이 끝남 */ }
      return r;
    }).catch((err) => matchFromCache(req).then((m) => { if (m) return m; throw err; }))
  );
});
