import React, { useEffect, useState } from 'react';
import { EquipmentCard } from './EquipmentCard';
import { EquipmentFilters } from './EquipmentFilters';
import { useEquipmentStore } from '../../stores/equipmentStore';

export function EquipmentGallery() {
  const { 
    equipment, 
    loading, 
    error, 
    filters,
    fetchEquipment,
    setFilters
  } = useEquipmentStore();
  
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  useEffect(() => {
    fetchEquipment();
  }, [fetchEquipment]);

  const filteredEquipment = equipment.filter(item => {
    if (filters.category && item.category !== filters.category) return false;
    if (filters.make && item.make !== filters.make) return false;
    if (filters.minPrice && item.price < filters.minPrice) return false;
    if (filters.maxPrice && item.price > filters.maxPrice) return false;
    if (filters.minYear && item.year < filters.minYear) return false;
    if (filters.maxYear && item.year > filters.maxYear) return false;
    if (filters.condition && !filters.condition.includes(item.condition)) return false;
    return true;
  });

  const sortedEquipment = [...filteredEquipment].sort((a, b) => {
    switch (filters.sortBy) {
      case 'price-asc':
        return (a.price || 0) - (b.price || 0);
      case 'price-desc':
        return (b.price || 0) - (a.price || 0);
      case 'year-desc':
        return (b.year || 0) - (a.year || 0);
      case 'year-asc':
        return (a.year || 0) - (b.year || 0);
      case 'hours-asc':
        return (a.hours || 0) - (b.hours || 0);
      case 'hours-desc':
        return (b.hours || 0) - (a.hours || 0);
      case 'newest':
      default:
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    }
  });

  if (loading) {
    return (
      <div className="equipment-gallery">
        <div className="loading-container">
          <div className="loading-spinner large"></div>
          <p>Loading equipment...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="equipment-gallery">
        <div className="error-container">
          <div className="error-icon">⚠️</div>
          <h3>Error Loading Equipment</h3>
          <p>{error}</p>
          <button className="btn btn-primary" onClick={() => fetchEquipment()}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="equipment-gallery">
      <div className="gallery-header">
        <div className="gallery-info">
          <h2>Equipment Listings</h2>
          <p className="results-count">
            {sortedEquipment.length} of {equipment.length} listings
          </p>
        </div>
        
        <div className="gallery-controls">
          <div className="view-controls">
            <button
              className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid View"
            >
              ⊞
            </button>
            <button
              className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List View"
            >
              ☰
            </button>
          </div>
          
          <select
            className="sort-select"
            value={filters.sortBy || 'newest'}
            onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
          >
            <option value="newest">Newest First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="year-desc">Year: Newest First</option>
            <option value="year-asc">Year: Oldest First</option>
            <option value="hours-asc">Hours: Low to High</option>
            <option value="hours-desc">Hours: High to Low</option>
          </select>
        </div>
      </div>

      <div className="gallery-content">
        <aside className="filters-sidebar">
          <EquipmentFilters 
            filters={filters}
            onFiltersChange={setFilters}
            equipment={equipment}
          />
        </aside>

        <main className="equipment-grid-container">
          {sortedEquipment.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🔍</div>
              <h3>No Equipment Found</h3>
              <p>Try adjusting your filters or search criteria</p>
              <button 
                className="btn btn-secondary"
                onClick={() => setFilters({})}
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className={`equipment-grid ${viewMode}`}>
              {sortedEquipment.map((item) => (
                <EquipmentCard 
                  key={item.id} 
                  equipment={item}
                />
              ))}
            </div>
          )}
          
          {sortedEquipment.length > 0 && sortedEquipment.length >= 20 && (
            <div className="load-more-container">
              <button className="btn btn-secondary btn-large">
                Load More Equipment
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}