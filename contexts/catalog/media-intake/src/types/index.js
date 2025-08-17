/**
 * @typedef {Object} MediaPurpose
 * @property {string} code - Unique code for the purpose
 * @property {string} label - Human-readable label
 * @property {string} description - Detailed description
 * @property {boolean} required - Whether this photo is required
 * @property {number} order - Display order for capture sequence
 * @property {string} category - Equipment category this applies to
 * @property {Object} captureGuidance - Instructions for capturing this photo
 */

/**
 * @typedef {Object} MediaIntakeSession
 * @property {string} sessionId
 * @property {string} equipmentId
 * @property {string} equipmentCategory
 * @property {string} tenantId
 * @property {string} userId
 * @property {MediaItem[]} items
 * @property {Date} startedAt
 * @property {Date} completedAt
 * @property {'active'|'completed'|'abandoned'} status
 * @property {Object} metadata
 */

/**
 * @typedef {Object} MediaItem
 * @property {string} itemId
 * @property {string} purposeCode
 * @property {string} fileName
 * @property {string} storageKey
 * @property {string} contentHash
 * @property {number} size
 * @property {string} mimeType
 * @property {Object} dimensions
 * @property {Date} capturedAt
 * @property {Object} metadata
 * @property {'pending'|'uploading'|'processing'|'completed'|'failed'} status
 * @property {Object} moderationResult
 * @property {Object} qualityScore
 */

/**
 * @typedef {Object} CaptureGuidance
 * @property {string} sampleImageUrl
 * @property {string[]} instructions
 * @property {Object} cameraSettings
 * @property {string[]} commonMistakes
 * @property {Object} idealConditions
 */

/**
 * @typedef {Object} MediaValidation
 * @property {boolean} isValid
 * @property {string[]} errors
 * @property {string[]} warnings
 * @property {Object} suggestions
 */

export const MediaPurposeCodes = {
  // Universal purposes (all equipment)
  FRONT_LEFT: 'front_left',
  FRONT_RIGHT: 'front_right',
  REAR_LEFT: 'rear_left',
  REAR_RIGHT: 'rear_right',
  OPERATOR_STATION: 'operator_station',
  SERIAL_PLATE: 'serial_plate',
  HOUR_METER: 'hour_meter',
  DAMAGE_DETAIL: 'damage_detail',
  
  // Excavator specific
  BUCKET_TEETH: 'bucket_teeth',
  BUCKET_PINS: 'bucket_pins',
  STICK_LENGTH: 'stick_length',
  TRACK_CONDITION: 'track_condition',
  UNDERCARRIAGE: 'undercarriage',
  QUICK_COUPLER: 'quick_coupler',
  
  // Wheel loader specific
  BUCKET_EDGE: 'bucket_edge',
  TIRE_TREAD: 'tire_tread',
  ARTICULATION: 'articulation',
  LOADER_ARMS: 'loader_arms',
  
  // Dozer specific
  BLADE_EDGE: 'blade_edge',
  RIPPER_SHANKS: 'ripper_shanks',
  SPROCKETS: 'sprockets',
  
  // Crane specific
  BOOM_EXTENSION: 'boom_extension',
  HOOK_BLOCK: 'hook_block',
  LOAD_CHART: 'load_chart',
  OUTRIGGERS: 'outriggers',
  
  // Additional/optional
  ADDITIONAL_1: 'additional_1',
  ADDITIONAL_2: 'additional_2',
  ADDITIONAL_3: 'additional_3'
};

export const MediaStatus = {
  PENDING: 'pending',
  UPLOADING: 'uploading',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed'
};

export const SessionStatus = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ABANDONED: 'abandoned'
};