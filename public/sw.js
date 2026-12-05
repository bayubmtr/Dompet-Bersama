// Dompet Bersama - Service Worker
// Handles: Push notifications + offline cache

const CACHE_NAME = 'dompet-bersama-v2';
const STATIC_ASSETS = ['/', '/index.html'];

// ─── Install: Cache aset statis ───────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// ─── Activate: Bersihkan cache lama ───────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ─── Fetch: Network-first, fallback ke cache ──────────────────────────────────
self.addEventListener('fetch', (event) => {
  let url;
  try { url = new URL(event.request.url); } catch { return; }

  // Hanya cache GET request dari http/https — skip extension, data:, blob:, API, dll
  if (event.request.method !== 'GET') return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.pathname.startsWith('/api/')) return;
  // Manifest versi dan APK selalu diambil langsung agar tidak menyajikan versi lama.
  if (
    url.pathname === '/version.json' ||
    url.pathname === '/android-release.json' ||
    url.pathname === '/android-update-policy.json' ||
    url.pathname.endsWith('.apk')
  ) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        // Hanya cache response 200 dari origin yang sama (bukan opaque cross-origin)
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => {
            try { cache.put(event.request, clone); } catch { /* ignore */ }
          });
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

// ─── Push Notification ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  let data = { title: 'Dompet Bersama', body: 'Ada pembaruan baru', icon: '/favicon.svg' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    // Payload non-JSON menggunakan notifikasi default.
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || '/favicon.svg',
      badge: '/favicon.svg',
      vibrate: [200, 100, 200],
      data: { url: data.url || '/' },
      actions: [
        { action: 'open', title: 'Buka App' },
        { action: 'close', title: 'Tutup' },
      ],
    })
  );
});

// ─── Notification Click ───────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'close') return;

  const url = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      // Jika app sudah terbuka, fokus ke tab yang ada
      const existing = clients.find((c) => c.url.includes(self.location.origin));
      if (existing) {
        existing.focus();
        existing.navigate(url);
      } else {
        self.clients.openWindow(url);
      }
    })
  );
});

// ─── Message: Manual sync trigger dari app ────────────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
