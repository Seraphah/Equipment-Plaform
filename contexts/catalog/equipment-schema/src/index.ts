import { DomainEventCatalog } from '@equipment-platform/events';
import { Equipment, EquipmentRepository, SpecDictionary } from './types.js';
import { EquipmentSpecDictionary } from './core/spec-dictionary.js';
import { EquipmentValidator } from './core/equipment-validator.js';
import { InMemoryEquipmentRepository } from './adapters/equipment-repository.js';

export * from './types.js';
export { EquipmentSpecDictionary } from './core/spec-dictionary.js';
export { EquipmentValidator } from './core/equipment-validator.js';
export { InMemoryEquipmentRepository } from './adapters/equipment-repository.js';

export class EquipmentCatalogService {
  private repository: EquipmentRepository;
  private specDictionary: SpecDictionary;
  private validator: EquipmentValidator;
  private eventCatalog: DomainEventCatalog;

  constructor(repository?: EquipmentRepository, specDictionary?: SpecDictionary) {
    this.repository = repository || new InMemoryEquipmentRepository();
    this.specDictionary = specDictionary || new EquipmentSpecDictionary();
    this.validator = new EquipmentValidator();
    this.eventCatalog = new DomainEventCatalog();
  }

  /**
   * Create new equipment entry
   */
  async createEquipment(
    data: Omit<Equipment, 'equipmentId' | 'createdAt' | 'updatedAt' | 'version'>
  ): Promise<Equipment> {
    // Auto-populate specifications from dictionary if missing
    if (Object.keys(data.specifications).length === 0) {
      const specs = this.specDictionary.getSpecs(
        data.category,
        data.make,
        data.model,
        data.year
      );
      
      if (specs) {
        data.specifications = specs;
      }
    }

    const equipment = await this.repository.create(data);

    // Emit creation event
    const event = this.eventCatalog.createEvent(
      'catalog.equipment.created',
      {
        equipmentId: equipment.equipmentId,
        make: equipment.make,
        model: equipment.model,
        year: equipment.year,
        category: equipment.category,
        serialNumber: equipment.serialNumber,
        location: equipment.location
      },
      equipment.tenantId,
      'equipment-catalog',
      `equipment_${Date.now()}`
    );

    return equipment;
  }

  /**
   * Update equipment
   */
  async updateEquipment(
    equipmentId: string,
    updates: Partial<Equipment>
  ): Promise<Equipment> {
    const updated = await this.repository.update(equipmentId, updates);

    // Emit update event
    const event = this.eventCatalog.createEvent(
      'catalog.spec.updated',
      {
        equipmentId: updated.equipmentId,
        updatedFields: Object.keys(updates),
        version: updated.version
      },
      updated.tenantId,
      'equipment-catalog',
      `update_${Date.now()}`
    );

    return updated;
  }

  /**
   * Get equipment by ID
   */
  async getEquipment(equipmentId: string, tenantId: string): Promise<Equipment | null> {
    return this.repository.findById(equipmentId, tenantId);
  }

  /**
   * Search equipment
   */
  async searchEquipment(query: any): Promise<any> {
    return this.repository.search(query);
  }

  /**
   * Delete equipment
   */
  async deleteEquipment(equipmentId: string, tenantId: string): Promise<void> {
    await this.repository.delete(equipmentId, tenantId);
  }

  /**
   * Get specifications from dictionary
   */
  getSpecifications(category: any, make: string, model: string, year: number): any {
    return this.specDictionary.getSpecs(category, make, model, year);
  }

  /**
   * Add specifications to dictionary
   */
  addSpecifications(
    category: any,
    make: string,
    model: string,
    year: number,
    specs: any
  ): void {
    this.specDictionary.addSpecs(category, make, model, year, specs);
  }

  /**
   * Search specifications
   */
  searchSpecifications(query: any): any[] {
    return this.specDictionary.searchSpecs(query);
  }

  /**
   * Get make/model information
   */
  getMakeModels(category: any): any[] {
    return this.specDictionary.getMakeModels(category);
  }

  /**
   * Validate equipment data
   */
  validateEquipment(equipment: Equipment): any {
    return this.validator.validateEquipment(equipment);
  }

  /**
   * Bulk import equipment
   */
  async bulkImportEquipment(equipment: Equipment[], tenantId: string): Promise<any> {
    return this.repository.bulkImport(equipment, tenantId);
  }

  /**
   * Auto-suggest equipment details based on partial data
   */
  async suggestEquipmentDetails(partial: {
    category?: any;
    make?: string;
    model?: string;
    year?: number;
  }): Promise<{
    suggestions: {
      makes?: string[];
      models?: string[];
      years?: number[];
      specifications?: any;
    };
  }> {
    const suggestions: any = {};

    // If category is provided, get available makes
    if (partial.category) {
      const makeModels = this.specDictionary.getMakeModels(partial.category);
      suggestions.makes = makeModels.map(mm => mm.make);

      // If make is also provided, get available models
      if (partial.make) {
        const makeInfo = makeModels.find(mm => 
          mm.make.toLowerCase() === partial.make.toLowerCase()
        );
        
        if (makeInfo) {
          suggestions.models = makeInfo.models.map(m => m.model);

          // If model is also provided, get available years and specs
          if (partial.model) {
            const modelInfo = makeInfo.models.find(m => 
              m.model.toLowerCase() === partial.model.toLowerCase()
            );
            
            if (modelInfo) {
              const years: number[] = [];
              for (let year = modelInfo.yearRange.min; year <= modelInfo.yearRange.max; year++) {
                years.push(year);
              }
              suggestions.years = years;

              // If year is provided, get exact specifications
              if (partial.year) {
                const specs = this.specDictionary.getSpecs(
                  partial.category,
                  partial.make,
                  partial.model,
                  partial.year
                );
                
                if (specs) {
                  suggestions.specifications = specs;
                }
              }
            }
          }
        }
      }
    }

    return { suggestions };
  }

  /**
   * Get equipment statistics
   */
  async getEquipmentStats(tenantId: string): Promise<{
    totalEquipment: number;
    byCategory: Record<string, number>;
    byCondition: Record<string, number>;
    avgYear: number;
    totalValue: number;
  }> {
    const searchResult = await this.repository.search({
      tenantId,
      limit: 10000 // Get all for stats
    });

    const stats = {
      totalEquipment: searchResult.totalCount,
      byCategory: {} as Record<string, number>,
      byCondition: {} as Record<string, number>,
      avgYear: 0,
      totalValue: 0
    };

    let totalYears = 0;
    let equipmentWithYears = 0;

    for (const equipment of searchResult.equipment) {
      // Category stats
      stats.byCategory[equipment.category] = (stats.byCategory[equipment.category] || 0) + 1;
      
      // Condition stats
      stats.byCondition[equipment.condition] = (stats.byCondition[equipment.condition] || 0) + 1;
      
      // Year average
      totalYears += equipment.year;
      equipmentWithYears++;
      
      // Total value
      if (equipment.listing?.price.asking) {
        stats.totalValue += equipment.listing.price.asking;
      }
    }

    if (equipmentWithYears > 0) {
      stats.avgYear = Math.round(totalYears / equipmentWithYears);
    }

    return stats;
  }
}