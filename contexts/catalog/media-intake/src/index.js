import { EventEmitter } from 'events';
import { PurposeRegistry } from './core/purpose-registry.js';
import { MediaIntakeSession } from './core/intake-session.js';
import { MediaStatus, SessionStatus } from './types/index.js';

export * from './types/index.js';
export { PurposeRegistry } from './core/purpose-registry.js';
export { MediaIntakeSession } from './core/intake-session.js';

export class MediaIntakeModule extends EventEmitter {
  constructor({ 
    storageService, 
    moderationService = null, 
    dataQualityService = null 
  }) {
    super();
    this.storageService = storageService;
    this.moderationService = moderationService;
    this.dataQualityService = dataQualityService;
    this.purposeRegistry = new PurposeRegistry();
    this.activeSessions = new Map();
    
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    // Forward session events
    this.on('session:created', (event) => {
      console.log(`Media intake session started: ${event.sessionId}`);
    });

    this.on('session:completed', (event) => {
      console.log(`Media intake session completed: ${event.sessionId}`);
      this.activeSessions.delete(event.sessionId);
    });

    this.on('session:abandoned', (event) => {
      console.log(`Media intake session abandoned: ${event.sessionId}`);
      this.activeSessions.delete(event.sessionId);
    });
  }

  /**
   * Create new media intake session
   * @param {Object} options
   * @returns {MediaIntakeSession}
   */
  createSession(options) {
    const session = new MediaIntakeSession({
      ...options,
      storageService: this.storageService,
      purposeRegistry: this.purposeRegistry,
      moderationService: this.moderationService,
      dataQualityService: this.dataQualityService
    });

    this.activeSessions.set(session.sessionId, session);

    session.on('session:completed', (event) => {
      this.emit('session:completed', event);
    });

    session.on('session:abandoned', (event) => {
      this.emit('session:abandoned', event);
    });

    session.on('item:added', (event) => {
      this.emit('item:added', event);
    });

    session.on('item:uploaded', (event) => {
      this.emit('item:uploaded', event);
    });

    session.on('item:processed', (event) => {
      this.emit('item:processed', event);
    });

    session.on('item:failed', (event) => {
      this.emit('item:failed', event);
    });

    this.emit('session:created', {
      sessionId: session.sessionId,
      equipmentId: options.equipmentId,
      equipmentCategory: options.equipmentCategory,
      userId: options.userId
    });

    return session;
  }

  /**
   * Get active session by ID
   * @param {string} sessionId
   * @returns {MediaIntakeSession}
   */
  getSession(sessionId) {
    return this.activeSessions.get(sessionId);
  }

  /**
   * Get sessions for a user
   * @param {string} userId
   * @returns {MediaIntakeSession[]}
   */
  getSessionsForUser(userId) {
    return Array.from(this.activeSessions.values())
      .filter(session => session.userId === userId);
  }

  /**
   * Get sessions for equipment
   * @param {string} equipmentId
   * @returns {MediaIntakeSession[]}
   */
  getSessionsForEquipment(equipmentId) {
    return Array.from(this.activeSessions.values())
      .filter(session => session.equipmentId === equipmentId);
  }

  /**
   * Get purpose definitions for equipment category
   * @param {string} category
   * @returns {import('./types/index.js').MediaPurpose[]}
   */
  getPurposesForCategory(category) {
    return this.purposeRegistry.getPurposesForCategory(category);
  }

  /**
   * Get required purposes for category
   * @param {string} category
   * @returns {import('./types/index.js').MediaPurpose[]}
   */
  getRequiredPurposes(category) {
    return this.purposeRegistry.getRequiredPurposes(category);
  }

  /**
   * Get capture guidance for purpose
   * @param {string} purposeCode
   * @returns {import('./types/index.js').CaptureGuidance}
   */
  getCaptureGuidance(purposeCode) {
    return this.purposeRegistry.getCaptureGuidance(purposeCode);
  }

  /**
   * Get sample image URL for purpose
   * @param {string} purposeCode
   * @returns {string}
   */
  getSampleImageUrl(purposeCode) {
    return this.purposeRegistry.getSampleImageUrl(purposeCode);
  }

  /**
   * Validate purpose code
   * @param {string} purposeCode
   * @returns {boolean}
   */
  validatePurposeCode(purposeCode) {
    return this.purposeRegistry.validatePurposeCode(purposeCode);
  }

  /**
   * Cleanup abandoned sessions (run periodically)
   * @param {number} maxAgeHours
   * @returns {Promise<number>} Number of sessions cleaned up
   */
  async cleanupAbandonedSessions(maxAgeHours = 24) {
    const cutoffTime = new Date(Date.now() - (maxAgeHours * 60 * 60 * 1000));
    let cleanedCount = 0;

    for (const [sessionId, session] of this.activeSessions.entries()) {
      if (session.startedAt < cutoffTime && session.status === SessionStatus.ACTIVE) {
        try {
          await session.abandon();
          cleanedCount++;
        } catch (error) {
          console.error(`Failed to cleanup session ${sessionId}:`, error);
        }
      }
    }

    return cleanedCount;
  }

  /**
   * Get module statistics
   * @returns {Object}
   */
  getStatistics() {
    const sessions = Array.from(this.activeSessions.values());
    
    return {
      activeSessions: sessions.length,
      sessionsByStatus: {
        active: sessions.filter(s => s.status === SessionStatus.ACTIVE).length,
        completed: sessions.filter(s => s.status === SessionStatus.COMPLETED).length,
        abandoned: sessions.filter(s => s.status === SessionStatus.ABANDONED).length
      },
      totalMediaItems: sessions.reduce((sum, s) => sum + s.items.length, 0),
      itemsByStatus: {
        pending: sessions.reduce((sum, s) => 
          sum + s.items.filter(i => i.status === MediaStatus.PENDING).length, 0),
        uploading: sessions.reduce((sum, s) => 
          sum + s.items.filter(i => i.status === MediaStatus.UPLOADING).length, 0),
        processing: sessions.reduce((sum, s) => 
          sum + s.items.filter(i => i.status === MediaStatus.PROCESSING).length, 0),
        completed: sessions.reduce((sum, s) => 
          sum + s.items.filter(i => i.status === MediaStatus.COMPLETED).length, 0),
        failed: sessions.reduce((sum, s) => 
          sum + s.items.filter(i => i.status === MediaStatus.FAILED).length, 0)
      }
    };
  }
}