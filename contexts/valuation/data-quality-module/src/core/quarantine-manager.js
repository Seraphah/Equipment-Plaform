import { randomUUID } from 'crypto';
import { EventEmitter } from 'events';

export class QuarantineManager extends EventEmitter {
  constructor(storageProvider) {
    super();
    this.storageProvider = storageProvider;
    this.quarantineRecords = new Map();
  }

  /**
   * @param {Object} record
   * @param {string} reason
   * @param {import('../types/index.js').ValidationIssue[]} issues
   * @returns {Promise<import('../types/index.js').QuarantineRecord>}
   */
  async quarantine(record, reason, issues = []) {
    const quarantineId = randomUUID();
    const quarantineRecord = {
      id: quarantineId,
      data: record,
      reason,
      issues,
      suggestions: this.generateRepairSuggestions(record, issues),
      quarantinedAt: new Date(),
      tenantId: record.tenantId
    };

    this.quarantineRecords.set(quarantineId, quarantineRecord);
    
    await this.storageProvider.save(
      `quarantine/${record.tenantId}/${quarantineId}.json`,
      JSON.stringify(quarantineRecord)
    );

    this.emit('equipment:quarantined', {
      quarantineId,
      reason,
      tenantId: record.tenantId,
      equipmentType: record.type
    });

    return quarantineRecord;
  }

  async release(quarantineId, repairedData) {
    const record = this.quarantineRecords.get(quarantineId);
    if (!record) {
      throw new Error(`Quarantine record ${quarantineId} not found`);
    }

    this.quarantineRecords.delete(quarantineId);
    
    await this.storageProvider.delete(
      `quarantine/${record.tenantId}/${quarantineId}.json`
    );

    this.emit('equipment:released', {
      quarantineId,
      tenantId: record.tenantId,
      originalData: record.data,
      repairedData
    });

    return repairedData;
  }

  async getQuarantinedRecords(tenantId, filters = {}) {
    const records = [];
    
    for (const record of this.quarantineRecords.values()) {
      if (record.tenantId === tenantId) {
        if (this.matchesFilters(record, filters)) {
          records.push(record);
        }
      }
    }

    return records.sort((a, b) => b.quarantinedAt - a.quarantinedAt);
  }

  matchesFilters(record, filters) {
    if (filters.reason && record.reason !== filters.reason) return false;
    if (filters.severity) {
      const hasSeverity = record.issues.some(issue => issue.severity === filters.severity);
      if (!hasSeverity) return false;
    }
    if (filters.dateFrom && record.quarantinedAt < filters.dateFrom) return false;
    if (filters.dateTo && record.quarantinedAt > filters.dateTo) return false;
    
    return true;
  }

  generateRepairSuggestions(record, issues) {
    const suggestions = [];

    for (const issue of issues) {
      const suggestion = this.generateSuggestionForIssue(record, issue);
      if (suggestion) {
        suggestions.push(suggestion);
      }
    }

    suggestions.push(...this.generateAutoRepairSuggestions(record));

    return suggestions;
  }

  generateSuggestionForIssue(record, issue) {
    const suggestionRules = {
      FIELD_REQUIRED: (field) => {
        if (field === 'location' && record.gpsCoordinates) {
          return {
            field: 'location',
            suggestion: 'Use GPS coordinates to determine location',
            proposedValue: 'Reverse geocode from GPS',
            confidence: 0.9
          };
        }
        if (field === 'year' && record.model) {
          return {
            field: 'year',
            suggestion: 'Estimate year from model information',
            proposedValue: null,
            confidence: 0.5
          };
        }
      },
      INVALID_YEAR: () => ({
        field: 'year',
        suggestion: 'Check for data entry error (transposed digits)',
        proposedValue: this.fixTransposedYear(record.year),
        confidence: 0.7
      }),
      INVALID_HOURS: () => {
        if (record.hours < 0) {
          return {
            field: 'hours',
            suggestion: 'Convert negative value to positive',
            proposedValue: Math.abs(record.hours),
            confidence: 0.95
          };
        }
      },
      SUSPICIOUS_HOURS: () => ({
        field: 'hours',
        suggestion: 'Verify hours with seller or check meter reading',
        proposedValue: null,
        confidence: 0.3
      })
    };

    const rule = suggestionRules[issue.code];
    return rule ? rule(issue.field) : null;
  }

  generateAutoRepairSuggestions(record) {
    const suggestions = [];

    if (record.make && typeof record.make === 'string') {
      const standardizedMake = this.standardizeMake(record.make);
      if (standardizedMake !== record.make) {
        suggestions.push({
          field: 'make',
          suggestion: 'Standardize manufacturer name',
          proposedValue: standardizedMake,
          confidence: 0.85
        });
      }
    }

    if (record.serialNumber && record.serialNumber.includes(' ')) {
      suggestions.push({
        field: 'serialNumber',
        suggestion: 'Remove spaces from serial number',
        proposedValue: record.serialNumber.replace(/\s/g, ''),
        confidence: 0.9
      });
    }

    if (record.price && record.price.toString().length > 7) {
      suggestions.push({
        field: 'price',
        suggestion: 'Check if price includes cents as whole number',
        proposedValue: record.price / 100,
        confidence: 0.6
      });
    }

    return suggestions;
  }

  standardizeMake(make) {
    const standardizations = {
      'CAT': 'CATERPILLAR',
      'CAT.': 'CATERPILLAR',
      'JD': 'JOHN DEERE',
      'J.D.': 'JOHN DEERE',
      'KOMATSU LTD': 'KOMATSU',
      'KOMATSU LTD.': 'KOMATSU',
      'CASE IH': 'CASE',
      'JCB': 'JCB',
      'J.C.B.': 'JCB'
    };

    const upperMake = make.toUpperCase().trim();
    return standardizations[upperMake] || upperMake;
  }

  fixTransposedYear(year) {
    const yearStr = year.toString();
    if (yearStr.length === 4) {
      const transposed = yearStr[0] + yearStr[1] + yearStr[3] + yearStr[2];
      const transposedYear = parseInt(transposed);
      const currentYear = new Date().getFullYear();
      
      if (transposedYear >= 1950 && transposedYear <= currentYear + 1) {
        return transposedYear;
      }
    }
    return null;
  }

  async autoRepair(quarantineId, confidence = 0.8) {
    const record = this.quarantineRecords.get(quarantineId);
    if (!record) {
      throw new Error(`Quarantine record ${quarantineId} not found`);
    }

    const repairedData = { ...record.data };
    const appliedRepairs = [];

    for (const suggestion of record.suggestions) {
      if (suggestion.confidence >= confidence && suggestion.proposedValue !== null) {
        repairedData[suggestion.field] = suggestion.proposedValue;
        appliedRepairs.push(suggestion);
      }
    }

    if (appliedRepairs.length > 0) {
      this.emit('equipment:auto-repaired', {
        quarantineId,
        appliedRepairs,
        tenantId: record.tenantId
      });

      return {
        repairedData,
        appliedRepairs
      };
    }

    return null;
  }
}