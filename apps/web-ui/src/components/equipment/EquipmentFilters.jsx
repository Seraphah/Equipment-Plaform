import React, { useMemo } from 'react';

export function EquipmentFilters({ filters, onFiltersChange, equipment }) {
  const filterOptions = useMemo(() => {
    const categories = [...new Set(equipment.map(item => item.category))].filter(Boolean);
    const makes = [...new Set(equipment.map(item => item.make))].filter(Boolean);
    const conditions = [...new Set(equipment.map(item => item.condition))].filter(Boolean);
    
    const years = equipment.map(item => item.year).filter(Boolean);
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    
    const prices = equipment.map(item => item.price).filter(Boolean);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    return {
      categories: categories.sort(),
      makes: makes.sort(),
      conditions: conditions.sort(),
      yearRange: { min: minYear, max: maxYear },
      priceRange: { min: minPrice, max: maxPrice }
    };
  }, [equipment]);

  const updateFilter = (key, value) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const clearFilters = () => {
    onFiltersChange({});
  };

  const activeFiltersCount = Object.keys(filters).filter(key => 
    filters[key] !== undefined && filters[key] !== '' && 
    (Array.isArray(filters[key]) ? filters[key].length > 0 : true)
  ).length;

  return (
    <div className="equipment-filters">
      <div className="filters-header">
        <h3>Filters</h3>
        {activeFiltersCount > 0 && (
          <button 
            className="clear-filters-btn"
            onClick={clearFilters}
          >
            Clear All ({activeFiltersCount})
          </button>
        )}
      </div>

      <div className="filter-section">
        <label className="filter-label">Category</label>
        <select
          className="filter-select"
          value={filters.category || ''}
          onChange={(e) => updateFilter('category', e.target.value || undefined)}
        >
          <option value="">All Categories</option>
          {filterOptions.categories.map(category => (
            <option key={category} value={category}>
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label">Make</label>
        <select
          className="filter-select"
          value={filters.make || ''}
          onChange={(e) => updateFilter('make', e.target.value || undefined)}
        >
          <option value="">All Makes</option>
          {filterOptions.makes.map(make => (
            <option key={make} value={make}>
              {make}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label">Price Range</label>
        <div className="range-inputs">
          <input
            type="number"
            placeholder="Min"
            className="filter-input range-input"
            value={filters.minPrice || ''}
            onChange={(e) => updateFilter('minPrice', e.target.value ? parseInt(e.target.value) : undefined)}
          />
          <span className="range-separator">to</span>
          <input
            type="number"
            placeholder="Max"
            className="filter-input range-input"
            value={filters.maxPrice || ''}
            onChange={(e) => updateFilter('maxPrice', e.target.value ? parseInt(e.target.value) : undefined)}
          />
        </div>
        {filterOptions.priceRange.min && (
          <div className="range-hint">
            Range: ${filterOptions.priceRange.min.toLocaleString()} - ${filterOptions.priceRange.max.toLocaleString()}
          </div>
        )}
      </div>

      <div className="filter-section">
        <label className="filter-label">Year Range</label>
        <div className="range-inputs">
          <input
            type="number"
            placeholder="Min"
            className="filter-input range-input"
            value={filters.minYear || ''}
            onChange={(e) => updateFilter('minYear', e.target.value ? parseInt(e.target.value) : undefined)}
          />
          <span className="range-separator">to</span>
          <input
            type="number"
            placeholder="Max"
            className="filter-input range-input"
            value={filters.maxYear || ''}
            onChange={(e) => updateFilter('maxYear', e.target.value ? parseInt(e.target.value) : undefined)}
          />
        </div>
        {filterOptions.yearRange.min && (
          <div className="range-hint">
            Range: {filterOptions.yearRange.min} - {filterOptions.yearRange.max}
          </div>
        )}
      </div>

      <div className="filter-section">
        <label className="filter-label">Condition</label>
        <div className="checkbox-group">
          {filterOptions.conditions.map(condition => (
            <label key={condition} className="checkbox-label">
              <input
                type="checkbox"
                className="filter-checkbox"
                checked={filters.condition?.includes(condition) || false}
                onChange={(e) => {
                  const currentConditions = filters.condition || [];
                  const newConditions = e.target.checked
                    ? [...currentConditions, condition]
                    : currentConditions.filter(c => c !== condition);
                  updateFilter('condition', newConditions.length > 0 ? newConditions : undefined);
                }}
              />
              <span className="checkbox-text">{condition}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-section">
        <label className="filter-label">Features</label>
        <div className="checkbox-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              className="filter-checkbox"
              checked={filters.isFeatured || false}
              onChange={(e) => updateFilter('isFeatured', e.target.checked || undefined)}
            />
            <span className="checkbox-text">Featured Only</span>
          </label>
          
          <label className="checkbox-label">
            <input
              type="checkbox"
              className="filter-checkbox"
              checked={filters.hasImages || false}
              onChange={(e) => updateFilter('hasImages', e.target.checked || undefined)}
            />
            <span className="checkbox-text">With Photos</span>
          </label>
          
          <label className="checkbox-label">
            <input
              type="checkbox"
              className="filter-checkbox"
              checked={filters.recentlyAdded || false}
              onChange={(e) => updateFilter('recentlyAdded', e.target.checked || undefined)}
            />
            <span className="checkbox-text">Recently Added</span>
          </label>
        </div>
      </div>

      <div className="filter-stats">
        <div className="stat-item">
          <span className="stat-label">Total Listings:</span>
          <span className="stat-value">{equipment.length}</span>
        </div>
        
        <div className="stat-item">
          <span className="stat-label">Average Price:</span>
          <span className="stat-value">
            ${Math.round(equipment.reduce((sum, item) => sum + (item.price || 0), 0) / equipment.length).toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}