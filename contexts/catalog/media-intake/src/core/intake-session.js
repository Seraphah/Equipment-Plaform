import { randomUUID } from 'crypto';
import { EventEmitter } from 'events';
import { MediaStatus, SessionStatus } from '../types/index.js';

export class MediaIntakeSession extends EventEmitter {
  constructor(options) {
    super();
    this.sessionId = randomUUID();
    this.equipmentId = options.equipmentId;
    this.equipmentCategory = options.equipmentCategory;
    this.tenantId = options.tenantId;
    this.userId = options.userId;
    this.items = [];
    this.startedAt = new Date();
    this.completedAt = null;
    this.status = SessionStatus.ACTIVE;
    this.metadata = options.metadata || {};
    
    this.storageService = options.storageService;
    this.purposeRegistry = options.purposeRegistry;
    this.moderationService = options.moderationService;
    this.dataQualityService = options.dataQualityService;
  }

  /**
   * Add a media item to the session
   * @param {Object} itemData
   * @returns {Promise<import('../types/index.js').MediaItem>}
   */
  async addMediaItem(itemData) {
    const item = {
      itemId: randomUUID(),
      purposeCode: itemData.purposeCode,
      fileName: itemData.fileName,
      storageKey: null,
      contentHash: null,
      size: itemData.size,
      mimeType: itemData.mimeType,
      dimensions: itemData.dimensions,
      capturedAt: new Date(),
      metadata: itemData.metadata || {},
      status: MediaStatus.PENDING,
      moderationResult: null,
      qualityScore: null
    };

    if (!this.purposeRegistry.validatePurposeCode(item.purposeCode)) {
      throw new Error(`Invalid purpose code: ${item.purposeCode}`);
    }

    this.items.push(item);
    
    this.emit('item:added', {
      sessionId: this.sessionId,
      item,
      totalItems: this.items.length
    });

    return item;
  }

  /**
   * Upload media file for an item
   * @param {string} itemId
   * @param {Buffer|NodeJS.ReadableStream} data
   * @returns {Promise<void>}
   */
  async uploadMedia(itemId, data) {
    const item = this.getItem(itemId);
    if (!item) {
      throw new Error(`Item ${itemId} not found`);
    }

    item.status = MediaStatus.UPLOADING;
    this.emit('item:uploading', { sessionId: this.sessionId, itemId });

    try {
      const uploadResult = await this.storageService.upload(data, {
        tenantId: this.tenantId,
        purpose: item.purposeCode,
        fileName: item.fileName,
        metadata: {
          sessionId: this.sessionId,
          equipmentId: this.equipmentId,
          itemId: item.itemId,
          ...item.metadata
        }
      });

      item.storageKey = uploadResult.key;
      item.contentHash = uploadResult.contentHash;
      item.status = MediaStatus.PROCESSING;

      this.emit('item:uploaded', { 
        sessionId: this.sessionId, 
        itemId,
        storageKey: item.storageKey
      });

      await this.processMedia(itemId);

    } catch (error) {
      item.status = MediaStatus.FAILED;
      item.metadata.error = error.message;
      
      this.emit('item:failed', { 
        sessionId: this.sessionId, 
        itemId, 
        error: error.message 
      });
    }
  }

  /**
   * Process uploaded media (moderation, quality check)
   * @param {string} itemId
   * @returns {Promise<void>}
   */
  async processMedia(itemId) {
    const item = this.getItem(itemId);
    if (!item) return;

    try {
      if (this.moderationService) {
        const moderationResult = await this.moderationService.moderate({
          id: item.itemId,
          images: [item.storageKey],
          purposeCode: item.purposeCode
        }, {
          userId: this.userId,
          tenantId: this.tenantId
        });

        item.moderationResult = moderationResult;

        if (!moderationResult.approved) {
          this.emit('item:moderation_failed', {
            sessionId: this.sessionId,
            itemId,
            issues: moderationResult.issues
          });
        }
      }

      if (this.dataQualityService) {
        const qualityResult = await this.dataQualityService.validateAndProcess({
          mediaItem: item,
          equipmentCategory: this.equipmentCategory
        });

        item.qualityScore = qualityResult.metrics;
      }

      item.status = MediaStatus.COMPLETED;
      
      this.emit('item:processed', {
        sessionId: this.sessionId,
        itemId,
        approved: item.moderationResult?.approved !== false,
        qualityScore: item.qualityScore
      });

    } catch (error) {
      item.status = MediaStatus.FAILED;
      item.metadata.processingError = error.message;
      
      this.emit('item:processing_failed', {
        sessionId: this.sessionId,
        itemId,
        error: error.message
      });
    }
  }

  /**
   * Start resumable upload for large files
   * @param {string} itemId
   * @param {number} totalSize
   * @returns {Promise<string>} uploadId
   */
  async startResumableUpload(itemId, totalSize) {
    const item = this.getItem(itemId);
    if (!item) {
      throw new Error(`Item ${itemId} not found`);
    }

    item.status = MediaStatus.UPLOADING;
    
    const uploadSession = await this.storageService.startResumableUpload({
      tenantId: this.tenantId,
      purpose: item.purposeCode,
      fileName: item.fileName,
      metadata: {
        sessionId: this.sessionId,
        equipmentId: this.equipmentId,
        itemId: item.itemId
      }
    }, totalSize);

    item.metadata.uploadId = uploadSession.uploadId;
    
    this.emit('resumable_upload:started', {
      sessionId: this.sessionId,
      itemId,
      uploadId: uploadSession.uploadId
    });

    return uploadSession.uploadId;
  }

  /**
   * Upload a part for resumable upload
   * @param {string} itemId
   * @param {number} partNumber
   * @param {Buffer} data
   * @returns {Promise<Object>}
   */
  async uploadPart(itemId, partNumber, data) {
    const item = this.getItem(itemId);
    if (!item || !item.metadata.uploadId) {
      throw new Error('No active resumable upload for this item');
    }

    const result = await this.storageService.uploadPart(
      item.metadata.uploadId,
      partNumber,
      data
    );

    this.emit('resumable_upload:progress', {
      sessionId: this.sessionId,
      itemId,
      partNumber,
      uploadId: item.metadata.uploadId
    });

    return result;
  }

  /**
   * Complete resumable upload
   * @param {string} itemId
   * @returns {Promise<void>}
   */
  async completeResumableUpload(itemId) {
    const item = this.getItem(itemId);
    if (!item || !item.metadata.uploadId) {
      throw new Error('No active resumable upload for this item');
    }

    const result = await this.storageService.completeResumableUpload(
      item.metadata.uploadId
    );

    item.storageKey = result.key;
    item.contentHash = result.contentHash;
    item.status = MediaStatus.PROCESSING;

    this.emit('resumable_upload:completed', {
      sessionId: this.sessionId,
      itemId,
      storageKey: item.storageKey
    });

    await this.processMedia(itemId);
  }

  /**
   * Get media item by ID
   * @param {string} itemId
   * @returns {import('../types/index.js').MediaItem}
   */
  getItem(itemId) {
    return this.items.find(item => item.itemId === itemId);
  }

  /**
   * Get items by purpose code
   * @param {string} purposeCode
   * @returns {import('../types/index.js').MediaItem[]}
   */
  getItemsByPurpose(purposeCode) {
    return this.items.filter(item => item.purposeCode === purposeCode);
  }

  /**
   * Remove an item from the session
   * @param {string} itemId
   * @returns {Promise<void>}
   */
  async removeItem(itemId) {
    const index = this.items.findIndex(item => item.itemId === itemId);
    if (index === -1) {
      throw new Error(`Item ${itemId} not found`);
    }

    const item = this.items[index];
    
    if (item.storageKey) {
      try {
        await this.storageService.delete(item.storageKey, this.tenantId);
      } catch (error) {
        console.warn(`Failed to delete storage for item ${itemId}:`, error);
      }
    }

    this.items.splice(index, 1);
    
    this.emit('item:removed', {
      sessionId: this.sessionId,
      itemId,
      totalItems: this.items.length
    });
  }

  /**
   * Validate session completeness
   * @returns {import('../types/index.js').MediaValidation}
   */
  validateCompleteness() {
    const requiredPurposes = this.purposeRegistry.getRequiredPurposes(this.equipmentCategory);
    const errors = [];
    const warnings = [];
    const suggestions = [];

    for (const purpose of requiredPurposes) {
      const items = this.getItemsByPurpose(purpose.code);
      const completedItems = items.filter(item => item.status === MediaStatus.COMPLETED);

      if (completedItems.length === 0) {
        errors.push(`Missing required photo: ${purpose.label}`);
      } else if (completedItems[0].moderationResult?.approved === false) {
        errors.push(`Required photo rejected: ${purpose.label}`);
      }
    }

    const rejectedItems = this.items.filter(
      item => item.moderationResult?.approved === false
    );

    if (rejectedItems.length > 0) {
      warnings.push(`${rejectedItems.length} photos were rejected and may need retaking`);
    }

    const lowQualityItems = this.items.filter(
      item => item.qualityScore?.overall < 60
    );

    if (lowQualityItems.length > 0) {
      suggestions.push(`Consider retaking ${lowQualityItems.length} low-quality photos`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestions: {
        retakeItems: rejectedItems.map(item => item.itemId),
        improveQuality: lowQualityItems.map(item => item.itemId)
      }
    };
  }

  /**
   * Complete the media intake session
   * @returns {Promise<import('../types/index.js').MediaIntakeSession>}
   */
  async complete() {
    const validation = this.validateCompleteness();
    
    if (!validation.isValid) {
      throw new Error(`Session incomplete: ${validation.errors.join(', ')}`);
    }

    this.status = SessionStatus.COMPLETED;
    this.completedAt = new Date();

    this.emit('session:completed', {
      sessionId: this.sessionId,
      equipmentId: this.equipmentId,
      totalItems: this.items.length,
      completedAt: this.completedAt
    });

    return this.toJSON();
  }

  /**
   * Abandon the session
   * @returns {Promise<void>}
   */
  async abandon() {
    this.status = SessionStatus.ABANDONED;
    this.completedAt = new Date();

    for (const item of this.items) {
      if (item.storageKey) {
        try {
          await this.storageService.delete(item.storageKey, this.tenantId);
        } catch (error) {
          console.warn(`Failed to cleanup item ${item.itemId}:`, error);
        }
      }
    }

    this.emit('session:abandoned', {
      sessionId: this.sessionId,
      equipmentId: this.equipmentId,
      abandonedAt: this.completedAt
    });
  }

  /**
   * Get session progress statistics
   * @returns {Object}
   */
  getProgress() {
    const required = this.purposeRegistry.getRequiredPurposes(this.equipmentCategory);
    const requiredCompleted = required.filter(purpose => {
      const items = this.getItemsByPurpose(purpose.code);
      return items.some(item => item.status === MediaStatus.COMPLETED);
    });

    const totalItems = this.items.length;
    const completedItems = this.items.filter(item => item.status === MediaStatus.COMPLETED);
    const failedItems = this.items.filter(item => item.status === MediaStatus.FAILED);

    return {
      requiredPurposes: required.length,
      requiredCompleted: requiredCompleted.length,
      totalItems,
      completedItems: completedItems.length,
      failedItems: failedItems.length,
      progressPercent: required.length > 0 ? 
        Math.round((requiredCompleted.length / required.length) * 100) : 100
    };
  }

  /**
   * Serialize session to JSON
   * @returns {import('../types/index.js').MediaIntakeSession}
   */
  toJSON() {
    return {
      sessionId: this.sessionId,
      equipmentId: this.equipmentId,
      equipmentCategory: this.equipmentCategory,
      tenantId: this.tenantId,
      userId: this.userId,
      items: this.items,
      startedAt: this.startedAt,
      completedAt: this.completedAt,
      status: this.status,
      metadata: this.metadata
    };
  }
}