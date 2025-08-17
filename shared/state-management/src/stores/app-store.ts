import { create } from 'zustand';
import { devtools, persist, subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { ulid } from '@equipment-platform/events';
import {
  AppStore,
  AuthState,
  EquipmentState,
  UIState,
  EquipmentFilters,
  Notification,
  StoreConfig
} from '../types.js';

// Default states
const defaultAuthState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  error: null
};

const defaultEquipmentState: EquipmentState = {
  equipment: [],
  selectedEquipment: null,
  searchQuery: '',
  filters: {},
  isLoading: false,
  error: null,
  totalCount: 0,
  currentPage: 1,
  pageSize: 20
};

const defaultUIState: UIState = {
  theme: 'auto',
  sidebarOpen: true,
  brandTokens: null,
  notifications: [],
  isOnline: navigator?.onLine ?? true,
  currentRoute: '/'
};

/**
 * Create app store with Zustand
 */
export const createAppStore = (config: StoreConfig = {}) => {
  const store = create<AppStore>()(
    // Apply middleware in correct order
    devtools(
      persist(
        subscribeWithSelector(
          immer((set, get) => ({
            // State
            ...defaultAuthState,
            ...defaultEquipmentState,
            ...defaultUIState,

            // Auth actions
            auth: {
              login: async (email: string, password: string) => {
                set(state => {
                  state.isLoading = true;
                  state.error = null;
                });

                try {
                  // In a real app, this would call the auth service
                  await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
                  
                  const mockUser = {
                    userId: ulid(),
                    email,
                    tenantId: 'tenant-001',
                    roles: ['user'],
                    permissions: [],
                    devices: [],
                    mfaEnabled: false,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    consents: []
                  };

                  set(state => {
                    state.user = mockUser;
                    state.token = 'mock-jwt-token';
                    state.isAuthenticated = true;
                    state.isLoading = false;
                  });
                } catch (error) {
                  set(state => {
                    state.error = String(error);
                    state.isLoading = false;
                  });
                }
              },

              logout: () => {
                set(state => {
                  state.user = null;
                  state.token = null;
                  state.isAuthenticated = false;
                  state.error = null;
                });
              },

              refreshToken: async () => {
                // Implement token refresh logic
                console.log('Refreshing token...');
              },

              setUser: (user) => {
                set(state => {
                  state.user = user;
                  state.isAuthenticated = !!user;
                });
              },

              setLoading: (loading) => {
                set(state => {
                  state.isLoading = loading;
                });
              },

              setError: (error) => {
                set(state => {
                  state.error = error;
                });
              },

              clearError: () => {
                set(state => {
                  state.error = null;
                });
              }
            },

            // Equipment actions
            equipment: {
              setEquipment: (equipment) => {
                set(state => {
                  state.equipment = equipment;
                });
              },

              addEquipment: (equipment) => {
                set(state => {
                  state.equipment.push(equipment);
                  state.totalCount += 1;
                });
              },

              updateEquipment: (id, updates) => {
                set(state => {
                  const index = state.equipment.findIndex(eq => eq.equipmentId === id);
                  if (index !== -1) {
                    state.equipment[index] = { ...state.equipment[index], ...updates };
                  }
                  
                  if (state.selectedEquipment?.equipmentId === id) {
                    state.selectedEquipment = { ...state.selectedEquipment, ...updates };
                  }
                });
              },

              removeEquipment: (id) => {
                set(state => {
                  state.equipment = state.equipment.filter(eq => eq.equipmentId !== id);
                  if (state.selectedEquipment?.equipmentId === id) {
                    state.selectedEquipment = null;
                  }
                  state.totalCount = Math.max(0, state.totalCount - 1);
                });
              },

              setSelectedEquipment: (equipment) => {
                set(state => {
                  state.selectedEquipment = equipment;
                });
              },

              setSearchQuery: (query) => {
                set(state => {
                  state.searchQuery = query;
                });
              },

              setFilters: (filters) => {
                set(state => {
                  state.filters = { ...state.filters, ...filters };
                });
              },

              clearFilters: () => {
                set(state => {
                  state.filters = {};
                  state.searchQuery = '';
                });
              },

              setLoading: (loading) => {
                set(state => {
                  state.isLoading = loading;
                });
              },

              setError: (error) => {
                set(state => {
                  state.error = error;
                });
              },

              setPagination: (page, pageSize, total) => {
                set(state => {
                  state.currentPage = page;
                  state.pageSize = pageSize;
                  state.totalCount = total;
                });
              }
            },

            // UI actions
            ui: {
              setTheme: (theme) => {
                set(state => {
                  state.theme = theme;
                });
              },

              toggleSidebar: () => {
                set(state => {
                  state.sidebarOpen = !state.sidebarOpen;
                });
              },

              setSidebarOpen: (open) => {
                set(state => {
                  state.sidebarOpen = open;
                });
              },

              setBrandTokens: (tokens) => {
                set(state => {
                  state.brandTokens = tokens;
                });
              },

              addNotification: (notification) => {
                const id = ulid();
                const timestamp = new Date().toISOString();
                
                set(state => {
                  state.notifications.push({
                    ...notification,
                    id,
                    timestamp
                  });
                });

                // Auto-remove notification if autoClose is enabled
                if (notification.autoClose !== false) {
                  const duration = notification.duration || 5000;
                  setTimeout(() => {
                    get().ui.removeNotification(id);
                  }, duration);
                }
              },

              removeNotification: (id) => {
                set(state => {
                  state.notifications = state.notifications.filter(n => n.id !== id);
                });
              },

              clearNotifications: () => {
                set(state => {
                  state.notifications = [];
                });
              },

              setOnlineStatus: (online) => {
                set(state => {
                  state.isOnline = online;
                });
              },

              setCurrentRoute: (route) => {
                set(state => {
                  state.currentRoute = route;
                });
              }
            }
          }))
        ),
        {
          name: config.persist?.key || 'equipment-platform-store',
          storage: config.persist?.storage === 'sessionStorage' 
            ? sessionStorage 
            : localStorage,
          partialize: config.persist?.partialize || ((state) => ({
            user: state.user,
            token: state.token,
            isAuthenticated: state.isAuthenticated,
            theme: state.theme,
            sidebarOpen: state.sidebarOpen,
            brandTokens: state.brandTokens
          }))
        }
      ),
      {
        enabled: config.devtools?.enabled ?? true,
        name: config.devtools?.name || 'Equipment Platform Store'
      }
    )
  );

  return store;
};

// Default store instance
export const useAppStore = createAppStore({
  persist: {
    enabled: true,
    key: 'equipment-platform-store'
  },
  devtools: {
    enabled: process.env.NODE_ENV === 'development',
    name: 'Equipment Platform'
  }
});

// Selectors for better performance
export const selectUser = (state: AppStore) => state.user;
export const selectIsAuthenticated = (state: AppStore) => state.isAuthenticated;
export const selectAuthLoading = (state: AppStore) => state.isLoading;
export const selectAuthError = (state: AppStore) => state.error;

export const selectEquipment = (state: AppStore) => state.equipment;
export const selectSelectedEquipment = (state: AppStore) => state.selectedEquipment;
export const selectEquipmentFilters = (state: AppStore) => state.filters;
export const selectEquipmentLoading = (state: AppStore) => state.isLoading;
export const selectEquipmentError = (state: AppStore) => state.error;

export const selectPagination = (state: AppStore) => ({
  currentPage: state.currentPage,
  pageSize: state.pageSize,
  totalCount: state.totalCount,
  totalPages: Math.ceil(state.totalCount / state.pageSize)
});

export const selectTheme = (state: AppStore) => state.theme;
export const selectSidebarOpen = (state: AppStore) => state.sidebarOpen;
export const selectBrandTokens = (state: AppStore) => state.brandTokens;
export const selectNotifications = (state: AppStore) => state.notifications;
export const selectIsOnline = (state: AppStore) => state.isOnline;