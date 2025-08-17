import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface AppState {
  // App status
  isInitialized: boolean;
  isOnline: boolean;
  
  // User session
  userId?: string;
  tenantId?: string;
  
  // App settings
  settings: {
    autoSync: boolean;
    photoQuality: 'high' | 'medium' | 'low';
    offlineMode: boolean;
    debugMode: boolean;
  };
  
  // Actions
  initializeApp: () => void;
  setOnlineStatus: (isOnline: boolean) => void;
  setUser: (userId: string, tenantId: string) => void;
  updateSettings: (settings: Partial<AppState['settings']>) => void;
  clearSession: () => void;
}

const useAppStore = create<AppState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        isInitialized: false,
        isOnline: true,
        settings: {
          autoSync: true,
          photoQuality: 'high',
          offlineMode: false,
          debugMode: false,
        },
        
        // Actions
        initializeApp: () => {
          set({ isInitialized: true });
        },
        
        setOnlineStatus: (isOnline: boolean) => {
          set({ isOnline });
        },
        
        setUser: (userId: string, tenantId: string) => {
          set({ userId, tenantId });
        },
        
        updateSettings: (newSettings) => {
          const currentSettings = get().settings;
          set({ 
            settings: { ...currentSettings, ...newSettings }
          });
        },
        
        clearSession: () => {
          set({ 
            userId: undefined,
            tenantId: undefined,
          });
        },
      }),
      {
        name: 'app-store',
        storage: {
          getItem: async (name: string) => {
            const value = await AsyncStorage.getItem(name);
            return value ? JSON.parse(value) : null;
          },
          setItem: async (name: string, value: any) => {
            await AsyncStorage.setItem(name, JSON.stringify(value));
          },
          removeItem: async (name: string) => {
            await AsyncStorage.removeItem(name);
          },
        },
        partialize: (state) => ({
          userId: state.userId,
          tenantId: state.tenantId,
          settings: state.settings,
        }),
      }
    ),
    {
      name: 'app-store',
    }
  )
);

export { useAppStore };