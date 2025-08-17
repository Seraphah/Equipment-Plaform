import { User } from '@equipment-platform/auth-module';
import { Equipment } from '@equipment-platform/equipment-schema';
import { BrandTokens } from '@equipment-platform/brand-tokens';

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<void>;
  setUser: (user: User) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export interface EquipmentState {
  equipment: Equipment[];
  selectedEquipment: Equipment | null;
  searchQuery: string;
  filters: EquipmentFilters;
  isLoading: boolean;
  error: string | null;
  totalCount: number;
  currentPage: number;
  pageSize: number;
}

export interface EquipmentFilters {
  category?: string;
  make?: string;
  model?: string;
  yearRange?: { min: number; max: number };
  priceRange?: { min: number; max: number };
  condition?: string[];
  location?: {
    country?: string;
    region?: string;
    radius?: number;
  };
}

export interface EquipmentActions {
  setEquipment: (equipment: Equipment[]) => void;
  addEquipment: (equipment: Equipment) => void;
  updateEquipment: (id: string, updates: Partial<Equipment>) => void;
  removeEquipment: (id: string) => void;
  setSelectedEquipment: (equipment: Equipment | null) => void;
  setSearchQuery: (query: string) => void;
  setFilters: (filters: Partial<EquipmentFilters>) => void;
  clearFilters: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setPagination: (page: number, pageSize: number, total: number) => void;
}

export interface UIState {
  theme: 'light' | 'dark' | 'auto';
  sidebarOpen: boolean;
  brandTokens: BrandTokens | null;
  notifications: Notification[];
  isOnline: boolean;
  currentRoute: string;
}

export interface UIActions {
  setTheme: (theme: 'light' | 'dark' | 'auto') => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setBrandTokens: (tokens: BrandTokens) => void;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp'>) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
  setOnlineStatus: (online: boolean) => void;
  setCurrentRoute: (route: string) => void;
}

export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: string;
  autoClose?: boolean;
  duration?: number; // ms
}

export interface AppStore extends AuthState, EquipmentState, UIState {
  auth: AuthActions;
  equipment: EquipmentActions;
  ui: UIActions;
}

// Atomic state atoms for Jotai
export interface UserAtom {
  user: User | null;
  isLoading: boolean;
}

export interface SearchAtom {
  query: string;
  filters: EquipmentFilters;
  results: Equipment[];
  isLoading: boolean;
}

export interface SessionAtom {
  sessionId: string;
  startTime: string;
  lastActivity: string;
  pageViews: number;
  interactions: number;
}

// Store configuration
export interface StoreConfig {
  persist?: {
    enabled: boolean;
    key: string;
    storage?: 'localStorage' | 'sessionStorage';
    partialize?: (state: any) => any;
  };
  devtools?: {
    enabled: boolean;
    name: string;
  };
  middleware?: {
    immer?: boolean;
    logger?: boolean;
  };
}

// Context types for React
export interface StateProvider {
  children: React.ReactNode;
  tenantId: string;
  initialBrandTokens?: BrandTokens;
}

export interface StoreSelectors {
  // Auth selectors
  selectUser: (state: AppStore) => User | null;
  selectIsAuthenticated: (state: AppStore) => boolean;
  selectAuthLoading: (state: AppStore) => boolean;
  selectAuthError: (state: AppStore) => string | null;
  
  // Equipment selectors
  selectEquipment: (state: AppStore) => Equipment[];
  selectSelectedEquipment: (state: AppStore) => Equipment | null;
  selectEquipmentFilters: (state: AppStore) => EquipmentFilters;
  selectEquipmentLoading: (state: AppStore) => boolean;
  selectEquipmentError: (state: AppStore) => string | null;
  selectPagination: (state: AppStore) => {
    currentPage: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  
  // UI selectors
  selectTheme: (state: AppStore) => 'light' | 'dark' | 'auto';
  selectSidebarOpen: (state: AppStore) => boolean;
  selectBrandTokens: (state: AppStore) => BrandTokens | null;
  selectNotifications: (state: AppStore) => Notification[];
  selectIsOnline: (state: AppStore) => boolean;
}