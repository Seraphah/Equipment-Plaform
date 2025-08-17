import { useState, useEffect, useCallback } from 'react';
import { serviceWorkerService } from '../services/ServiceWorkerService';

export function useOffline() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isServiceWorkerReady, setIsServiceWorkerReady] = useState(false);
  const [queueStatus, setQueueStatus] = useState({
    pendingUploads: 0,
    pendingData: 0,
    totalPending: 0
  });
  const [syncInProgress, setSyncInProgress] = useState(false);

  // Initialize service worker and set up listeners
  useEffect(() => {
    let mounted = true;

    const initializeServiceWorker = async () => {
      if (serviceWorkerService.isServiceWorkerSupported()) {
        const registered = await serviceWorkerService.register();
        if (mounted) {
          setIsServiceWorkerReady(registered);
        }
      }
    };

    const handleOnlineStatusChange = (data) => {
      if (mounted) {
        setIsOnline(data.isOnline);
        if (data.isOnline) {
          // Refresh queue status when coming back online
          updateQueueStatus();
        }
      }
    };

    const handleUploadSynced = (data) => {
      if (mounted) {
        setSyncInProgress(false);
        updateQueueStatus();
      }
    };

    const handleDataSynced = (data) => {
      if (mounted) {
        setSyncInProgress(false);
        updateQueueStatus();
      }
    };

    // Set up event listeners
    serviceWorkerService.on('online-status-changed', handleOnlineStatusChange);
    serviceWorkerService.on('upload-synced', handleUploadSynced);
    serviceWorkerService.on('data-synced', handleDataSynced);

    // Initialize
    initializeServiceWorker();
    updateQueueStatus();

    return () => {
      mounted = false;
      serviceWorkerService.off('online-status-changed', handleOnlineStatusChange);
      serviceWorkerService.off('upload-synced', handleUploadSynced);
      serviceWorkerService.off('data-synced', handleDataSynced);
    };
  }, []);

  const updateQueueStatus = useCallback(async () => {
    try {
      const status = await serviceWorkerService.getOfflineQueueStatus();
      setQueueStatus(status);
    } catch (error) {
      console.error('Failed to update queue status:', error);
    }
  }, []);

  const queueUpload = useCallback(async (uploadData) => {
    try {
      setSyncInProgress(true);
      const uploadId = await serviceWorkerService.queueOfflineUpload(uploadData);
      await updateQueueStatus();
      return uploadId;
    } catch (error) {
      setSyncInProgress(false);
      throw error;
    }
  }, [updateQueueStatus]);

  const queueData = useCallback(async (dataPayload) => {
    try {
      setSyncInProgress(true);
      const dataId = await serviceWorkerService.queueOfflineData(dataPayload);
      await updateQueueStatus();
      return dataId;
    } catch (error) {
      setSyncInProgress(false);
      throw error;
    }
  }, [updateQueueStatus]);

  const clearQueue = useCallback(async () => {
    try {
      await serviceWorkerService.clearOfflineQueue();
      await updateQueueStatus();
    } catch (error) {
      console.error('Failed to clear offline queue:', error);
    }
  }, [updateQueueStatus]);

  const requestSync = useCallback(async () => {
    if (!isOnline) {
      throw new Error('Cannot sync while offline');
    }

    try {
      setSyncInProgress(true);
      await serviceWorkerService.requestBackgroundSync('equipment-upload');
      await serviceWorkerService.requestBackgroundSync('equipment-data');
    } catch (error) {
      setSyncInProgress(false);
      throw error;
    }
  }, [isOnline]);

  return {
    isOnline,
    isServiceWorkerReady,
    queueStatus,
    syncInProgress,
    queueUpload,
    queueData,
    clearQueue,
    requestSync,
    updateQueueStatus
  };
}

export function useOfflineStorage() {
  const [storageInfo, setStorageInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  const updateStorageInfo = useCallback(async () => {
    setLoading(true);
    try {
      const cacheStatus = await serviceWorkerService.getCacheStatus();
      const queueStatus = await serviceWorkerService.getOfflineQueueStatus();

      setStorageInfo({
        caches: cacheStatus,
        queue: queueStatus,
        lastUpdated: new Date()
      });
    } catch (error) {
      console.error('Failed to get storage info:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearCache = useCallback(async (cacheName = null) => {
    try {
      await serviceWorkerService.clearCache(cacheName);
      await updateStorageInfo();
    } catch (error) {
      console.error('Failed to clear cache:', error);
      throw error;
    }
  }, [updateStorageInfo]);

  useEffect(() => {
    updateStorageInfo();
  }, [updateStorageInfo]);

  return {
    storageInfo,
    loading,
    updateStorageInfo,
    clearCache
  };
}