import { ulid } from '@equipment-platform/events';
import {
  Equipment,
  EquipmentRepository,
  EquipmentSearchQuery,
  EquipmentSearchResult,
  BulkImportResult
} from '../types.js';
import { EquipmentValidator } from '../core/equipment-validator.js';

export class InMemoryEquipmentRepository implements EquipmentRepository {
  private equipment = new Map<string, Equipment>();
  private validator = new EquipmentValidator();

  async create(
    data: Omit<Equipment, 'equipmentId' | 'createdAt' | 'updatedAt' | 'version'>
  ): Promise<Equipment> {
    const equipmentId = `eq_${ulid()}`;
    const now = new Date().toISOString();
    
    const equipment: Equipment = {
      ...data,
      equipmentId,
      createdAt: now,
      updatedAt: now,
      version: 1
    };

    // Validate before saving
    const validation = this.validator.validateEquipment(equipment);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors?.join(', ')}`);
    }

    this.equipment.set(equipmentId, equipment);
    return equipment;
  }

  async update(equipmentId: string, updates: Partial<Equipment>): Promise<Equipment> {
    const existing = this.equipment.get(equipmentId);
    if (!existing) {
      throw new Error(`Equipment not found: ${equipmentId}`);
    }

    // Validate updates
    const validation = this.validator.validatePartialUpdate(updates);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors?.join(', ')}`);
    }

    const updated: Equipment = {
      ...existing,
      ...updates,
      equipmentId, // Prevent ID changes
      createdAt: existing.createdAt, // Prevent creation date changes
      updatedAt: new Date().toISOString(),
      version: existing.version + 1
    };

    this.equipment.set(equipmentId, updated);
    return updated;
  }

  async findById(equipmentId: string, tenantId: string): Promise<Equipment | null> {
    const equipment = this.equipment.get(equipmentId);
    
    if (!equipment || equipment.tenantId !== tenantId) {
      return null;
    }
    
    return equipment;
  }

  async findBySerialNumber(serialNumber: string, tenantId: string): Promise<Equipment | null> {
    for (const equipment of this.equipment.values()) {
      if (equipment.tenantId === tenantId && 
          equipment.serialNumber === serialNumber) {
        return equipment;
      }
    }
    
    return null;
  }

  async search(query: EquipmentSearchQuery): Promise<EquipmentSearchResult> {
    let results: Equipment[] = [];
    
    // Filter by tenant
    for (const equipment of this.equipment.values()) {
      if (equipment.tenantId !== query.tenantId) continue;
      
      // Apply filters
      if (query.category && equipment.category !== query.category) continue;
      if (query.make && equipment.make.toLowerCase() !== query.make.toLowerCase()) continue;
      if (query.model && equipment.model.toLowerCase() !== query.model.toLowerCase()) continue;
      
      // Year range filter
      if (query.yearRange) {
        if (equipment.year < query.yearRange.min || equipment.year > query.yearRange.max) {
          continue;
        }
      }
      
      // Price range filter
      if (query.priceRange && equipment.listing) {
        const price = equipment.listing.price.asking;
        if (price < query.priceRange.min || price > query.priceRange.max) {
          continue;
        }
      }
      
      // Condition filter
      if (query.condition?.length && !query.condition.includes(equipment.condition)) {
        continue;
      }
      
      // Location filter
      if (query.location) {
        if (query.location.country && 
            equipment.location.country.toLowerCase() !== query.location.country.toLowerCase()) {
          continue;
        }
        
        if (query.location.region && 
            equipment.location.region.toLowerCase() !== query.location.region.toLowerCase()) {
          continue;
        }
        
        // Radius filter (if coordinates provided)
        if (query.location.radius && query.location.coordinates && 
            equipment.location.coordinates) {
          const distance = this.calculateDistance(
            query.location.coordinates,
            equipment.location.coordinates
          );
          
          if (distance > query.location.radius) continue;
        }
      }
      
      // Features filter
      if (query.features?.length) {
        const hasAllFeatures = query.features.every(feature =>
          this.equipmentHasFeature(equipment, feature)
        );
        if (!hasAllFeatures) continue;
      }
      
      results.push(equipment);
    }
    
    // Sort results
    if (query.sortBy) {
      results = this.sortResults(results, query.sortBy, query.sortOrder || 'asc');
    }
    
    // Calculate facets before pagination
    const facets = this.calculateFacets(results);
    
    // Apply pagination
    const offset = query.offset || 0;
    const limit = query.limit || 50;
    const paginatedResults = results.slice(offset, offset + limit);
    
    return {
      equipment: paginatedResults,
      totalCount: results.length,
      facets
    };
  }

  async delete(equipmentId: string, tenantId: string): Promise<void> {
    const equipment = await this.findById(equipmentId, tenantId);
    if (!equipment) {
      throw new Error(`Equipment not found: ${equipmentId}`);
    }
    
    this.equipment.delete(equipmentId);
  }

  async bulkImport(equipmentList: Equipment[], tenantId: string): Promise<BulkImportResult> {
    let imported = 0;
    let failed = 0;
    const errors: { row: number; error: string }[] = [];
    
    for (let i = 0; i < equipmentList.length; i++) {
      try {
        const equipment = { ...equipmentList[i], tenantId };
        
        // Validate each item
        const validation = this.validator.validateEquipment(equipment);
        if (!validation.valid) {
          throw new Error(validation.errors?.join(', ') || 'Validation failed');
        }
        
        // Check for duplicates by serial number
        if (equipment.serialNumber) {
          const existing = await this.findBySerialNumber(equipment.serialNumber, tenantId);
          if (existing) {
            throw new Error(`Duplicate serial number: ${equipment.serialNumber}`);
          }
        }
        
        this.equipment.set(equipment.equipmentId, equipment);
        imported++;
      } catch (error) {
        failed++;
        errors.push({
          row: i + 1,
          error: String(error)
        });
      }
    }
    
    return { imported, failed, errors };
  }

  // Helper methods

  private calculateDistance(
    coord1: { latitude: number; longitude: number },
    coord2: { latitude: number; longitude: number }
  ): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(coord2.latitude - coord1.latitude);
    const dLon = this.toRadians(coord2.longitude - coord1.longitude);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(coord1.latitude)) * 
              Math.cos(this.toRadians(coord2.latitude)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  private equipmentHasFeature(equipment: Equipment, feature: string): boolean {
    const featureLower = feature.toLowerCase();
    const specs = equipment.specifications;
    
    // Check technology features
    if (specs.technology) {
      if (featureLower.includes('gps') && specs.technology.gps) return true;
      if (featureLower.includes('telematics') && specs.technology.telematics) return true;
      if (featureLower.includes('grade') && specs.technology.gradeControl) return true;
      if (featureLower.includes('camera') && specs.technology.backupCamera) return true;
    }
    
    // Check cab features
    if (specs.cab) {
      if (featureLower.includes('ac') && specs.cab.airConditioning) return true;
      if (featureLower.includes('heat') && specs.cab.heating) return true;
      if (featureLower.includes('suspension') && specs.cab.suspension) return true;
    }
    
    // Check engine features
    if (specs.engine) {
      if (featureLower.includes('tier 4') && specs.engine.emissions?.includes('Tier 4')) return true;
    }
    
    return false;
  }

  private sortResults(
    results: Equipment[],
    sortBy: string,
    order: 'asc' | 'desc'
  ): Equipment[] {
    return results.sort((a, b) => {
      let aVal: any, bVal: any;
      
      switch (sortBy) {
        case 'price':
          aVal = a.listing?.price.asking || 0;
          bVal = b.listing?.price.asking || 0;
          break;
        case 'year':
          aVal = a.year;
          bVal = b.year;
          break;
        case 'hours':
          aVal = a.hours || 0;
          bVal = b.hours || 0;
          break;
        case 'createdAt':
          aVal = new Date(a.createdAt).getTime();
          bVal = new Date(b.createdAt).getTime();
          break;
        default:
          return 0;
      }
      
      if (order === 'desc') {
        return bVal > aVal ? 1 : -1;
      } else {
        return aVal > bVal ? 1 : -1;
      }
    });
  }

  private calculateFacets(results: Equipment[]): EquipmentSearchResult['facets'] {
    const categories = new Map<string, number>();
    const makes = new Map<string, number>();
    const conditions = new Map<string, number>();
    const priceRanges = new Map<string, number>();
    
    results.forEach(equipment => {
      // Categories
      categories.set(equipment.category, (categories.get(equipment.category) || 0) + 1);
      
      // Makes
      makes.set(equipment.make, (makes.get(equipment.make) || 0) + 1);
      
      // Conditions
      conditions.set(equipment.condition, (conditions.get(equipment.condition) || 0) + 1);
      
      // Price ranges
      if (equipment.listing?.price.asking) {
        const price = equipment.listing.price.asking;
        let range: string;
        
        if (price < 50000) range = 'Under $50K';
        else if (price < 100000) range = '$50K - $100K';
        else if (price < 250000) range = '$100K - $250K';
        else if (price < 500000) range = '$250K - $500K';
        else range = 'Over $500K';
        
        priceRanges.set(range, (priceRanges.get(range) || 0) + 1);
      }
    });
    
    return {
      categories: Array.from(categories.entries()).map(([category, count]) => ({
        category: category as any,
        count
      })),
      makes: Array.from(makes.entries()).map(([make, count]) => ({
        make,
        count
      })),
      conditions: Array.from(conditions.entries()).map(([condition, count]) => ({
        condition: condition as any,
        count
      })),
      priceRanges: Array.from(priceRanges.entries()).map(([range, count]) => ({
        range,
        count
      }))
    };
  }

  // Development helper methods

  /**
   * Get all equipment (for testing)
   */
  async getAll(): Promise<Equipment[]> {
    return Array.from(this.equipment.values());
  }

  /**
   * Clear all equipment (for testing)
   */
  async clear(): Promise<void> {
    this.equipment.clear();
  }

  /**
   * Get repository statistics
   */
  async getStats(): Promise<{
    totalEquipment: number;
    byCategory: Record<string, number>;
    byTenant: Record<string, number>;
  }> {
    const stats = {
      totalEquipment: this.equipment.size,
      byCategory: {} as Record<string, number>,
      byTenant: {} as Record<string, number>
    };
    
    for (const equipment of this.equipment.values()) {
      stats.byCategory[equipment.category] = (stats.byCategory[equipment.category] || 0) + 1;
      stats.byTenant[equipment.tenantId] = (stats.byTenant[equipment.tenantId] || 0) + 1;
    }
    
    return stats;
  }
}