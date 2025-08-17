import {
  SpecDictionary,
  EquipmentCategory,
  EquipmentSpecs,
  SpecSearchQuery,
  SpecSearchResult,
  MakeModelInfo,
  ValidationResult
} from '../types.js';

export class EquipmentSpecDictionary implements SpecDictionary {
  private specs = new Map<string, EquipmentSpecs>();
  private makeModels = new Map<EquipmentCategory, Map<string, Set<string>>>();

  constructor() {
    this.initializeDefaultSpecs();
  }

  private initializeDefaultSpecs(): void {
    // Caterpillar 320D Excavator
    this.addSpecs('excavator', 'Caterpillar', '320D', 2018, {
      engine: {
        manufacturer: 'Caterpillar',
        model: 'C4.4 ACERT',
        power: '110 kW (147 hp)',
        displacement: '4.4 L',
        fuelType: 'diesel',
        emissions: 'Tier 4 Final'
      },
      dimensions: {
        operatingWeight: '20,500 kg',
        length: '9.68 m',
        width: '2.99 m',
        height: '3.15 m'
      },
      performance: {
        digDepth: '6.71 m',
        reachHeight: '9.88 m',
        bucketCapacity: '1.2 m³'
      },
      hydraulics: {
        systemPressure: '35,000 kPa',
        flowRate: '246 L/min',
        tankCapacity: '315 L'
      },
      cab: {
        type: 'enclosed',
        airConditioning: true,
        heating: true,
        suspension: true
      },
      technology: {
        gps: false,
        telematics: true,
        gradeControl: false,
        backupCamera: true,
        display: '7-inch LCD'
      }
    });

    // John Deere 850K Dozer
    this.addSpecs('dozer', 'John Deere', '850K', 2019, {
      engine: {
        manufacturer: 'John Deere',
        model: 'PowerTech PSS 6.8L',
        power: '150 kW (201 hp)',
        displacement: '6.8 L',
        fuelType: 'diesel',
        emissions: 'Tier 4 Final'
      },
      dimensions: {
        operatingWeight: '21,800 kg',
        length: '6.22 m',
        width: '3.96 m',
        height: '3.35 m'
      },
      performance: {
        maxSpeed: '11.3 km/h',
        liftCapacity: '4,536 kg'
      },
      cab: {
        type: 'enclosed',
        airConditioning: true,
        heating: true,
        suspension: true
      },
      technology: {
        gps: true,
        telematics: true,
        gradeControl: true,
        backupCamera: true,
        display: '10-inch touchscreen'
      }
    });

    // Komatsu PC200 Excavator
    this.addSpecs('excavator', 'Komatsu', 'PC200', 2020, {
      engine: {
        manufacturer: 'Komatsu',
        model: 'SAA4D107E-3',
        power: '110 kW (147 hp)',
        displacement: '4.0 L',
        fuelType: 'diesel',
        emissions: 'Tier 4 Final'
      },
      dimensions: {
        operatingWeight: '20,100 kg',
        length: '9.43 m',
        width: '2.99 m',
        height: '3.09 m'
      },
      performance: {
        digDepth: '6.52 m',
        reachHeight: '9.74 m',
        bucketCapacity: '0.93 m³'
      },
      hydraulics: {
        systemPressure: '34,300 kPa',
        flowRate: '239 L/min',
        tankCapacity: '330 L'
      }
    });
  }

  private generateKey(category: EquipmentCategory, make: string, model: string, year: number): string {
    return `${category}:${make.toLowerCase()}:${model.toLowerCase()}:${year}`;
  }

  getSpecs(
    category: EquipmentCategory,
    make: string,
    model: string,
    year: number
  ): EquipmentSpecs | null {
    const key = this.generateKey(category, make, model, year);
    return this.specs.get(key) || null;
  }

  addSpecs(
    category: EquipmentCategory,
    make: string,
    model: string,
    year: number,
    specs: EquipmentSpecs
  ): void {
    const key = this.generateKey(category, make, model, year);
    this.specs.set(key, specs);

    // Update make/model index
    if (!this.makeModels.has(category)) {
      this.makeModels.set(category, new Map());
    }
    
    const categoryMap = this.makeModels.get(category)!;
    if (!categoryMap.has(make.toLowerCase())) {
      categoryMap.set(make.toLowerCase(), new Set());
    }
    
    categoryMap.get(make.toLowerCase())!.add(model.toLowerCase());
  }

  searchSpecs(query: SpecSearchQuery): SpecSearchResult[] {
    const results: SpecSearchResult[] = [];

    for (const [key, specs] of this.specs.entries()) {
      const [category, make, model, yearStr] = key.split(':');
      const year = parseInt(yearStr);

      // Apply filters
      if (query.category && category !== query.category) continue;
      if (query.make && make !== query.make.toLowerCase()) continue;
      if (query.model && model !== query.model.toLowerCase()) continue;
      
      if (query.yearRange) {
        if (year < query.yearRange.min || year > query.yearRange.max) continue;
      }

      // Power range filter
      if (query.powerRange && specs.engine?.power) {
        const power = this.extractNumericValue(specs.engine.power);
        if (power && (power < query.powerRange.min || power > query.powerRange.max)) {
          continue;
        }
      }

      // Weight range filter
      if (query.weightRange && specs.dimensions?.operatingWeight) {
        const weight = this.extractNumericValue(specs.dimensions.operatingWeight);
        if (weight && (weight < query.weightRange.min || weight > query.weightRange.max)) {
          continue;
        }
      }

      // Features filter
      if (query.features?.length) {
        const hasAllFeatures = query.features.every(feature => 
          this.hasFeature(specs, feature)
        );
        if (!hasAllFeatures) continue;
      }

      // Calculate relevance score
      let score = 1.0;
      if (query.make && make === query.make.toLowerCase()) score += 0.2;
      if (query.model && model === query.model.toLowerCase()) score += 0.3;

      results.push({
        category: category as EquipmentCategory,
        make: this.capitalizeWords(make),
        model: this.capitalizeWords(model),
        year,
        specs,
        score
      });
    }

    // Sort by relevance score
    results.sort((a, b) => b.score - a.score);

    return results;
  }

  getMakeModels(category: EquipmentCategory): MakeModelInfo[] {
    const categoryMap = this.makeModels.get(category);
    if (!categoryMap) return [];

    const makeModels: MakeModelInfo[] = [];

    for (const [make, modelSet] of categoryMap.entries()) {
      const models = Array.from(modelSet).map(model => {
        // Find year range for this make/model
        const years = this.getYearsForMakeModel(category, make, model);
        
        return {
          model: this.capitalizeWords(model),
          yearRange: {
            min: Math.min(...years),
            max: Math.max(...years)
          }
        };
      });

      makeModels.push({
        make: this.capitalizeWords(make),
        models
      });
    }

    return makeModels.sort((a, b) => a.make.localeCompare(b.make));
  }

  validateSpecs(specs: EquipmentSpecs, category: EquipmentCategory): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate engine specs
    if (specs.engine) {
      if (!specs.engine.manufacturer) {
        errors.push('Engine manufacturer is required');
      }
      
      if (!specs.engine.power) {
        warnings.push('Engine power not specified');
      }
      
      if (specs.engine.fuelType && 
          !['diesel', 'gasoline', 'electric', 'hybrid'].includes(specs.engine.fuelType)) {
        errors.push('Invalid fuel type');
      }
    }

    // Validate dimensions
    if (specs.dimensions) {
      if (!specs.dimensions.operatingWeight) {
        warnings.push('Operating weight not specified');
      }
    }

    // Category-specific validations
    switch (category) {
      case 'excavator':
        if (!specs.performance?.digDepth) {
          warnings.push('Dig depth not specified for excavator');
        }
        if (!specs.performance?.bucketCapacity) {
          warnings.push('Bucket capacity not specified for excavator');
        }
        break;
        
      case 'crane':
        if (!specs.performance?.liftCapacity) {
          errors.push('Lift capacity is required for cranes');
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  // Helper methods

  private extractNumericValue(value: string): number | null {
    const match = value.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : null;
  }

  private hasFeature(specs: EquipmentSpecs, feature: string): boolean {
    const featureLower = feature.toLowerCase();
    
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
    
    return false;
  }

  private capitalizeWords(str: string): string {
    return str.split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }

  private getYearsForMakeModel(category: EquipmentCategory, make: string, model: string): number[] {
    const years: number[] = [];
    
    for (const key of this.specs.keys()) {
      const [cat, mk, mdl, yearStr] = key.split(':');
      if (cat === category && mk === make && mdl === model) {
        years.push(parseInt(yearStr));
      }
    }
    
    return years;
  }

  /**
   * Export specs to JSON for backup/migration
   */
  exportSpecs(): Record<string, EquipmentSpecs> {
    return Object.fromEntries(this.specs.entries());
  }

  /**
   * Import specs from JSON
   */
  importSpecs(data: Record<string, EquipmentSpecs>): void {
    for (const [key, specs] of Object.entries(data)) {
      const [category, make, model, yearStr] = key.split(':');
      this.addSpecs(
        category as EquipmentCategory,
        make,
        model,
        parseInt(yearStr),
        specs
      );
    }
  }

  /**
   * Get statistics about the spec dictionary
   */
  getStats(): {
    totalSpecs: number;
    categoryCounts: Record<EquipmentCategory, number>;
    makesCounts: Record<string, number>;
  } {
    const categoryCounts: Record<string, number> = {};
    const makesCounts: Record<string, number> = {};
    
    for (const key of this.specs.keys()) {
      const [category, make] = key.split(':');
      
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
      makesCounts[make] = (makesCounts[make] || 0) + 1;
    }
    
    return {
      totalSpecs: this.specs.size,
      categoryCounts: categoryCounts as Record<EquipmentCategory, number>,
      makesCounts
    };
  }
}