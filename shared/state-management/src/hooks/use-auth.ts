import { useCallback } from 'react';
import { useAppStore } from '../stores/app-store.js';
import {
  selectUser,
  selectIsAuthenticated,
  selectAuthLoading,
  selectAuthError
} from '../stores/app-store.js';

/**
 * Hook for authentication state and actions
 */
export const useAuth = () => {
  const user = useAppStore(selectUser);
  const isAuthenticated = useAppStore(selectIsAuthenticated);
  const isLoading = useAppStore(selectAuthLoading);
  const error = useAppStore(selectAuthError);
  
  const login = useAppStore(state => state.auth.login);
  const logout = useAppStore(state => state.auth.logout);
  const refreshToken = useAppStore(state => state.auth.refreshToken);
  const setUser = useAppStore(state => state.auth.setUser);
  const setLoading = useAppStore(state => state.auth.setLoading);
  const setError = useAppStore(state => state.auth.setError);
  const clearError = useAppStore(state => state.auth.clearError);

  // Memoized permission checker
  const hasPermission = useCallback(
    (permission: string) => {
      return user?.permissions.includes(permission) || user?.roles.includes('admin') || false;
    },
    [user?.permissions, user?.roles]
  );

  // Memoized role checker
  const hasRole = useCallback(
    (role: string) => {
      return user?.roles.includes(role) || false;
    },
    [user?.roles]
  );

  // Check if user can access a resource
  const canAccess = useCallback(
    (resource: string, action: string) => {
      if (!isAuthenticated) return false;
      
      const permission = `${resource}:${action}`;
      return hasPermission(permission) || hasPermission(`${resource}:*`);
    },
    [isAuthenticated, hasPermission]
  );

  return {
    // State
    user,
    isAuthenticated,
    isLoading,
    error,
    
    // Actions
    login,
    logout,
    refreshToken,
    setUser,
    setLoading,
    setError,
    clearError,
    
    // Utility functions
    hasPermission,
    hasRole,
    canAccess
  };
};