// Equipment Platform Service Worker
// Provides offline capabilities for the web application

const CACHE_NAME = 'equipment-platform-v1';
const API_CACHE_NAME = 'equipment-api-v1';
const IMAGE_CACHE_NAME = 'equipment-images-v1';

// Static assets to cache
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/static/js/bundle.js',
  '/static/css/main.css',
  '/manifest.json',
  '/favicon.ico'
];

// API endpoints to cache
const API_CACHE_PATTERNS = [
  /\/api\/equipment/,
  /\/api\/categories/,
  /\/api\/manufacturers/,
  /\/api\/purposes/
];

// Image patterns to cache
const IMAGE_CACHE_PATTERNS = [
  /\/images\//,
  /\/samples\//,
  /\.jpg$/,
  /\.jpeg$/,
  /\.png$/,
  /\.webp$/
];

// Maximum cache sizes
const MAX_API_CACHE_SIZE = 50;
const MAX_IMAGE_CACHE_SIZE = 100;

self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        // Force the waiting service worker to become the active service worker
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          // Delete old caches
          if (cacheName !== CACHE_NAME && 
              cacheName !== API_CACHE_NAME && 
              cacheName !== IMAGE_CACHE_NAME) {
            console.log('Service Worker: Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // Take control of all pages
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Handle different types of requests
  if (isStaticAsset(request)) {
    event.respondWith(handleStaticAsset(request));
  } else if (isAPIRequest(request)) {
    event.respondWith(handleAPIRequest(request));
  } else if (isImageRequest(request)) {
    event.respondWith(handleImageRequest(request));
  } else if (isNavigationRequest(request)) {
    event.respondWith(handleNavigationRequest(request));
  }
});

// Handle background sync for offline uploads
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync triggered:', event.tag);
  
  if (event.tag === 'equipment-upload') {
    event.waitUntil(syncOfflineUploads());
  } else if (event.tag === 'equipment-data') {
    event.waitUntil(syncOfflineData());
  }
});

// Handle push notifications (for future use)
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    console.log('Service Worker: Push notification received:', data);
    
    const options = {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-72.png',
      tag: data.tag || 'equipment-notification',
      data: data.data,
      actions: data.actions
    };
    
    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

// Helper functions

function isStaticAsset(request) {
  const url = new URL(request.url);
  return url.origin === self.location.origin && 
         (url.pathname.startsWith('/static/') || 
          STATIC_ASSETS.includes(url.pathname));
}

function isAPIRequest(request) {
  const url = new URL(request.url);
  return API_CACHE_PATTERNS.some(pattern => pattern.test(url.pathname));
}

function isImageRequest(request) {
  const url = new URL(request.url);
  return IMAGE_CACHE_PATTERNS.some(pattern => pattern.test(url.pathname));
}

function isNavigationRequest(request) {
  return request.mode === 'navigate' || 
         (request.method === 'GET' && request.headers.get('accept').includes('text/html'));
}

async function handleStaticAsset(request) {
  try {
    // Cache first strategy for static assets
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Static asset fetch failed:', error);
    return caches.match(request);
  }
}

async function handleAPIRequest(request) {
  try {
    // Network first strategy for API requests
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      const cache = await caches.open(API_CACHE_NAME);
      cache.put(request, networkResponse.clone());
      
      // Limit cache size
      limitCacheSize(API_CACHE_NAME, MAX_API_CACHE_SIZE);
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: API request failed, serving from cache:', error);
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
      // Add offline indicator header
      const response = cachedResponse.clone();
      response.headers.set('X-Served-From-Cache', 'true');
      return response;
    }
    
    // Return offline response
    return new Response(
      JSON.stringify({
        error: 'Offline',
        message: 'This data is not available offline',
        offline: true
      }),
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {
          'Content-Type': 'application/json',
          'X-Offline-Response': 'true'
        }
      }
    );
  }
}

async function handleImageRequest(request) {
  try {
    // Cache first strategy for images
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(IMAGE_CACHE_NAME);
      cache.put(request, networkResponse.clone());
      
      // Limit cache size
      limitCacheSize(IMAGE_CACHE_NAME, MAX_IMAGE_CACHE_SIZE);
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Image fetch failed:', error);
    
    // Try to serve from cache
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Return placeholder image
    return caches.match('/images/equipment-placeholder.jpg');
  }
}

async function handleNavigationRequest(request) {
  try {
    // Network first for navigation
    const networkResponse = await fetch(request);
    return networkResponse;
  } catch (error) {
    console.log('Service Worker: Navigation request failed, serving app shell:', error);
    
    // Serve app shell for offline navigation
    return caches.match('/index.html');
  }
}

async function limitCacheSize(cacheName, maxSize) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  
  if (keys.length > maxSize) {
    const keysToDelete = keys.slice(0, keys.length - maxSize);
    await Promise.all(keysToDelete.map(key => cache.delete(key)));
  }
}

async function syncOfflineUploads() {
  try {
    console.log('Service Worker: Syncing offline uploads...');
    
    // Get offline uploads from IndexedDB
    const offlineUploads = await getOfflineUploads();
    
    for (const upload of offlineUploads) {
      try {
        const formData = new FormData();
        formData.append('file', upload.file);
        formData.append('sessionId', upload.sessionId);
        formData.append('purposeCode', upload.purposeCode);
        formData.append('metadata', JSON.stringify(upload.metadata));
        
        const response = await fetch('/api/media/upload', {
          method: 'POST',
          body: formData
        });
        
        if (response.ok) {
          // Remove from offline storage
          await removeOfflineUpload(upload.id);
          console.log('Service Worker: Successfully synced upload:', upload.id);
          
          // Notify main thread
          const clients = await self.clients.matchAll();
          clients.forEach(client => {
            client.postMessage({
              type: 'UPLOAD_SYNCED',
              uploadId: upload.id,
              success: true
            });
          });
        }
      } catch (uploadError) {
        console.log('Service Worker: Failed to sync upload:', uploadError);
      }
    }
  } catch (error) {
    console.log('Service Worker: Sync offline uploads failed:', error);
  }
}

async function syncOfflineData() {
  try {
    console.log('Service Worker: Syncing offline data...');
    
    // Sync equipment form data
    const offlineData = await getOfflineData();
    
    for (const data of offlineData) {
      try {
        const response = await fetch('/api/equipment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(data.payload)
        });
        
        if (response.ok) {
          await removeOfflineData(data.id);
          console.log('Service Worker: Successfully synced data:', data.id);
          
          // Notify main thread
          const clients = await self.clients.matchAll();
          clients.forEach(client => {
            client.postMessage({
              type: 'DATA_SYNCED',
              dataId: data.id,
              success: true
            });
          });
        }
      } catch (syncError) {
        console.log('Service Worker: Failed to sync data:', syncError);
      }
    }
  } catch (error) {
    console.log('Service Worker: Sync offline data failed:', error);
  }
}

// IndexedDB operations for offline storage
async function getOfflineUploads() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EquipmentPlatformDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['uploads'], 'readonly');
      const store = transaction.objectStore('uploads');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => resolve(getAllRequest.result || []);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('uploads')) {
        db.createObjectStore('uploads', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('data')) {
        db.createObjectStore('data', { keyPath: 'id' });
      }
    };
  });
}

async function getOfflineData() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EquipmentPlatformDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['data'], 'readonly');
      const store = transaction.objectStore('data');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => resolve(getAllRequest.result || []);
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };
  });
}

async function removeOfflineUpload(id) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EquipmentPlatformDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['uploads'], 'readwrite');
      const store = transaction.objectStore('uploads');
      const deleteRequest = store.delete(id);
      
      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
    };
  });
}

async function removeOfflineData(id) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EquipmentPlatformDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['data'], 'readwrite');
      const store = transaction.objectStore('data');
      const deleteRequest = store.delete(id);
      
      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
    };
  });
}