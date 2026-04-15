/**
 * Service Worker - جوهرة الحرمين
 * ═══════════════════════════════════════════════════
 * استراتيجية التخزين المؤقت:
 *   - shell التطبيق: precache عند التثبيت
 *   - ملفات static محلية: stale-while-revalidate
 *   - ملف Excel الخارجي: network-first مع احتياطي من الكاش
 *   - طلبات التنقل (navigation): cache-first ثم شبكة
 * ═══════════════════════════════════════════════════
 */

const CACHE_NAME = 'jh-v1';

// الملفات الأساسية التي يجب تخزينها عند التثبيت
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './css/print.css',
  './js/config.js',
  './js/db.js',
  './js/ui.js',
  './js/auth.js',
  './js/router.js',
  './js/products.js',
  './js/search.js',
  './js/scanner.js',
  './js/pos.js',
  './js/invoice.js',
  './js/pricecheck.js',
  './js/app.js',
  './js/vendor/xlsx.full.min.js',
  './js/vendor/html5-qrcode.min.js',
  './js/vendor/qrcode.min.js',
  './assets/logo.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './icons/favicon.ico'
];

// التثبيت: تخزين shell التطبيق
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch((err) => {
        // تجاهل الأخطاء على الملفات الاختيارية
        console.warn('[SW] بعض الملفات فشل تخزينها:', err);
      }))
      .then(() => self.skipWaiting())
  );
});

// التفعيل: تنظيف الكاش القديم
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// معالجة الطلبات
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // لا نتعامل إلا مع GET
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // ملف Excel الخارجي: network-first
  if (url.hostname.includes('raw.githubusercontent.com') || url.pathname.endsWith('.xlsx')) {
    event.respondWith(networkFirst(req));
    return;
  }

  // طلبات التنقل (HTML): cache-first مع تحديث من الشبكة
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => cached || fetch(req))
    );
    return;
  }

  // static same-origin: stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }

  // غير ذلك: cache ثم شبكة
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).catch(() => cached))
  );
});

// استراتيجية: الشبكة أولاً، ثم الكاش
async function networkFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.status === 200) cache.put(req, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    throw err;
  }
}

// استراتيجية: الكاش مع تحديث في الخلفية
async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  const fetchPromise = fetch(req).then((resp) => {
    if (resp && resp.status === 200) cache.put(req, resp.clone());
    return resp;
  }).catch(() => cached);
  return cached || fetchPromise;
}
