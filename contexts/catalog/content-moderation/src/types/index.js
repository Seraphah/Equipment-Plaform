/**
 * @typedef {Object} ModerationResult
 * @property {boolean} approved
 * @property {number} riskScore - 0-100 risk score
 * @property {ModerationIssue[]} issues
 * @property {FraudSignal[]} fraudSignals
 * @property {Object} metadata
 */

/**
 * @typedef {Object} ModerationIssue
 * @property {'content'|'fraud'|'quality'|'compliance'} category
 * @property {'high'|'medium'|'low'} severity
 * @property {string} type
 * @property {string} description
 * @property {string} field
 * @property {any} evidence
 */

/**
 * @typedef {Object} FraudSignal
 * @property {string} type
 * @property {number} confidence - 0-1 confidence score
 * @property {string} description
 * @property {Object} evidence
 */

/**
 * @typedef {Object} ImageAnalysis
 * @property {boolean} isValid
 * @property {boolean} containsWatermark
 * @property {boolean} isStockPhoto
 * @property {boolean} hasManipulation
 * @property {number} quality - 0-100 quality score
 * @property {string[]} detectedText
 * @property {Object} metadata
 */

/**
 * @typedef {Object} TextAnalysis
 * @property {boolean} isClean
 * @property {boolean} containsProfanity
 * @property {boolean} containsSpam
 * @property {boolean} containsPII
 * @property {string[]} flaggedTerms
 * @property {number} spamScore
 */

/**
 * @typedef {Object} PriceAnalysis
 * @property {boolean} isReasonable
 * @property {number} expectedMin
 * @property {number} expectedMax
 * @property {number} deviation
 * @property {string} analysis
 */

export const ModerationCategory = {
  CONTENT: 'content',
  FRAUD: 'fraud',
  QUALITY: 'quality',
  COMPLIANCE: 'compliance'
};

export const ModerationSeverity = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low'
};

export const FraudSignalType = {
  DUPLICATE_LISTING: 'duplicate_listing',
  STOLEN_IMAGES: 'stolen_images',
  PRICE_MANIPULATION: 'price_manipulation',
  FAKE_SERIAL: 'fake_serial',
  SUSPICIOUS_CONTACT: 'suspicious_contact',
  LOCATION_MISMATCH: 'location_mismatch',
  RAPID_REPOSTING: 'rapid_reposting',
  WATERMARK_REMOVED: 'watermark_removed',
  TEXT_IMAGE_MISMATCH: 'text_image_mismatch'
};

export const ContentIssueType = {
  PROFANITY: 'profanity',
  SPAM: 'spam',
  PII_EXPOSED: 'pii_exposed',
  COPYRIGHT: 'copyright',
  MISLEADING: 'misleading',
  LOW_QUALITY: 'low_quality',
  MISSING_INFO: 'missing_info'
};