import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MediaIntakeModule } from '../contexts/catalog/media-intake/src/index.js';
import { DataQualityModule } from '../contexts/valuation/data-quality-module/src/index.js';
import { ContentModerationModule } from '../contexts/catalog/content-moderation/src/index.js';

describe('Equipment Workflow Integration', () => {
  let mediaIntake;
  let dataQuality;
  let contentModeration;
  let mockStorage;
  let mockEquipmentRepo;

  beforeEach(() => {
    // Mock storage service
    mockStorage = {
      upload: vi.fn().mockResolvedValue({
        key: 'test-key',
        contentHash: 'test-hash',
        size: 1024,
        contentType: 'image/jpeg'
      }),
      delete: vi.fn().mockResolvedValue(true)
    };

    // Mock equipment repository
    mockEquipmentRepo = {
      findBySerialNumber: vi.fn().mockResolvedValue([]),
      findByMakeModel: vi.fn().mockResolvedValue([]),
      findByImageHash: vi.fn().mockResolvedValue([])
    };

    // Initialize modules
    mediaIntake = new MediaIntakeModule({
      storageService: mockStorage
    });

    dataQuality = new DataQualityModule({
      equipmentSchema: { getRequiredFields: () => ['make', 'model', 'year'] },
      equipmentRepository: mockEquipmentRepo,
      storageProvider: mockStorage
    });

    contentModeration = new ContentModerationModule({
      equipmentRepository: mockEquipmentRepo,
      telemetryService: { recordMetric: vi.fn() }
    });
  });

  describe('Complete Equipment Capture Flow', () => {
    it('should complete excavator capture workflow', async () => {
      // Step 1: Create media intake session
      const session = mediaIntake.createSession({
        equipmentId: 'test-excavator-1',
        equipmentCategory: 'excavator',
        userId: 'test-user',
        tenantId: 'test-tenant'
      });

      expect(session).toBeDefined();
      expect(session.equipmentCategory).toBe('excavator');
      expect(session.status).toBe('active');

      // Step 2: Get required purposes for excavator
      const requiredPurposes = mediaIntake.getRequiredPurposes('excavator');
      expect(requiredPurposes).toHaveLength(7);
      expect(requiredPurposes.map(p => p.code)).toContain('front_left');
      expect(requiredPurposes.map(p => p.code)).toContain('serial_plate');

      // Step 3: Add media items
      await session.addMediaItem({
        purposeCode: 'front_left',
        fileName: 'excavator-front-left.jpg',
        size: 2048576,
        mimeType: 'image/jpeg',
        dimensions: { width: 1920, height: 1080 },
        metadata: { camera: 'iPhone 14' }
      });

      await session.addMediaItem({
        purposeCode: 'serial_plate',
        fileName: 'excavator-serial.jpg',
        size: 892145,
        mimeType: 'image/jpeg',
        dimensions: { width: 1200, height: 800 },
        metadata: { camera: 'iPhone 14' }
      });

      expect(session.items).toHaveLength(2);

      // Step 4: Simulate file uploads
      const mockImageBuffer = Buffer.from('fake-image-data');
      
      for (const item of session.items) {
        await session.uploadMedia(item.itemId, mockImageBuffer);
      }

      // Verify uploads were called
      expect(mockStorage.upload).toHaveBeenCalledTimes(2);

      // Step 5: Validate completion
      const validation = session.validateCompleteness();
      expect(validation.isValid).toBe(false); // Missing some required photos
      expect(validation.errors).toContain('Missing required photo: Front Right Corner');

      // Complete remaining required photos
      const remainingPurposes = ['front_right', 'rear_left', 'rear_right', 'operator_station', 'hour_meter'];
      
      for (const purpose of remainingPurposes) {
        await session.addMediaItem({
          purposeCode: purpose,
          fileName: `excavator-${purpose}.jpg`,
          size: 1500000,
          mimeType: 'image/jpeg',
          dimensions: { width: 1920, height: 1080 }
        });

        const item = session.items[session.items.length - 1];
        await session.uploadMedia(item.itemId, mockImageBuffer);
      }

      // Validate again
      const finalValidation = session.validateCompleteness();
      expect(finalValidation.isValid).toBe(true);
      expect(finalValidation.errors).toHaveLength(0);

      // Step 6: Complete session
      const completedSession = await session.complete();
      expect(completedSession.status).toBe('completed');
      expect(completedSession.completedAt).toBeDefined();
    });

    it('should handle data quality validation', async () => {
      const equipmentData = {
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        serialNumber: 'CAT320TEST123',
        hours: 2500,
        category: 'excavator',
        tenantId: 'test-tenant'
      };

      const result = await dataQuality.validateAndProcess(equipmentData);

      expect(result.validation).toBeDefined();
      expect(result.validation.isValid).toBe(true);
      expect(result.validation.score).toBeGreaterThan(80);
      expect(result.normalization).toBeDefined();
      expect(result.duplicates).toHaveLength(0);
      expect(result.quarantined).toBe(false);
      expect(result.metrics).toBeDefined();
      expect(result.metrics.overall).toBeGreaterThan(80);
    });

    it('should detect and quarantine invalid data', async () => {
      const invalidData = {
        make: 'INVALID123',
        model: '', // Missing
        year: 2030, // Future year
        hours: -100, // Negative
        serialNumber: '123', // Too short
        category: 'excavator',
        tenantId: 'test-tenant'
      };

      const result = await dataQuality.validateAndProcess(invalidData, {
        quarantineOnError: true
      });

      expect(result.validation.isValid).toBe(false);
      expect(result.quarantined).toBe(true);
      expect(result.quarantineId).toBeDefined();
      expect(result.validation.issues.length).toBeGreaterThan(0);
    });

    it('should perform content moderation', async () => {
      const equipment = {
        id: 'test-equip-1',
        title: 'Great Excavator for Sale',
        description: 'Well maintained excavator in excellent condition.',
        images: ['test-image-1.jpg'],
        price: 185000,
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020
      };

      const moderationResult = await contentModeration.moderate(equipment, {
        userId: 'test-user',
        tenantId: 'test-tenant'
      });

      expect(moderationResult).toBeDefined();
      expect(moderationResult.approved).toBe(true);
      expect(moderationResult.riskScore).toBeLessThan(30);
      expect(moderationResult.issues).toHaveLength(0);
      expect(moderationResult.fraudSignals).toHaveLength(0);
    });

    it('should reject inappropriate content', async () => {
      const inappropriateEquipment = {
        id: 'test-equip-bad',
        title: 'URGENT SALE!!! MUST GO NOW!!!',
        description: 'This is spam content with inappropriate language and contact info: call 555-0123',
        images: [],
        price: 1, // Suspiciously low price
        make: 'FAKE_BRAND',
        model: 'SCAM_MODEL'
      };

      const moderationResult = await contentModeration.moderate(inappropriateEquipment);

      expect(moderationResult.approved).toBe(false);
      expect(moderationResult.riskScore).toBeGreaterThan(50);
      expect(moderationResult.issues.length).toBeGreaterThan(0);
      expect(moderationResult.issues.some(i => i.type === 'spam')).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle storage failures gracefully', async () => {
      // Mock storage failure
      mockStorage.upload.mockRejectedValue(new Error('Storage failed'));

      const session = mediaIntake.createSession({
        equipmentId: 'test-fail',
        equipmentCategory: 'excavator',
        userId: 'test-user',
        tenantId: 'test-tenant'
      });

      await session.addMediaItem({
        purposeCode: 'front_left',
        fileName: 'test.jpg',
        size: 1024,
        mimeType: 'image/jpeg',
        dimensions: { width: 800, height: 600 }
      });

      const item = session.items[0];
      
      // Should handle error without crashing
      await session.uploadMedia(item.itemId, Buffer.from('test'));
      
      expect(item.status).toBe('failed');
      expect(item.metadata.error).toBe('Storage failed');
    });

    it('should handle validation errors', async () => {
      const emptyData = {};

      const result = await dataQuality.validateAndProcess(emptyData, {
        quarantineOnError: true
      });

      expect(result.validation.isValid).toBe(false);
      expect(result.quarantined).toBe(true);
      expect(result.validation.issues.length).toBeGreaterThan(0);
    });
  });

  describe('Performance', () => {
    it('should handle large media sessions efficiently', async () => {
      const session = mediaIntake.createSession({
        equipmentId: 'test-large',
        equipmentCategory: 'excavator',
        userId: 'test-user',
        tenantId: 'test-tenant'
      });

      const startTime = Date.now();

      // Add many media items
      for (let i = 0; i < 20; i++) {
        await session.addMediaItem({
          purposeCode: i < 10 ? 'front_left' : 'additional_1',
          fileName: `image-${i}.jpg`,
          size: 2000000,
          mimeType: 'image/jpeg',
          dimensions: { width: 1920, height: 1080 }
        });
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(session.items).toHaveLength(20);
      expect(duration).toBeLessThan(1000); // Should complete in under 1 second
    });

    it('should validate data efficiently', async () => {
      const startTime = Date.now();

      for (let i = 0; i < 100; i++) {
        await dataQuality.validateAndProcess({
          make: 'CATERPILLAR',
          model: '320D',
          year: 2020,
          serialNumber: `CAT${i}`,
          hours: 2500,
          category: 'excavator',
          tenantId: 'test-tenant'
        });
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(duration).toBeLessThan(5000); // Should complete 100 validations in under 5 seconds
    });
  });

  afterEach(() => {
    // Cleanup
    vi.clearAllMocks();
  });
});