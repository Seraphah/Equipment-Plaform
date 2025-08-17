import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useCallback } from 'react';
import { atoms } from '../stores/jotai-atoms.js';

/**
 * Collection of Jotai hooks for atomic state management
 */

// User state hooks
export const useUser = () => {
  const [user, setUser] = useAtom(atoms.user);
  const isAuthenticated = useAtomValue(atoms.isAuthenticated);
  const permissions = useAtomValue(atoms.userPermissions);

  const updateUser = useCallback((updates: any) => {
    setUser(current => ({
      ...current,
      user: current.user ? { ...current.user, ...updates } : null
    }));
  }, [setUser]);

  const setLoading = useCallback((loading: boolean) => {
    setUser(current => ({ ...current, isLoading: loading }));
  }, [setUser]);

  return {
    user: user.user,
    isLoading: user.isLoading,
    isAuthenticated,
    permissions,
    updateUser,
    setLoading
  };
};

// Search state hooks
export const useSearch = () => {
  const [search, setSearch] = useAtom(atoms.search);
  const [recentSearches, setRecentSearches] = useAtom(atoms.recentSearches);
  const [searchState, setSearchState] = useAtom(atoms.searchState);
  const hasActiveFilters = useAtomValue(atoms.hasActiveFilters);
  const resultCount = useAtomValue(atoms.searchResultsCount);

  const updateQuery = useCallback((query: string) => {
    setSearch(draft => {
      draft.query = query;
    });
  }, [setSearch]);

  const updateFilters = useCallback((filters: any) => {
    setSearch(draft => {
      draft.filters = { ...draft.filters, ...filters };
    });
  }, [setSearch]);

  const clearFilters = useCallback(() => {
    setSearchState({ type: 'CLEAR_FILTERS' });
  }, [setSearchState]);

  const performSearch = useCallback(async (query: string, filters: any = {}) => {
    // Add to recent searches
    setSearchState({ type: 'ADD_TO_RECENT', payload: query });
    
    // Perform search
    setSearchState({ type: 'SEARCH', payload: { query, filters } });
  }, [setSearchState]);

  return {
    query: search.query,
    filters: search.filters,
    results: search.results,
    isLoading: search.isLoading,
    recentSearches,
    hasActiveFilters,
    resultCount,
    updateQuery,
    updateFilters,
    clearFilters,
    performSearch
  };
};

// Session tracking hooks
export const useSession = () => {
  const [session, updateSession] = useAtom(atoms.session);
  const trackInteraction = useSetAtom(atoms.userInteraction);

  const trackPageView = useCallback(() => {
    trackInteraction({ type: 'page_view' });
  }, [trackInteraction]);

  const trackClick = useCallback((element: string, data?: any) => {
    trackInteraction({ type: 'click', data: { element, ...data } });
  }, [trackInteraction]);

  const trackEvent = useCallback((eventType: string, data?: any) => {
    trackInteraction({ type: eventType, data });
  }, [trackInteraction]);

  return {
    session,
    trackPageView,
    trackClick,
    trackEvent
  };
};

// Theme and UI hooks
export const useTheme = () => {
  const [theme, setTheme] = useAtom(atoms.theme);
  const [sidebarOpen, setSidebarOpen] = useAtom(atoms.sidebarOpen);

  const toggleTheme = useCallback(() => {
    setTheme(current => current === 'dark' ? 'light' : 'dark');
  }, [setTheme]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen(current => !current);
  }, [setSidebarOpen]);

  return {
    theme,
    sidebarOpen,
    setTheme,
    setSidebarOpen,
    toggleTheme,
    toggleSidebar
  };
};

// Notifications hooks
export const useNotifications = () => {
  const [notifications, dispatch] = useAtom(atoms.notifications);

  const addNotification = useCallback((notification: any) => {
    dispatch({ type: 'add', notification });
  }, [dispatch]);

  const removeNotification = useCallback((id: string) => {
    dispatch({ type: 'remove', id });
  }, [dispatch]);

  const clearNotifications = useCallback(() => {
    dispatch({ type: 'clear' });
  }, [dispatch]);

  // Notification helpers
  const notify = useCallback({
    success: (title: string, message: string) => {
      addNotification({ type: 'success', title, message });
    },
    error: (title: string, message: string) => {
      addNotification({ type: 'error', title, message, autoClose: false });
    },
    warning: (title: string, message: string) => {
      addNotification({ type: 'warning', title, message });
    },
    info: (title: string, message: string) => {
      addNotification({ type: 'info', title, message });
    }
  }, [addNotification]);

  return {
    notifications,
    addNotification,
    removeNotification,
    clearNotifications,
    notify
  };
};

// Form state hooks
export const useFormState = () => {
  const [formState, setFormState] = useAtom(atoms.formState);

  const setFieldTouched = useCallback((field: string, touched = true) => {
    setFormState(draft => {
      draft.touched[field] = touched;
      draft.isDirty = Object.values(draft.touched).some(Boolean);
    });
  }, [setFormState]);

  const setFieldError = useCallback((field: string, error: string | null) => {
    setFormState(draft => {
      if (error) {
        draft.errors[field] = error;
      } else {
        delete draft.errors[field];
      }
    });
  }, [setFormState]);

  const setSubmitting = useCallback((submitting: boolean) => {
    setFormState(draft => {
      draft.isSubmitting = submitting;
    });
  }, [setFormState]);

  const resetForm = useCallback(() => {
    setFormState({
      isDirty: false,
      isSubmitting: false,
      errors: {},
      touched: {}
    });
  }, [setFormState]);

  const hasErrors = Object.keys(formState.errors).length > 0;
  const isValid = !hasErrors;

  return {
    formState,
    hasErrors,
    isValid,
    setFieldTouched,
    setFieldError,
    setSubmitting,
    resetForm
  };
};

// Online status hooks
export const useOnlineStatus = () => {
  const [isOnline, setOnlineStatus] = useAtom(atoms.onlineStatus);
  const connectionQuality = useAtomValue(atoms.connectionQuality);

  return {
    isOnline,
    connectionQuality,
    setOnlineStatus
  };
};

// Cache management hooks
export const useCache = () => {
  const [cache, setCache] = useAtom(atoms.cache);
  const invalidateCache = useSetAtom(atoms.invalidateCache);

  const getCachedData = useCallback((key: string) => {
    return cache[key];
  }, [cache]);

  const setCachedData = useCallback((key: string, data: any) => {
    setCache(current => ({ ...current, [key]: data }));
  }, [setCache]);

  const clearCache = useCallback(() => {
    setCache({});
  }, [setCache]);

  return {
    cache,
    getCachedData,
    setCachedData,
    invalidateCache,
    clearCache
  };
};

// Offline queue hooks
export const useOfflineQueue = () => {
  const [offlineQueue, setOfflineQueue] = useAtom(atoms.offlineQueue);

  const addToQueue = useCallback((action: string, data: any) => {
    const queueItem = {
      id: `queue_${Date.now()}`,
      action,
      data,
      timestamp: new Date().toISOString()
    };

    setOfflineQueue(current => [...current, queueItem]);
  }, [setOfflineQueue]);

  const removeFromQueue = useCallback((id: string) => {
    setOfflineQueue(current => current.filter(item => item.id !== id));
  }, [setOfflineQueue]);

  const clearQueue = useCallback(() => {
    setOfflineQueue([]);
  }, [setOfflineQueue]);

  const processQueue = useCallback(async () => {
    // Process queued actions when back online
    for (const item of offlineQueue) {
      try {
        // In a real app, this would dispatch the queued action
        console.log('Processing queued action:', item);
        removeFromQueue(item.id);
      } catch (error) {
        console.error('Failed to process queued action:', error);
      }
    }
  }, [offlineQueue, removeFromQueue]);

  return {
    offlineQueue,
    queueLength: offlineQueue.length,
    addToQueue,
    removeFromQueue,
    clearQueue,
    processQueue
  };
};

// Debug hooks (development only)
export const useDebugInfo = () => {
  const debugInfo = useAtomValue(atoms.debugInfo);
  
  return {
    debugInfo,
    logState: () => console.log('State:', debugInfo)
  };
};

// Compound hooks that combine multiple atoms
export const useAppState = () => {
  const user = useUser();
  const search = useSearch();
  const session = useSession();
  const theme = useTheme();
  const notifications = useNotifications();
  const onlineStatus = useOnlineStatus();
  const cache = useCache();
  const offlineQueue = useOfflineQueue();

  return {
    user,
    search,
    session,
    theme,
    notifications,
    onlineStatus,
    cache,
    offlineQueue
  };
};