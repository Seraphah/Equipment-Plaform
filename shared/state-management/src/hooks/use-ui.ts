import { useCallback, useEffect } from 'react';
import { useAppStore } from '../stores/app-store.js';
import {
  selectTheme,
  selectSidebarOpen,
  selectBrandTokens,
  selectNotifications,
  selectIsOnline
} from '../stores/app-store.js';
import type { Notification } from '../types.js';

/**
 * Hook for UI state and actions
 */
export const useUI = () => {
  const theme = useAppStore(selectTheme);
  const sidebarOpen = useAppStore(selectSidebarOpen);
  const brandTokens = useAppStore(selectBrandTokens);
  const notifications = useAppStore(selectNotifications);
  const isOnline = useAppStore(selectIsOnline);
  const currentRoute = useAppStore(state => state.currentRoute);

  const setTheme = useAppStore(state => state.ui.setTheme);
  const toggleSidebar = useAppStore(state => state.ui.toggleSidebar);
  const setSidebarOpen = useAppStore(state => state.ui.setSidebarOpen);
  const setBrandTokens = useAppStore(state => state.ui.setBrandTokens);
  const addNotification = useAppStore(state => state.ui.addNotification);
  const removeNotification = useAppStore(state => state.ui.removeNotification);
  const clearNotifications = useAppStore(state => state.ui.clearNotifications);
  const setOnlineStatus = useAppStore(state => state.ui.setOnlineStatus);
  const setCurrentRoute = useAppStore(state => state.ui.setCurrentRoute);

  // Theme utilities
  const isDarkMode = useCallback(() => {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    
    // Auto mode - detect system preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }, [theme]);

  const applyTheme = useCallback(() => {
    const dark = isDarkMode();
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }, [isDarkMode]);

  // Apply theme when it changes
  useEffect(() => {
    applyTheme();
  }, [applyTheme]);

  // Listen for system theme changes in auto mode
  useEffect(() => {
    if (theme !== 'auto') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => applyTheme();
    
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme, applyTheme]);

  // Online status detection
  useEffect(() => {
    const handleOnline = () => setOnlineStatus(true);
    const handleOffline = () => setOnlineStatus(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOnlineStatus]);

  // Notification utilities
  const notify = useCallback({
    success: (title: string, message: string, options?: Partial<Notification>) => {
      addNotification({
        type: 'success',
        title,
        message,
        ...options
      });
    },
    
    error: (title: string, message: string, options?: Partial<Notification>) => {
      addNotification({
        type: 'error',
        title,
        message,
        autoClose: false, // Errors should not auto-close
        ...options
      });
    },
    
    warning: (title: string, message: string, options?: Partial<Notification>) => {
      addNotification({
        type: 'warning',
        title,
        message,
        ...options
      });
    },
    
    info: (title: string, message: string, options?: Partial<Notification>) => {
      addNotification({
        type: 'info',
        title,
        message,
        ...options
      });
    }
  }, [addNotification]);

  // Responsive utilities
  const isMobile = useCallback(() => {
    return window.innerWidth < 768;
  }, []);

  const isTablet = useCallback(() => {
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  }, []);

  const isDesktop = useCallback(() => {
    return window.innerWidth >= 1024;
  }, []);

  // Sidebar management with responsive behavior
  const manageSidebar = useCallback(() => {
    if (isMobile()) {
      setSidebarOpen(false);
    }
  }, [isMobile, setSidebarOpen]);

  // Handle responsive sidebar on route changes
  useEffect(() => {
    manageSidebar();
  }, [currentRoute, manageSidebar]);

  // Handle window resize for responsive behavior
  useEffect(() => {
    const handleResize = () => {
      manageSidebar();
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [manageSidebar]);

  // CSS custom properties for brand tokens
  const applyCSSVariables = useCallback(() => {
    if (!brandTokens) return;

    const root = document.documentElement;
    
    // Apply color variables
    Object.entries(brandTokens.colors).forEach(([key, value]) => {
      if (typeof value === 'string') {
        root.style.setProperty(`--color-${key}`, value);
      } else if (typeof value === 'object' && 'base' in value) {
        root.style.setProperty(`--color-${key}`, value.base);
        root.style.setProperty(`--color-${key}-light`, value.light);
        root.style.setProperty(`--color-${key}-dark`, value.dark);
        root.style.setProperty(`--color-${key}-contrast`, value.contrast);
      }
    });

    // Apply typography variables
    Object.entries(brandTokens.typography.fontFamily).forEach(([key, value]) => {
      root.style.setProperty(`--font-family-${key}`, value);
    });

    Object.entries(brandTokens.typography.fontSize).forEach(([key, value]) => {
      root.style.setProperty(`--font-size-${key}`, value);
    });
  }, [brandTokens]);

  // Apply CSS variables when brand tokens change
  useEffect(() => {
    applyCSSVariables();
  }, [applyCSSVariables]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Toggle sidebar with Ctrl/Cmd + B
      if ((event.ctrlKey || event.metaKey) && event.key === 'b') {
        event.preventDefault();
        toggleSidebar();
      }

      // Toggle theme with Ctrl/Cmd + Shift + L
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'L') {
        event.preventDefault();
        const newTheme = theme === 'dark' ? 'light' : 'dark';
        setTheme(newTheme);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [theme, setTheme, toggleSidebar]);

  return {
    // State
    theme,
    sidebarOpen,
    brandTokens,
    notifications,
    isOnline,
    currentRoute,

    // Actions
    setTheme,
    toggleSidebar,
    setSidebarOpen,
    setBrandTokens,
    addNotification,
    removeNotification,
    clearNotifications,
    setOnlineStatus,
    setCurrentRoute,

    // Utilities
    isDarkMode,
    applyTheme,
    notify,
    isMobile,
    isTablet,
    isDesktop,
    applyCSSVariables
  };
};