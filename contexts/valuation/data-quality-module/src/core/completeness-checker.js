import { DataQualitySeverity } from '../types/index.js';

export class CompletenessChecker {
  constructor(equipmentSchema) {
    this.equipmentSchema = equipmentSchema;
    this.requiredFieldsByCategory = this.buildRequiredFieldsMap();
  }

  buildRequiredFieldsMap() {
    return {
      excavator: ['make', 'model', 'year', 'serialNumber', 'hours', 'bucketSize', 'stickLength'],
      wheelLoader: ['make', 'model', 'year', 'serialNumber', 'hours', 'bucketCapacity'],
      dozer: ['make', 'model', 'year', 'serialNumber', 'hours', 'bladeWidth'],
      crane: ['make', 'model', 'year', 'serialNumber', 'hours', 'maxCapacity', 'boomLength'],
      default: ['make', 'model', 'year', 'serialNumber', 'hours']
    };
  }

  /**
   * @param {Object} equipment
   * @param {string} category
   * @returns {import('../types/index.js').ValidationResult}
   */
  validateCompleteness(equipment, category) {
    const issues = [];
    const requiredFields = this.requiredFieldsByCategory[category] || this.requiredFieldsByCategory.default;
    
    let missingCount = 0;
    let totalFields = requiredFields.length;

    for (const field of requiredFields) {
      if (!equipment[field] || equipment[field] === '') {
        missingCount++;
        issues.push({
          severity: DataQualitySeverity.ERROR,
          field,
          message: `Required field '${field}' is missing`,
          code: 'FIELD_REQUIRED'
        });
      }
    }

    const businessRules = this.checkBusinessRules(equipment, category);
    issues.push(...businessRules.issues);

    const optionalFields = this.checkOptionalFields(equipment, category);
    if (optionalFields.missingCount > 0) {
      issues.push({
        severity: DataQualitySeverity.WARNING,
        field: 'optional',
        message: `${optionalFields.missingCount} optional fields are missing`,
        code: 'OPTIONAL_FIELDS_MISSING'
      });
    }

    const score = Math.round(((totalFields - missingCount) / totalFields) * 100);
    
    return {
      isValid: missingCount === 0,
      score,
      issues,
      suggestions: this.generateSuggestions(equipment, issues)
    };
  }

  checkBusinessRules(equipment, category) {
    const issues = [];

    if (equipment.year) {
      const currentYear = new Date().getFullYear();
      if (equipment.year > currentYear + 1) {
        issues.push({
          severity: DataQualitySeverity.ERROR,
          field: 'year',
          message: 'Year cannot be in the future',
          code: 'INVALID_YEAR'
        });
      }
      if (equipment.year < 1950) {
        issues.push({
          severity: DataQualitySeverity.WARNING,
          field: 'year',
          message: 'Year seems unusually old',
          code: 'SUSPICIOUS_YEAR'
        });
      }
    }

    if (equipment.hours !== undefined) {
      if (equipment.hours < 0) {
        issues.push({
          severity: DataQualitySeverity.ERROR,
          field: 'hours',
          message: 'Hours cannot be negative',
          code: 'INVALID_HOURS'
        });
      }
      
      const hoursPerYear = equipment.year ? 
        equipment.hours / (new Date().getFullYear() - equipment.year) : 0;
      
      if (hoursPerYear > 8760) {
        issues.push({
          severity: DataQualitySeverity.WARNING,
          field: 'hours',
          message: 'Hours per year exceeds possible maximum',
          code: 'SUSPICIOUS_HOURS'
        });
      }
    }

    if (category === 'excavator' && equipment.bucketSize) {
      if (equipment.bucketSize < 0.1 || equipment.bucketSize > 20) {
        issues.push({
          severity: DataQualitySeverity.WARNING,
          field: 'bucketSize',
          message: 'Bucket size seems unusual',
          code: 'UNUSUAL_BUCKET_SIZE'
        });
      }
    }

    return { issues };
  }

  checkOptionalFields(equipment, category) {
    const optionalFields = {
      excavator: ['trackPadWidth', 'auxHydraulics', 'thumbAttachment', 'quickCoupler'],
      wheelLoader: ['tireSize', 'transmission', 'auxHydraulics'],
      dozer: ['trackPadWidth', 'ripper', 'gpsReady'],
      crane: ['counterweight', 'hookBlock', 'loadChart'],
      default: ['location', 'condition', 'description']
    };

    const fields = optionalFields[category] || optionalFields.default;
    let missingCount = 0;

    for (const field of fields) {
      if (!equipment[field]) {
        missingCount++;
      }
    }

    return { missingCount, total: fields.length };
  }

  generateSuggestions(equipment, issues) {
    const suggestions = [];

    for (const issue of issues) {
      if (issue.code === 'FIELD_REQUIRED') {
        const suggestion = this.suggestFieldValue(equipment, issue.field);
        if (suggestion) {
          suggestions.push(suggestion);
        }
      }
    }

    return suggestions;
  }

  suggestFieldValue(equipment, field) {
    const suggestions = {
      location: () => {
        if (equipment.dealerLocation || equipment.sellerCity) {
          return {
            field: 'location',
            suggestion: 'Use dealer or seller location',
            proposedValue: equipment.dealerLocation || equipment.sellerCity,
            confidence: 0.8
          };
        }
      },
      condition: () => {
        if (equipment.hours !== undefined) {
          const condition = equipment.hours < 2000 ? 'Excellent' :
                          equipment.hours < 5000 ? 'Good' :
                          equipment.hours < 8000 ? 'Fair' : 'Poor';
          return {
            field: 'condition',
            suggestion: `Based on ${equipment.hours} hours`,
            proposedValue: condition,
            confidence: 0.6
          };
        }
      }
    };

    const suggester = suggestions[field];
    return suggester ? suggester() : null;
  }

  calculateCoverageScore(equipment) {
    const allFields = Object.keys(equipment);
    const filledFields = allFields.filter(field => 
      equipment[field] !== null && 
      equipment[field] !== undefined && 
      equipment[field] !== ''
    );

    return Math.round((filledFields.length / allFields.length) * 100);
  }
}