// DMKLab Education K-12 - Offline Service Worker (v2)
// v2: trang HTML luôn lấy từ mạng trước. v1 trả /books từ cache nên sau mỗi lần deploy trang trỏ tới JS đã bị xoá và văng lỗi.
// Đổi tên cache để lần kích hoạt sau xoá sạch HTML cũ đang nằm trong máy người dùng.
const CACHE_NAME = 'dmklab-offline-v2';
const STATIC_ASSETS = [
  '/',
  '/books',
  '/favicon.ico',
  '/manifest.json',
  '/dmklab-logo.png',
  '/img-web/duc_mai_khoi_lab-removebg-removebg-preview.png'
];

// 1. Install & pre-cache critical assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Precache asset fetch warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// 2. Activate & cleanup old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// 3. Fetch strategy: Network First for API, Stale-While-Revalidate for Static / SGK Books
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Chỉ xử lý GET cùng nguồn: POST không cache được, còn API/Cloudinary/video để trình duyệt tự lo.
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Stale-While-Revalidate chỉ cho tệp tĩnh. /_next/static có mã hash trong tên nên không bao giờ cũ;
  // trang HTML (kể cả /books) đi nhánh mạng-trước bên dưới.
  if (event.request.mode !== 'navigate' && (url.pathname.startsWith('/_next/static') || url.pathname.match(/\.(png|svg|jpg|jpeg|webp|woff2?|css)$/))) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        }).catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  // Mạng trước; trang tải được thì lưu lại để lúc mất mạng còn mở được bản gần nhất.
  event.respondWith(
    fetch(event.request).then((networkResponse) => {
      if (event.request.mode === 'navigate' && networkResponse.status === 200) {
        const copy = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return networkResponse;
    }).catch(() => {
      return caches.match(event.request).then((response) => {
        if (response) return response;
        if (event.request.mode === 'navigate') {
          return caches.match('/books');
        }
        return new Response('Ngoại tuyến: DMKLab Education', { status: 503, statusText: 'Offline' });
      });
    })
  );
});

