export interface Equipment {
  equipmentId: string;
  tenantId: string;
  
  // Basic Information
  make: string;
  model: string;
  year: number;
  category: EquipmentCategory;
  subCategory?: string;
  
  // Identification
  serialNumber?: string;
  vin?: string;
  stockNumber?: string;
  
  // Condition & Usage
  condition: EquipmentCondition;
  hours?: number;
  mileage?: number;
  
  // Location
  location: {
    country: string;
    region: string; // State/Province
    city: string;
    postalCode?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  
  // Specifications (from Spec Dictionary)
  specifications: EquipmentSpecs;
  
  // Media
  media: {
    primaryPhoto?: string; // Storage key
    photos: string[];
    videos: string[];
    documents: string[];
  };
  
  // Ownership & Legal
  ownership: {
    ownerId: string;
    ownerType: 'individual' | 'dealer' | 'rental' | 'fleet';
    titleStatus: 'clear' | 'lien' | 'salvage' | 'flood' | 'unknown';
    liens?: LienInfo[];
  };
  
  // Maintenance
  maintenance?: {
    lastService?: string; // ISO date
    nextService?: string; // ISO date
    serviceRecords: ServiceRecord[];
    warrantyInfo?: WarrantyInfo;
  };
  
  // Marketplace
  listing?: {
    status: 'draft' | 'active' | 'sold' | 'removed';
    price: {
      asking: number;
      currency: string;
      negotiable: boolean;
    };
    description: string;
    highlights: string[];
    publishedAt?: string;
    expiresAt?: string;
  };
  
  // System
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  version: number;
}

export type EquipmentCategory = 
  | 'excavator'
  | 'dozer'
  | 'loader'
  | 'crane'
  | 'truck'
  | 'grader'
  | 'compactor'
  | 'forklift'
  | 'generator'
  | 'attachment';

export type EquipmentCondition = 
  | 'excellent'
  | 'good'
  | 'fair'
  | 'poor'
  | 'parts_only'
  | 'unknown';

export interface EquipmentSpecs {
  // Engine
  engine?: {
    manufacturer: string;
    model: string;
    power: string; // HP or kW
    displacement: string; // L or cc
    fuelType: 'diesel' | 'gasoline' | 'electric' | 'hybrid';
    emissions: string; // Tier 3, Tier 4, etc.
  };
  
  // Physical Dimensions
  dimensions?: {
    operatingWeight: string; // kg or lbs
    length: string;
    width: string;
    height: string;
    groundClearance?: string;
  };
  
  // Performance
  performance?: {
    maxSpeed?: string;
    liftCapacity?: string;
    reachHeight?: string;
    digDepth?: string;
    bucketCapacity?: string;
  };
  
  // Hydraulics
  hydraulics?: {
    systemPressure: string;
    flowRate: string;
    tankCapacity: string;
  };
  
  // Cab & Comfort
  cab?: {
    type: 'open' | 'enclosed' | 'rops' | 'fops';
    airConditioning: boolean;
    heating: boolean;
    suspension: boolean;
  };
  
  // Technology
  technology?: {
    gps: boolean;
    telematics: boolean;
    gradeControl: boolean;
    backupCamera: boolean;
    display: string;
  };
  
  // Attachments
  attachments?: {
    included: string[];
    compatible: string[];
    quickCoupler: boolean;
  };
  
  // Custom fields for specific categories
  custom?: Record<string, any>;
}

export interface LienInfo {
  lienHolder: string;
  amount?: number;
  currency?: string;
  filedDate: string;
  jurisdiction: string;
  status: 'active' | 'released' | 'expired';
}

export interface ServiceRecord {
  serviceId: string;
  date: string;
  type: 'maintenance' | 'repair' | 'inspection';
  description: string;
  cost?: number;
  currency?: string;
  serviceProvider: string;
  parts?: string[];
  attachments?: string[]; // Document storage keys
}

export interface WarrantyInfo {
  type: 'manufacturer' | 'extended' | 'dealer';
  provider: string;
  startDate: string;
  endDate: string;
  coverage: string;
  transferable: boolean;
}

export interface SpecDictionary {
  getSpecs(category: EquipmentCategory, make: string, model: string, year: number): EquipmentSpecs | null;
  addSpecs(category: EquipmentCategory, make: string, model: string, year: number, specs: EquipmentSpecs): void;
  searchSpecs(query: SpecSearchQuery): SpecSearchResult[];
  getMakeModels(category: EquipmentCategory): MakeModelInfo[];
  validateSpecs(specs: EquipmentSpecs, category: EquipmentCategory): ValidationResult;
}

export interface SpecSearchQuery {
  category?: EquipmentCategory;
  make?: string;
  model?: string;
  yearRange?: { min: number; max: number };
  powerRange?: { min: number; max: number };
  weightRange?: { min: number; max: number };
  features?: string[];
}

export interface SpecSearchResult {
  category: EquipmentCategory;
  make: string;
  model: string;
  year: number;
  specs: EquipmentSpecs;
  score: number; // Relevance score
}

export interface MakeModelInfo {
  make: string;
  models: {
    model: string;
    yearRange: { min: number; max: number };
    variants?: string[];
  }[];
}

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  warnings?: string[];
}

export interface EquipmentRepository {
  create(equipment: Omit<Equipment, 'equipmentId' | 'createdAt' | 'updatedAt' | 'version'>): Promise<Equipment>;
  update(equipmentId: string, updates: Partial<Equipment>): Promise<Equipment>;
  findById(equipmentId: string, tenantId: string): Promise<Equipment | null>;
  findBySerialNumber(serialNumber: string, tenantId: string): Promise<Equipment | null>;
  search(query: EquipmentSearchQuery): Promise<EquipmentSearchResult>;
  delete(equipmentId: string, tenantId: string): Promise<void>;
  bulkImport(equipment: Equipment[], tenantId: string): Promise<BulkImportResult>;
}

export interface EquipmentSearchQuery {
  tenantId: string;
  category?: EquipmentCategory;
  make?: string;
  model?: string;
  yearRange?: { min: number; max: number };
  priceRange?: { min: number; max: number };
  location?: {
    country?: string;
    region?: string;
    radius?: number; // km
    coordinates?: { latitude: number; longitude: number };
  };
  condition?: EquipmentCondition[];
  features?: string[];
  sortBy?: 'price' | 'year' | 'hours' | 'distance' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface EquipmentSearchResult {
  equipment: Equipment[];
  totalCount: number;
  facets: {
    categories: { category: EquipmentCategory; count: number }[];
    makes: { make: string; count: number }[];
    conditions: { condition: EquipmentCondition; count: number }[];
    priceRanges: { range: string; count: number }[];
  };
}

export interface BulkImportResult {
  imported: number;
  failed: number;
  errors: { row: number; error: string }[];
}