import { describe, it, expect, beforeEach } from 'vitest';
import { PurposeRegistry } from '../../src/core/purpose-registry.js';
import { MediaPurposeCodes } from '../../src/types/index.js';

describe('PurposeRegistry', () => {
  let registry;
  
  beforeEach(() => {
    registry = new PurposeRegistry();
  });

  describe('purpose management', () => {
    it('should return purpose by code', () => {
      const purpose = registry.getPurposeByCode(MediaPurposeCodes.FRONT_LEFT);
      
      expect(purpose).toBeDefined();
      expect(purpose.code).toBe(MediaPurposeCodes.FRONT_LEFT);
      expect(purpose.label).toBe('Front Left Corner');
      expect(purpose.required).toBe(true);
      expect(purpose.captureGuidance).toBeDefined();
    });

    it('should return purposes for equipment category', () => {
      const excavatorPurposes = registry.getPurposesForCategory('excavator');
      
      expect(excavatorPurposes).toHaveLength(9);
      expect(excavatorPurposes.map(p => p.code)).toContain(MediaPurposeCodes.FRONT_LEFT);
      expect(excavatorPurposes.map(p => p.code)).toContain(MediaPurposeCodes.BUCKET_TEETH);
      expect(excavatorPurposes.map(p => p.code)).toContain(MediaPurposeCodes.TRACK_CONDITION);
    });

    it('should return different purposes for different categories', () => {
      const excavatorPurposes = registry.getPurposesForCategory('excavator');
      const wheelLoaderPurposes = registry.getPurposesForCategory('wheelLoader');
      
      expect(excavatorPurposes.map(p => p.code)).toContain(MediaPurposeCodes.BUCKET_TEETH);
      expect(wheelLoaderPurposes.map(p => p.code)).toContain(MediaPurposeCodes.TIRE_TREAD);
      expect(wheelLoaderPurposes.map(p => p.code)).not.toContain(MediaPurposeCodes.BUCKET_TEETH);
    });

    it('should separate required and optional purposes', () => {
      const requiredPurposes = registry.getRequiredPurposes('excavator');
      const optionalPurposes = registry.getOptionalPurposes('excavator');
      
      expect(requiredPurposes.every(p => p.required)).toBe(true);
      expect(optionalPurposes.every(p => !p.required)).toBe(true);
      expect(requiredPurposes).toHaveLength(7); // Standard required photos
      expect(optionalPurposes).toHaveLength(2); // Equipment-specific photos
    });
  });

  describe('validation', () => {
    it('should validate purpose codes', () => {
      expect(registry.validatePurposeCode(MediaPurposeCodes.FRONT_LEFT)).toBe(true);
      expect(registry.validatePurposeCode('invalid_code')).toBe(false);
      expect(registry.validatePurposeCode('')).toBe(false);
      expect(registry.validatePurposeCode(null)).toBe(false);
    });
  });

  describe('capture guidance', () => {
    it('should provide capture guidance for all purposes', () => {
      const guidance = registry.getCaptureGuidance(MediaPurposeCodes.SERIAL_PLATE);
      
      expect(guidance).toBeDefined();
      expect(guidance.sampleImageUrl).toContain('serial_plate');
      expect(guidance.instructions).toBeInstanceOf(Array);
      expect(guidance.instructions.length).toBeGreaterThan(0);
      expect(guidance.cameraSettings).toBeDefined();
      expect(guidance.commonMistakes).toBeInstanceOf(Array);
      expect(guidance.idealConditions).toBeDefined();
    });

    it('should provide sample image URLs', () => {
      const url = registry.getSampleImageUrl(MediaPurposeCodes.OPERATOR_STATION);
      
      expect(url).toBe('/samples/operator_station.jpg');
    });

    it('should provide equipment-specific guidance', () => {
      const bucketGuidance = registry.getCaptureGuidance(MediaPurposeCodes.BUCKET_TEETH);
      const tireGuidance = registry.getCaptureGuidance(MediaPurposeCodes.TIRE_TREAD);
      
      expect(bucketGuidance.instructions).toContain('Position bucket at ground level');
      expect(tireGuidance.instructions).toContain('Show tread depth clearly');
    });
  });

  describe('fallback behavior', () => {
    it('should return default purposes for unknown categories', () => {
      const unknownPurposes = registry.getPurposesForCategory('unknown_category');
      const defaultPurposes = registry.getPurposesForCategory('default');
      
      expect(unknownPurposes).toEqual(defaultPurposes);
      expect(unknownPurposes).toHaveLength(7); // Standard required photos only
    });
  });
});