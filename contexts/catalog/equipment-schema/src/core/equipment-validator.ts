import { z } from 'zod';
import { Equipment, EquipmentCategory, EquipmentCondition, ValidationResult } from '../types.js';

// Zod schemas for validation
const LocationSchema = z.object({
  country: z.string().min(1),
  region: z.string().min(1),
  city: z.string().min(1),
  postalCode: z.string().optional(),
  coordinates: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180)
  }).optional()
});

const EngineSchema = z.object({
  manufacturer: z.string().min(1),
  model: z.string().min(1),
  power: z.string(),
  displacement: z.string(),
  fuelType: z.enum(['diesel', 'gasoline', 'electric', 'hybrid']),
  emissions: z.string()
}).partial();

const DimensionsSchema = z.object({
  operatingWeight: z.string(),
  length: z.string(),
  width: z.string(),
  height: z.string(),
  groundClearance: z.string()
}).partial();

const PerformanceSchema = z.object({
  maxSpeed: z.string(),
  liftCapacity: z.string(),
  reachHeight: z.string(),
  digDepth: z.string(),
  bucketCapacity: z.string()
}).partial();

const HydraulicsSchema = z.object({
  systemPressure: z.string(),
  flowRate: z.string(),
  tankCapacity: z.string()
}).partial();

const CabSchema = z.object({
  type: z.enum(['open', 'enclosed', 'rops', 'fops']),
  airConditioning: z.boolean(),
  heating: z.boolean(),
  suspension: z.boolean()
}).partial();

const TechnologySchema = z.object({
  gps: z.boolean(),
  telematics: z.boolean(),
  gradeControl: z.boolean(),
  backupCamera: z.boolean(),
  display: z.string()
}).partial();

const AttachmentsSchema = z.object({
  included: z.array(z.string()),
  compatible: z.array(z.string()),
  quickCoupler: z.boolean()
}).partial();

const SpecsSchema = z.object({
  engine: EngineSchema.optional(),
  dimensions: DimensionsSchema.optional(),
  performance: PerformanceSchema.optional(),
  hydraulics: HydraulicsSchema.optional(),
  cab: CabSchema.optional(),
  technology: TechnologySchema.optional(),
  attachments: AttachmentsSchema.optional(),
  custom: z.record(z.any()).optional()
});

const MediaSchema = z.object({
  primaryPhoto: z.string().optional(),
  photos: z.array(z.string()),
  videos: z.array(z.string()),
  documents: z.array(z.string())
});

const LienSchema = z.object({
  lienHolder: z.string().min(1),
  amount: z.number().positive().optional(),
  currency: z.string().optional(),
  filedDate: z.string(),
  jurisdiction: z.string().min(1),
  status: z.enum(['active', 'released', 'expired'])
});

const OwnershipSchema = z.object({
  ownerId: z.string().min(1),
  ownerType: z.enum(['individual', 'dealer', 'rental', 'fleet']),
  titleStatus: z.enum(['clear', 'lien', 'salvage', 'flood', 'unknown']),
  liens: z.array(LienSchema).optional()
});

const ServiceRecordSchema = z.object({
  serviceId: z.string().min(1),
  date: z.string(),
  type: z.enum(['maintenance', 'repair', 'inspection']),
  description: z.string().min(1),
  cost: z.number().positive().optional(),
  currency: z.string().optional(),
  serviceProvider: z.string().min(1),
  parts: z.array(z.string()).optional(),
  attachments: z.array(z.string()).optional()
});

const WarrantySchema = z.object({
  type: z.enum(['manufacturer', 'extended', 'dealer']),
  provider: z.string().min(1),
  startDate: z.string(),
  endDate: z.string(),
  coverage: z.string().min(1),
  transferable: z.boolean()
});

const MaintenanceSchema = z.object({
  lastService: z.string().optional(),
  nextService: z.string().optional(),
  serviceRecords: z.array(ServiceRecordSchema),
  warrantyInfo: WarrantySchema.optional()
}).optional();

const ListingSchema = z.object({
  status: z.enum(['draft', 'active', 'sold', 'removed']),
  price: z.object({
    asking: z.number().positive(),
    currency: z.string().min(1),
    negotiable: z.boolean()
  }),
  description: z.string().min(10),
  highlights: z.array(z.string()),
  publishedAt: z.string().optional(),
  expiresAt: z.string().optional()
}).optional();

const EquipmentSchema = z.object({
  equipmentId: z.string().min(1),
  tenantId: z.string().min(1),
  
  // Basic Information
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  category: z.enum([
    'excavator', 'dozer', 'loader', 'crane', 'truck', 
    'grader', 'compactor', 'forklift', 'generator', 'attachment'
  ]),
  subCategory: z.string().optional(),
  
  // Identification
  serialNumber: z.string().optional(),
  vin: z.string().optional(),
  stockNumber: z.string().optional(),
  
  // Condition & Usage
  condition: z.enum(['excellent', 'good', 'fair', 'poor', 'parts_only', 'unknown']),
  hours: z.number().nonnegative().optional(),
  mileage: z.number().nonnegative().optional(),
  
  // Location
  location: LocationSchema,
  
  // Specifications
  specifications: SpecsSchema,
  
  // Media
  media: MediaSchema,
  
  // Ownership & Legal
  ownership: OwnershipSchema,
  
  // Maintenance
  maintenance: MaintenanceSchema,
  
  // Marketplace
  listing: ListingSchema,
  
  // System
  createdAt: z.string(),
  updatedAt: z.string(),
  createdBy: z.string().min(1),
  version: z.number().int().nonnegative()
});

export class EquipmentValidator {
  /**
   * Validate complete equipment object
   */
  validateEquipment(equipment: Equipment): ValidationResult {
    try {
      EquipmentSchema.parse(equipment);
      
      // Additional business logic validations
      const businessValidation = this.validateBusinessRules(equipment);
      
      return {
        valid: businessValidation.valid,
        errors: businessValidation.errors,
        warnings: businessValidation.warnings
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          valid: false,
          errors: error.errors.map(err => `${err.path.join('.')}: ${err.message}`)
        };
      }
      
      return {
        valid: false,
        errors: [`Validation error: ${error}`]
      };
    }
  }

  /**
   * Validate business rules
   */
  private validateBusinessRules(equipment: Equipment): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Year validation
    const currentYear = new Date().getFullYear();
    if (equipment.year > currentYear) {
      errors.push(`Year cannot be in the future: ${equipment.year}`);
    }
    
    if (equipment.year < 1950) {
      warnings.push(`Very old equipment year: ${equipment.year}`);
    }

    // Hours vs age validation
    if (equipment.hours !== undefined) {
      const age = currentYear - equipment.year;
      const expectedMaxHours = age * 2000; // Rough estimate: 2000 hours/year
      
      if (equipment.hours > expectedMaxHours * 2) {
        warnings.push(`High hours for equipment age: ${equipment.hours} hours on ${age} year old equipment`);
      }
    }

    // Condition vs hours validation
    if (equipment.hours !== undefined && equipment.condition) {
      if (equipment.condition === 'excellent' && equipment.hours > 5000) {
        warnings.push('Excellent condition with high hours may need verification');
      }
      
      if (equipment.condition === 'poor' && equipment.hours < 1000) {
        warnings.push('Poor condition with low hours is unusual');
      }
    }

    // Listing validation
    if (equipment.listing) {
      if (equipment.listing.status === 'active') {
        if (!equipment.listing.publishedAt) {
          errors.push('Active listings must have publishedAt date');
        }
        
        if (equipment.listing.price.asking <= 0) {
          errors.push('Active listings must have valid asking price');
        }
        
        if (equipment.listing.description.length < 20) {
          warnings.push('Short description may reduce listing effectiveness');
        }
      }
      
      if (equipment.listing.expiresAt) {
        const expiryDate = new Date(equipment.listing.expiresAt);
        if (expiryDate <= new Date()) {
          warnings.push('Listing has expired');
        }
      }
    }

    // Media validation
    if (equipment.media.photos.length === 0 && equipment.listing?.status === 'active') {
      warnings.push('Active listings should have at least one photo');
    }

    // Ownership validation
    if (equipment.ownership.titleStatus === 'lien' && !equipment.ownership.liens?.length) {
      errors.push('Equipment with lien title status must have lien information');
    }

    // Location validation
    if (equipment.location.coordinates) {
      const { latitude, longitude } = equipment.location.coordinates;
      
      // Basic coordinate validation
      if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
        errors.push('Invalid coordinates');
      }
    }

    // Category-specific validations
    this.validateCategorySpecific(equipment, errors, warnings);

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Category-specific validations
   */
  private validateCategorySpecific(
    equipment: Equipment,
    errors: string[],
    warnings: string[]
  ): void {
    const specs = equipment.specifications;
    
    switch (equipment.category) {
      case 'excavator':
        if (!specs.performance?.digDepth) {
          warnings.push('Excavators should specify dig depth');
        }
        if (!specs.performance?.bucketCapacity) {
          warnings.push('Excavators should specify bucket capacity');
        }
        if (!specs.hydraulics) {
          warnings.push('Excavators should have hydraulic specifications');
        }
        break;
        
      case 'crane':
        if (!specs.performance?.liftCapacity) {
          errors.push('Cranes must specify lift capacity');
        }
        if (!specs.performance?.reachHeight) {
          warnings.push('Cranes should specify reach height');
        }
        break;
        
      case 'truck':
        if (!specs.engine?.fuelType) {
          warnings.push('Trucks should specify fuel type');
        }
        if (equipment.mileage === undefined) {
          warnings.push('Trucks should specify mileage');
        }
        break;
        
      case 'generator':
        if (!specs.engine?.power) {
          errors.push('Generators must specify power output');
        }
        break;
    }
  }

  /**
   * Validate partial equipment updates
   */
  validatePartialUpdate(updates: Partial<Equipment>): ValidationResult {
    // Create a minimal equipment object for validation
    const baseEquipment: Equipment = {
      equipmentId: 'temp',
      tenantId: 'temp',
      make: 'temp',
      model: 'temp',
      year: 2020,
      category: 'excavator',
      condition: 'good',
      location: {
        country: 'temp',
        region: 'temp',
        city: 'temp'
      },
      specifications: {},
      media: {
        photos: [],
        videos: [],
        documents: []
      },
      ownership: {
        ownerId: 'temp',
        ownerType: 'individual',
        titleStatus: 'clear'
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: 'temp',
      version: 1
    };

    // Merge updates
    const merged = { ...baseEquipment, ...updates };
    
    // Validate the merged object
    return this.validateEquipment(merged);
  }
}