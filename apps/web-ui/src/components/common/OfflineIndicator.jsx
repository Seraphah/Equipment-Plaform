import React from 'react';
import { useOffline } from '../../hooks/useOffline';

export function OfflineIndicator() {
  const { isOnline, queueStatus, syncInProgress } = useOffline();

  if (isOnline && queueStatus.totalPending === 0) {
    return null; // Don't show anything when online and no pending items
  }

  return (
    <div className={`offline-indicator ${isOnline ? 'online' : 'offline'}`}>
      <div className="offline-indicator-content">
        <div className="status-icon">
          {isOnline ? (
            syncInProgress ? (
              <div className="sync-spinner">⟳</div>
            ) : (
              <span className="wifi-icon">📶</span>
            )
          ) : (
            <span className="offline-icon">📵</span>
          )}
        </div>
        
        <div className="status-text">
          {isOnline ? (
            syncInProgress ? (
              <span>Syncing...</span>
            ) : queueStatus.totalPending > 0 ? (
              <span>{queueStatus.totalPending} items pending sync</span>
            ) : (
              <span>Online</span>
            )
          ) : (
            <span>Working offline</span>
          )}
        </div>
        
        {queueStatus.totalPending > 0 && (
          <div className="queue-details">
            {queueStatus.pendingUploads > 0 && (
              <span className="queue-item">
                {queueStatus.pendingUploads} upload{queueStatus.pendingUploads !== 1 ? 's' : ''}
              </span>
            )}
            {queueStatus.pendingData > 0 && (
              <span className="queue-item">
                {queueStatus.pendingData} form{queueStatus.pendingData !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const { isOnline, queueStatus, requestSync, syncInProgress } = useOffline();

  if (isOnline && queueStatus.totalPending === 0) {
    return null;
  }

  const handleSyncClick = async () => {
    if (isOnline && !syncInProgress) {
      try {
        await requestSync();
      } catch (error) {
        console.error('Sync failed:', error);
      }
    }
  };

  return (
    <div className={`offline-banner ${isOnline ? 'online-banner' : 'offline-banner'}`}>
      <div className="banner-content">
        <div className="banner-message">
          {isOnline ? (
            queueStatus.totalPending > 0 ? (
              <>
                <strong>Data ready to sync</strong>
                <span>You have {queueStatus.totalPending} items waiting to be synchronized</span>
              </>
            ) : (
              <>
                <strong>All data synchronized</strong>
                <span>Your data is up to date</span>
              </>
            )
          ) : (
            <>
              <strong>Working offline</strong>
              <span>Your changes will be saved and synced when you're back online</span>
            </>
          )}
        </div>
        
        {isOnline && queueStatus.totalPending > 0 && (
          <button 
            className="sync-button"
            onClick={handleSyncClick}
            disabled={syncInProgress}
          >
            {syncInProgress ? (
              <>
                <div className="sync-spinner">⟳</div>
                Syncing...
              </>
            ) : (
              <>
                <span>🔄</span>
                Sync Now
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}