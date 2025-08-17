import React, { useState } from 'react';
import { useEquipmentStore } from '../../stores/equipmentStore';

export function EquipmentCard({ equipment }) {
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  const formatPrice = (price) => {
    if (!price) return 'Price on Request';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(price);
  };

  const formatHours = (hours) => {
    if (!hours) return 'Hours Unknown';
    return `${hours.toLocaleString()} hours`;
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      available: { label: 'Available', className: 'status-available' },
      pending: { label: 'Pending Review', className: 'status-pending' },
      sold: { label: 'Sold', className: 'status-sold' },
      draft: { label: 'Draft', className: 'status-draft' }
    };
    
    const config = statusConfig[status] || statusConfig.available;
    return (
      <span className={`status-badge ${config.className}`}>
        {config.label}
      </span>
    );
  };

  const handleImageLoad = () => {
    setIsLoading(false);
  };

  const handleImageError = () => {
    setImageError(true);
    setIsLoading(false);
  };

  const primaryImage = equipment.images?.[0];
  const fallbackImage = '/images/equipment-placeholder.jpg';

  return (
    <article className="equipment-card">
      <div className="card-image-container">
        {isLoading && (
          <div className="image-loading">
            <div className="loading-spinner"></div>
          </div>
        )}
        
        <img
          src={imageError || !primaryImage ? fallbackImage : primaryImage.url}
          alt={`${equipment.make} ${equipment.model}`}
          className="card-image"
          onLoad={handleImageLoad}
          onError={handleImageError}
          style={{ display: isLoading ? 'none' : 'block' }}
        />
        
        <div className="card-overlay">
          <div className="card-badges">
            {getStatusBadge(equipment.status)}
            {equipment.isFeatured && (
              <span className="featured-badge">Featured</span>
            )}
          </div>
          
          {equipment.images && equipment.images.length > 1 && (
            <div className="image-count">
              <span className="image-count-icon">📷</span>
              <span>{equipment.images.length}</span>
            </div>
          )}
        </div>
      </div>

      <div className="card-content">
        <div className="card-header">
          <h3 className="equipment-title">
            {equipment.year} {equipment.make} {equipment.model}
          </h3>
          <div className="equipment-price">
            {formatPrice(equipment.price)}
          </div>
        </div>

        <div className="equipment-details">
          <div className="detail-row">
            <span className="detail-label">Hours:</span>
            <span className="detail-value">{formatHours(equipment.hours)}</span>
          </div>
          
          <div className="detail-row">
            <span className="detail-label">Serial:</span>
            <span className="detail-value">
              {equipment.serialNumber || 'Not Available'}
            </span>
          </div>
          
          <div className="detail-row">
            <span className="detail-label">Location:</span>
            <span className="detail-value">
              {equipment.location || 'Location TBD'}
            </span>
          </div>
          
          {equipment.condition && (
            <div className="detail-row">
              <span className="detail-label">Condition:</span>
              <span className={`detail-value condition-${equipment.condition.toLowerCase()}`}>
                {equipment.condition}
              </span>
            </div>
          )}
        </div>

        {equipment.description && (
          <div className="equipment-description">
            <p>{equipment.description.substring(0, 120)}
              {equipment.description.length > 120 && '...'}
            </p>
          </div>
        )}

        <div className="card-actions">
          <button className="btn btn-primary btn-full">
            View Details
          </button>
          
          <div className="secondary-actions">
            <button className="btn btn-secondary btn-icon" title="Add to Favorites">
              ♡
            </button>
            <button className="btn btn-secondary btn-icon" title="Share">
              ⤴
            </button>
            <button className="btn btn-secondary btn-icon" title="Compare">
              ⚖
            </button>
          </div>
        </div>
      </div>

      {equipment.qualityScore && (
        <div className="quality-indicator">
          <div 
            className="quality-bar"
            style={{ 
              width: `${equipment.qualityScore.overall}%`,
              backgroundColor: equipment.qualityScore.overall > 80 ? '#10b981' : 
                             equipment.qualityScore.overall > 60 ? '#f59e0b' : '#ef4444'
            }}
          ></div>
          <span className="quality-label">
            Quality: {equipment.qualityScore.overall}%
          </span>
        </div>
      )}
    </article>
  );
}