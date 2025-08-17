import { useCallback, useMemo } from 'react';
import { useAppStore } from '../stores/app-store.js';
import {
  selectEquipment,
  selectSelectedEquipment,
  selectEquipmentFilters,
  selectEquipmentLoading,
  selectEquipmentError,
  selectPagination
} from '../stores/app-store.js';
import type { Equipment, EquipmentFilters } from '../types.js';

/**
 * Hook for equipment state and actions
 */
export const useEquipment = () => {
  const equipment = useAppStore(selectEquipment);
  const selectedEquipment = useAppStore(selectSelectedEquipment);
  const filters = useAppStore(selectEquipmentFilters);
  const isLoading = useAppStore(selectEquipmentLoading);
  const error = useAppStore(selectEquipmentError);
  const pagination = useAppStore(selectPagination);
  const searchQuery = useAppStore(state => state.searchQuery);

  const setEquipment = useAppStore(state => state.equipment.setEquipment);
  const addEquipment = useAppStore(state => state.equipment.addEquipment);
  const updateEquipment = useAppStore(state => state.equipment.updateEquipment);
  const removeEquipment = useAppStore(state => state.equipment.removeEquipment);
  const setSelectedEquipment = useAppStore(state => state.equipment.setSelectedEquipment);
  const setSearchQuery = useAppStore(state => state.equipment.setSearchQuery);
  const setFilters = useAppStore(state => state.equipment.setFilters);
  const clearFilters = useAppStore(state => state.equipment.clearFilters);
  const setLoading = useAppStore(state => state.equipment.setLoading);
  const setError = useAppStore(state => state.equipment.setError);
  const setPagination = useAppStore(state => state.equipment.setPagination);

  // Filtered equipment based on current filters and search
  const filteredEquipment = useMemo(() => {
    let result = equipment;

    // Apply search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(eq =>
        eq.make.toLowerCase().includes(query) ||
        eq.model.toLowerCase().includes(query) ||
        eq.serialNumber?.toLowerCase().includes(query) ||
        eq.category.toLowerCase().includes(query)
      );
    }

    // Apply filters
    if (filters.category) {
      result = result.filter(eq => eq.category === filters.category);
    }

    if (filters.make) {
      result = result.filter(eq => eq.make.toLowerCase() === filters.make?.toLowerCase());
    }

    if (filters.model) {
      result = result.filter(eq => eq.model.toLowerCase() === filters.model?.toLowerCase());
    }

    if (filters.yearRange) {
      result = result.filter(eq =>
        eq.year >= filters.yearRange!.min && eq.year <= filters.yearRange!.max
      );
    }

    if (filters.priceRange && filters.priceRange.min > 0) {
      result = result.filter(eq => {
        const price = eq.listing?.price.asking || 0;
        return price >= filters.priceRange!.min && price <= filters.priceRange!.max;
      });
    }

    if (filters.condition?.length) {
      result = result.filter(eq => filters.condition!.includes(eq.condition));
    }

    if (filters.location?.country) {
      result = result.filter(eq =>
        eq.location.country.toLowerCase() === filters.location!.country?.toLowerCase()
      );
    }

    if (filters.location?.region) {
      result = result.filter(eq =>
        eq.location.region.toLowerCase() === filters.location!.region?.toLowerCase()
      );
    }

    return result;
  }, [equipment, searchQuery, filters]);

  // Paginated equipment
  const paginatedEquipment = useMemo(() => {
    const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
    const endIndex = startIndex + pagination.pageSize;
    return filteredEquipment.slice(startIndex, endIndex);
  }, [filteredEquipment, pagination.currentPage, pagination.pageSize]);

  // Equipment statistics
  const stats = useMemo(() => {
    const total = equipment.length;
    const byCategory = equipment.reduce((acc, eq) => {
      acc[eq.category] = (acc[eq.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const byCondition = equipment.reduce((acc, eq) => {
      acc[eq.condition] = (acc[eq.condition] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const totalValue = equipment.reduce((sum, eq) => {
      return sum + (eq.listing?.price.asking || 0);
    }, 0);

    const avgYear = equipment.length > 0
      ? Math.round(equipment.reduce((sum, eq) => sum + eq.year, 0) / equipment.length)
      : 0;

    return {
      total,
      filtered: filteredEquipment.length,
      byCategory,
      byCondition,
      totalValue,
      avgYear
    };
  }, [equipment, filteredEquipment]);

  // Search and filter utilities
  const search = useCallback((query: string, newFilters?: Partial<EquipmentFilters>) => {
    setSearchQuery(query);
    if (newFilters) {
      setFilters(newFilters);
    }
  }, [setSearchQuery, setFilters]);

  const resetSearch = useCallback(() => {
    setSearchQuery('');
    clearFilters();
  }, [setSearchQuery, clearFilters]);

  // Pagination utilities
  const goToPage = useCallback((page: number) => {
    setPagination(page, pagination.pageSize, filteredEquipment.length);
  }, [setPagination, pagination.pageSize, filteredEquipment.length]);

  const changePageSize = useCallback((pageSize: number) => {
    setPagination(1, pageSize, filteredEquipment.length);
  }, [setPagination, filteredEquipment.length]);

  // Equipment management utilities
  const findEquipmentById = useCallback((id: string) => {
    return equipment.find(eq => eq.equipmentId === id);
  }, [equipment]);

  const findEquipmentBySerial = useCallback((serialNumber: string) => {
    return equipment.find(eq => eq.serialNumber === serialNumber);
  }, [equipment]);

  const getEquipmentsByOwner = useCallback((ownerId: string) => {
    return equipment.filter(eq => eq.ownership.ownerId === ownerId);
  }, [equipment]);

  const hasActiveFilters = useMemo(() => {
    return Object.keys(filters).length > 0 || searchQuery.trim().length > 0;
  }, [filters, searchQuery]);

  return {
    // State
    equipment: paginatedEquipment,
    allEquipment: equipment,
    filteredEquipment,
    selectedEquipment,
    filters,
    searchQuery,
    isLoading,
    error,
    pagination,
    stats,
    hasActiveFilters,

    // Actions
    setEquipment,
    addEquipment,
    updateEquipment,
    removeEquipment,
    setSelectedEquipment,
    setSearchQuery,
    setFilters,
    clearFilters,
    setLoading,
    setError,

    // Utilities
    search,
    resetSearch,
    goToPage,
    changePageSize,
    findEquipmentById,
    findEquipmentBySerial,
    getEquipmentsByOwner
  };
};