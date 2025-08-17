import { atom, atomWithStorage, atomWithReducer } from 'jotai';
import { atomWithImmer } from 'jotai-immer';
import { ulid } from '@equipment-platform/events';
import {
  UserAtom,
  SearchAtom,
  SessionAtom,
  EquipmentFilters,
  Notification
} from '../types.js';

// Basic atoms for component-level state
export const userAtom = atom<UserAtom>({
  user: null,
  isLoading: false
});

export const searchAtom = atomWithImmer<SearchAtom>({
  query: '',
  filters: {},
  results: [],
  isLoading: false
});

export const sessionAtom = atom<SessionAtom>({
  sessionId: ulid(),
  startTime: new Date().toISOString(),
  lastActivity: new Date().toISOString(),
  pageViews: 0,
  interactions: 0
});

// Persistent atoms using localStorage
export const themeAtom = atomWithStorage<'light' | 'dark' | 'auto'>(
  'equipment-platform-theme',
  'auto'
);

export const sidebarOpenAtom = atomWithStorage(
  'equipment-platform-sidebar',
  true
);

export const recentSearchesAtom = atomWithStorage<string[]>(
  'equipment-platform-recent-searches',
  []
);

// Derived atoms
export const isAuthenticatedAtom = atom(
  (get) => get(userAtom).user !== null
);

export const userPermissionsAtom = atom(
  (get) => get(userAtom).user?.permissions || []
);

export const searchResultsCountAtom = atom(
  (get) => get(searchAtom).results.length
);

export const hasActiveFiltersAtom = atom(
  (get) => {
    const filters = get(searchAtom).filters;
    return Object.keys(filters).length > 0;
  }
);

// Atom with reducer for complex state updates
type NotificationAction = 
  | { type: 'add'; notification: Omit<Notification, 'id' | 'timestamp'> }
  | { type: 'remove'; id: string }
  | { type: 'clear' };

const notificationReducer = (
  notifications: Notification[],
  action: NotificationAction
): Notification[] => {
  switch (action.type) {
    case 'add':
      return [
        ...notifications,
        {
          ...action.notification,
          id: ulid(),
          timestamp: new Date().toISOString()
        }
      ];
    case 'remove':
      return notifications.filter(n => n.id !== action.id);
    case 'clear':
      return [];
    default:
      return notifications;
  }
};

export const notificationsAtom = atomWithReducer([], notificationReducer);

// Async atoms for API calls
export const equipmentSearchAtom = atom(
  (get) => get(searchAtom),
  async (get, set, { query, filters }: { query: string; filters: EquipmentFilters }) => {
    set(searchAtom, (draft) => {
      draft.query = query;
      draft.filters = filters;
      draft.isLoading = true;
    });

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Mock search results
      const mockResults = [
        {
          equipmentId: ulid(),
          tenantId: 'tenant-001',
          make: 'Caterpillar',
          model: '320D',
          year: 2020,
          category: 'excavator' as const,
          condition: 'excellent' as const,
          location: {
            country: 'Canada',
            region: 'Alberta',
            city: 'Calgary'
          },
          specifications: {},
          media: { photos: [], videos: [], documents: [] },
          ownership: {
            ownerId: 'user-001',
            ownerType: 'individual' as const,
            titleStatus: 'clear' as const
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy: 'user-001',
          version: 1
        }
      ];

      set(searchAtom, (draft) => {
        draft.results = mockResults;
        draft.isLoading = false;
      });
    } catch (error) {
      set(searchAtom, (draft) => {
        draft.isLoading = false;
      });
      throw error;
    }
  }
);

// Family atoms for managing collections
export const equipmentAtomFamily = atomWithImmer<Map<string, any>>(new Map());

// Atom for tracking user interactions
export const userInteractionAtom = atom(
  (get) => get(sessionAtom),
  (get, set, interaction: { type: string; data?: any }) => {
    set(sessionAtom, {
      ...get(sessionAtom),
      lastActivity: new Date().toISOString(),
      interactions: get(sessionAtom).interactions + 1
    });

    // Track specific interaction types
    if (interaction.type === 'page_view') {
      set(sessionAtom, {
        ...get(sessionAtom),
        pageViews: get(sessionAtom).pageViews + 1
      });
    }
  }
);

// Atom for managing form state
export const formStateAtom = atomWithImmer<{
  isDirty: boolean;
  isSubmitting: boolean;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
}>({
  isDirty: false,
  isSubmitting: false,
  errors: {},
  touched: {}
});

// Atom for real-time features
export const onlineStatusAtom = atom<boolean>(true);

export const connectionQualityAtom = atom<'excellent' | 'good' | 'poor' | 'offline'>(
  (get) => {
    const isOnline = get(onlineStatusAtom);
    if (!isOnline) return 'offline';
    
    // In a real app, this would check actual connection quality
    return 'excellent';
  }
);

// Atom for managing local cache
export const cacheAtom = atomWithStorage<Record<string, any>>(
  'equipment-platform-cache',
  {}
);

// Write-only atom for cache invalidation
export const invalidateCacheAtom = atom(
  null,
  (get, set, cacheKey: string) => {
    set(cacheAtom, (cache) => {
      const newCache = { ...cache };
      delete newCache[cacheKey];
      return newCache;
    });
  }
);

// Atom for managing optimistic updates
export const optimisticUpdatesAtom = atomWithImmer<{
  pending: Map<string, any>;
  failed: Map<string, any>;
}>({
  pending: new Map(),
  failed: new Map()
});

// Atom for managing offline queue
export const offlineQueueAtom = atomWithStorage<Array<{
  id: string;
  action: string;
  data: any;
  timestamp: string;
}>>(
  'equipment-platform-offline-queue',
  []
);

// Compound atoms for complex state management
export const searchStateAtom = atom(
  (get) => ({
    search: get(searchAtom),
    recentSearches: get(recentSearchesAtom),
    hasActiveFilters: get(hasActiveFiltersAtom),
    resultCount: get(searchResultsCountAtom)
  }),
  (get, set, action: any) => {
    // Handle complex search state updates
    switch (action.type) {
      case 'SEARCH':
        set(equipmentSearchAtom, action.payload);
        break;
      case 'ADD_TO_RECENT':
        const recent = get(recentSearchesAtom);
        const newRecent = [action.payload, ...recent.filter(s => s !== action.payload)].slice(0, 10);
        set(recentSearchesAtom, newRecent);
        break;
      case 'CLEAR_FILTERS':
        set(searchAtom, (draft) => {
          draft.filters = {};
        });
        break;
    }
  }
);

// Debug atom for development
export const debugInfoAtom = atom(
  (get) => ({
    user: get(userAtom),
    session: get(sessionAtom),
    search: get(searchAtom),
    notifications: get(notificationsAtom),
    theme: get(themeAtom),
    isOnline: get(onlineStatusAtom),
    cache: get(cacheAtom),
    optimistic: get(optimisticUpdatesAtom),
    offlineQueue: get(offlineQueueAtom)
  })
);

// Export all atoms for easy import
export const atoms = {
  // Basic state
  user: userAtom,
  search: searchAtom,
  session: sessionAtom,
  
  // Persistent state
  theme: themeAtom,
  sidebarOpen: sidebarOpenAtom,
  recentSearches: recentSearchesAtom,
  
  // Derived state
  isAuthenticated: isAuthenticatedAtom,
  userPermissions: userPermissionsAtom,
  searchResultsCount: searchResultsCountAtom,
  hasActiveFilters: hasActiveFiltersAtom,
  
  // Complex state
  notifications: notificationsAtom,
  equipmentSearch: equipmentSearchAtom,
  userInteraction: userInteractionAtom,
  formState: formStateAtom,
  
  // System state
  onlineStatus: onlineStatusAtom,
  connectionQuality: connectionQualityAtom,
  cache: cacheAtom,
  invalidateCache: invalidateCacheAtom,
  optimisticUpdates: optimisticUpdatesAtom,
  offlineQueue: offlineQueueAtom,
  
  // Compound state
  searchState: searchStateAtom,
  
  // Debug
  debugInfo: debugInfoAtom
};