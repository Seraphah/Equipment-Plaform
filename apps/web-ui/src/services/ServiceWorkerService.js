// Service Worker Registration and Management
export class ServiceWorkerService {
  static instance = null;
  
  constructor() {
    this.registration = null;
    this.isSupported = 'serviceWorker' in navigator;
    this.isOnline = navigator.onLine;
    this.listeners = new Map();
    
    // Bind methods
    this.handleMessage = this.handleMessage.bind(this);
    this.handleOnlineStatus = this.handleOnlineStatus.bind(this);
    
    // Setup event listeners
    if (this.isSupported) {
      navigator.serviceWorker.addEventListener('message', this.handleMessage);
    }
    
    window.addEventListener('online', this.handleOnlineStatus);
    window.addEventListener('offline', this.handleOnlineStatus);
  }
  
  static getInstance() {
    if (!ServiceWorkerService.instance) {
      ServiceWorkerService.instance = new ServiceWorkerService();
    }
    return ServiceWorkerService.instance;
  }
  
  async register() {
    if (!this.isSupported) {
      console.warn('Service Workers are not supported in this browser');
      return false;
    }
    
    try {
      this.registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });
      
      console.log('Service Worker registered successfully:', this.registration);
      
      // Handle updates
      this.registration.addEventListener('updatefound', () => {
        const newWorker = this.registration.installing;
        
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            // New version available
            this.emit('update-available', { registration: this.registration });
          }
        });
      });
      
      // Check for existing updates
      await this.registration.update();
      
      return true;
    } catch (error) {
      console.error('Service Worker registration failed:', error);
      return false;
    }
  }
  
  async unregister() {
    if (this.registration) {
      const result = await this.registration.unregister();
      this.registration = null;
      return result;
    }
    return false;
  }
  
  async updateServiceWorker() {
    if (this.registration && this.registration.waiting) {
      // Tell the waiting SW to skip waiting and become active
      this.registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      
      // Reload the page to use the new service worker
      window.location.reload();
    }
  }
  
  // Background sync registration
  async requestBackgroundSync(tag) {
    if (this.registration && 'sync' in this.registration) {
      try {
        await this.registration.sync.register(tag);
        console.log('Background sync registered:', tag);
        return true;
      } catch (error) {
        console.error('Background sync registration failed:', error);
        return false;
      }
    }
    return false;
  }
  
  // Offline upload queue
  async queueOfflineUpload(uploadData) {
    try {
      const db = await this.openDB();
      const transaction = db.transaction(['uploads'], 'readwrite');
      const store = transaction.objectStore('uploads');
      
      const upload = {
        id: `upload_${Date.now()}_${Math.random()}`,
        ...uploadData,
        queuedAt: new Date().toISOString()
      };
      
      await store.add(upload);
      
      // Register for background sync
      await this.requestBackgroundSync('equipment-upload');
      
      console.log('Upload queued for offline sync:', upload.id);
      return upload.id;
    } catch (error) {
      console.error('Failed to queue offline upload:', error);
      throw error;
    }
  }
  
  // Offline data queue
  async queueOfflineData(dataPayload) {
    try {
      const db = await this.openDB();
      const transaction = db.transaction(['data'], 'readwrite');
      const store = transaction.objectStore('data');
      
      const data = {
        id: `data_${Date.now()}_${Math.random()}`,
        payload: dataPayload,
        queuedAt: new Date().toISOString()
      };
      
      await store.add(data);
      
      // Register for background sync
      await this.requestBackgroundSync('equipment-data');
      
      console.log('Data queued for offline sync:', data.id);
      return data.id;
    } catch (error) {
      console.error('Failed to queue offline data:', error);
      throw error;
    }
  }
  
  // Get offline queue status
  async getOfflineQueueStatus() {
    try {
      const db = await this.openDB();
      
      const uploadsTransaction = db.transaction(['uploads'], 'readonly');
      const uploadsStore = uploadsTransaction.objectStore('uploads');
      const uploads = await uploadsStore.getAll();
      
      const dataTransaction = db.transaction(['data'], 'readonly');
      const dataStore = dataTransaction.objectStore('data');
      const data = await dataStore.getAll();
      
      return {
        pendingUploads: uploads.length,
        pendingData: data.length,
        totalPending: uploads.length + data.length
      };
    } catch (error) {
      console.error('Failed to get offline queue status:', error);
      return { pendingUploads: 0, pendingData: 0, totalPending: 0 };
    }
  }
  
  // Clear offline queue
  async clearOfflineQueue() {
    try {
      const db = await this.openDB();
      
      const transaction = db.transaction(['uploads', 'data'], 'readwrite');
      const uploadsStore = transaction.objectStore('uploads');
      const dataStore = transaction.objectStore('data');
      
      await uploadsStore.clear();
      await dataStore.clear();
      
      console.log('Offline queue cleared');
    } catch (error) {
      console.error('Failed to clear offline queue:', error);
    }
  }
  
  // Cache management
  async getCacheStatus() {
    if (!this.isSupported) return null;
    
    try {
      const cacheNames = await caches.keys();
      const cacheStatus = {};
      
      for (const cacheName of cacheNames) {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();
        cacheStatus[cacheName] = {
          entries: keys.length,
          size: await this.calculateCacheSize(cache, keys)
        };
      }
      
      return cacheStatus;
    } catch (error) {
      console.error('Failed to get cache status:', error);
      return null;
    }
  }
  
  async clearCache(cacheName = null) {
    if (!this.isSupported) return false;
    
    try {
      if (cacheName) {
        await caches.delete(cacheName);
      } else {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }
      
      console.log('Cache cleared:', cacheName || 'all caches');
      return true;
    } catch (error) {
      console.error('Failed to clear cache:', error);
      return false;
    }
  }
  
  // Event handling
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
  }
  
  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }
  
  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Event listener error:', error);
        }
      });
    }
  }
  
  // Private methods
  handleMessage(event) {
    const { data } = event;
    
    switch (data.type) {
      case 'UPLOAD_SYNCED':
        this.emit('upload-synced', data);
        break;
      case 'DATA_SYNCED':
        this.emit('data-synced', data);
        break;
      case 'CACHE_UPDATE':
        this.emit('cache-updated', data);
        break;
      default:
        console.log('Unknown message from service worker:', data);
    }
  }
  
  handleOnlineStatus() {
    const wasOnline = this.isOnline;
    this.isOnline = navigator.onLine;
    
    if (this.isOnline !== wasOnline) {
      this.emit('online-status-changed', { isOnline: this.isOnline });
      
      if (this.isOnline) {
        // Trigger sync when coming back online
        this.requestBackgroundSync('equipment-upload');
        this.requestBackgroundSync('equipment-data');
      }
    }
  }
  
  async openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('EquipmentPlatformDB', 1);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      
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
  
  async calculateCacheSize(cache, keys) {
    let totalSize = 0;
    
    for (const request of keys) {
      try {
        const response = await cache.match(request);
        if (response) {
          const blob = await response.blob();
          totalSize += blob.size;
        }
      } catch (error) {
        // Skip errors for individual entries
        continue;
      }
    }
    
    return totalSize;
  }
  
  // Utility methods
  isServiceWorkerSupported() {
    return this.isSupported;
  }
  
  isRegistered() {
    return !!this.registration;
  }
  
  getRegistration() {
    return this.registration;
  }
  
  getOnlineStatus() {
    return this.isOnline;
  }
}

// Export singleton instance
export const serviceWorkerService = ServiceWorkerService.getInstance();