/**
 * @typedef {Object} ValidationResult
 * @property {boolean} isValid
 * @property {number} score - Completeness score 0-100
 * @property {ValidationIssue[]} issues
 * @property {RepairSuggestion[]} suggestions
 */

/**
 * @typedef {Object} ValidationIssue
 * @property {'error'|'warning'|'info'} severity
 * @property {string} field
 * @property {string} message
 * @property {string} code
 */

/**
 * @typedef {Object} RepairSuggestion
 * @property {string} field
 * @property {string} suggestion
 * @property {any} proposedValue
 * @property {number} confidence - 0-1 confidence score
 */

/**
 * @typedef {Object} NormalizedData
 * @property {Object} original
 * @property {Object} normalized
 * @property {NormalizationChange[]} changes
 */

/**
 * @typedef {Object} NormalizationChange
 * @property {string} field
 * @property {any} originalValue
 * @property {any} normalizedValue
 * @property {string} reason
 */

/**
 * @typedef {Object} DuplicateMatch
 * @property {string} equipmentId
 * @property {number} confidence - Match confidence 0-1
 * @property {string[]} matchingFields
 * @property {string} matchType - 'exact'|'fuzzy'|'perceptual'
 */

/**
 * @typedef {Object} QuarantineRecord
 * @property {string} id
 * @property {Object} data
 * @property {string} reason
 * @property {ValidationIssue[]} issues
 * @property {RepairSuggestion[]} suggestions
 * @property {Date} quarantinedAt
 * @property {string} tenantId
 */

/**
 * @typedef {Object} QualityMetrics
 * @property {number} completeness - 0-100
 * @property {number} accuracy - 0-100
 * @property {number} consistency - 0-100
 * @property {number} uniqueness - 0-100
 * @property {number} overall - 0-100
 */

export const DataQualitySeverity = {
  ERROR: 'error',
  WARNING: 'warning',
  INFO: 'info'
};

export const MatchType = {
  EXACT: 'exact',
  FUZZY: 'fuzzy',
  PERCEPTUAL: 'perceptual'
};

export const NormalizationReason = {
  UNIT_CONVERSION: 'unit_conversion',
  CURRENCY_CONVERSION: 'currency_conversion',
  TAX_ADJUSTMENT: 'tax_adjustment',
  FREIGHT_ADJUSTMENT: 'freight_adjustment',
  FORMAT_STANDARDIZATION: 'format_standardization',
  CASE_NORMALIZATION: 'case_normalization'
};