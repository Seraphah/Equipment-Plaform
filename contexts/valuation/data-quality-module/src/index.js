import { CompletenessChecker } from './core/completeness-checker.js';
import { DataNormalizer } from './core/normalizer.js';
import { DuplicateDetector } from './core/duplicate-detector.js';
import { QuarantineManager } from './core/quarantine-manager.js';
import { EventEmitter } from 'events';

export * from './types/index.js';

export class DataQualityModule extends EventEmitter {
  constructor({ equipmentSchema, equipmentRepository, storageProvider }) {
    super();
    this.completenessChecker = new CompletenessChecker(equipmentSchema);
    this.normalizer = new DataNormalizer();
    this.duplicateDetector = new DuplicateDetector(equipmentRepository);
    this.quarantineManager = new QuarantineManager(storageProvider);
    
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.quarantineManager.on('equipment:quarantined', (event) => {
      this.emit('dataQuality:quarantined', event);
    });

    this.quarantineManager.on('equipment:released', (event) => {
      this.emit('dataQuality:released', event);
    });

    this.quarantineManager.on('equipment:auto-repaired', (event) => {
      this.emit('dataQuality:autoRepaired', event);
    });
  }

  /**
   * Complete data quality validation pipeline
   * @param {Object} equipment
   * @param {Object} options
   * @returns {Promise<Object>}
   */
  async validateAndProcess(equipment, options = {}) {
    const results = {
      equipment,
      validation: null,
      normalization: null,
      duplicates: [],
      quarantined: false,
      metrics: null
    };

    const validation = this.completenessChecker.validateCompleteness(
      equipment, 
      equipment.category || 'default'
    );
    results.validation = validation;

    if (!validation.isValid && options.quarantineOnError !== false) {
      const quarantineRecord = await this.quarantineManager.quarantine(
        equipment,
        'Failed validation',
        validation.issues
      );
      results.quarantined = true;
      results.quarantineId = quarantineRecord.id;
      return results;
    }

    const normalized = this.normalizer.normalizeData(equipment, options);
    results.normalization = normalized;
    results.equipment = normalized.normalized;

    const duplicates = await this.duplicateDetector.detectDuplicates(
      results.equipment
    );
    results.duplicates = duplicates;

    if (duplicates.length > 0 && duplicates[0].confidence > 0.9) {
      if (options.quarantineOnDuplicate) {
        const quarantineRecord = await this.quarantineManager.quarantine(
          results.equipment,
          'Duplicate detected',
          [{
            severity: 'error',
            field: 'equipment',
            message: `Duplicate of equipment ${duplicates[0].equipmentId}`,
            code: 'DUPLICATE_FOUND'
          }]
        );
        results.quarantined = true;
        results.quarantineId = quarantineRecord.id;
      }
    }

    results.metrics = this.calculateQualityMetrics(
      results.equipment,
      validation,
      duplicates
    );

    return results;
  }

  /**
   * Validate completeness only
   * @param {Object} equipment
   * @returns {import('./types/index.js').ValidationResult}
   */
  validateCompleteness(equipment) {
    return this.completenessChecker.validateCompleteness(
      equipment,
      equipment.category || 'default'
    );
  }

  /**
   * Normalize data only
   * @param {Object} record
   * @param {Object} options
   * @returns {import('./types/index.js').NormalizedData}
   */
  normalizeData(record, options = {}) {
    return this.normalizer.normalizeData(record, options);
  }

  /**
   * Detect duplicates only
   * @param {Object} equipment
   * @returns {Promise<import('./types/index.js').DuplicateMatch[]>}
   */
  async detectDuplicates(equipment) {
    return await this.duplicateDetector.detectDuplicates(equipment);
  }

  /**
   * Quarantine a record
   * @param {Object} record
   * @param {string} reason
   * @param {import('./types/index.js').ValidationIssue[]} issues
   * @returns {Promise<import('./types/index.js').QuarantineRecord>}
   */
  async quarantine(record, reason, issues = []) {
    return await this.quarantineManager.quarantine(record, reason, issues);
  }

  /**
   * Release from quarantine
   * @param {string} quarantineId
   * @param {Object} repairedData
   * @returns {Promise<Object>}
   */
  async releaseFromQuarantine(quarantineId, repairedData) {
    return await this.quarantineManager.release(quarantineId, repairedData);
  }

  /**
   * Get quarantined records
   * @param {string} tenantId
   * @param {Object} filters
   * @returns {Promise<import('./types/index.js').QuarantineRecord[]>}
   */
  async getQuarantinedRecords(tenantId, filters = {}) {
    return await this.quarantineManager.getQuarantinedRecords(tenantId, filters);
  }

  /**
   * Attempt auto-repair
   * @param {string} quarantineId
   * @param {number} minConfidence
   * @returns {Promise<Object|null>}
   */
  async autoRepair(quarantineId, minConfidence = 0.8) {
    return await this.quarantineManager.autoRepair(quarantineId, minConfidence);
  }

  /**
   * Calculate quality metrics
   * @param {Object} equipment
   * @param {import('./types/index.js').ValidationResult} validation
   * @param {import('./types/index.js').DuplicateMatch[]} duplicates
   * @returns {import('./types/index.js').QualityMetrics}
   */
  calculateQualityMetrics(equipment, validation, duplicates = []) {
    const completeness = validation.score;
    
    const accuracy = validation.issues.filter(i => i.severity === 'error').length === 0 ? 100 : 
                    Math.max(0, 100 - (validation.issues.filter(i => i.severity === 'error').length * 20));
    
    const consistency = validation.issues.filter(i => i.severity === 'warning').length === 0 ? 100 :
                       Math.max(0, 100 - (validation.issues.filter(i => i.severity === 'warning').length * 10));
    
    const uniqueness = duplicates.length === 0 ? 100 :
                      duplicates[0] ? Math.max(0, 100 - (duplicates[0].confidence * 100)) : 100;
    
    const overall = Math.round((completeness + accuracy + consistency + uniqueness) / 4);

    return {
      completeness,
      accuracy,
      consistency,
      uniqueness,
      overall
    };
  }

  /**
   * Suggest repairs for a record
   * @param {Object} record
   * @param {import('./types/index.js').ValidationIssue[]} issues
   * @returns {import('./types/index.js').RepairSuggestion[]}
   */
  suggestRepairs(record, issues) {
    return this.quarantineManager.generateRepairSuggestions(record, issues);
  }
}