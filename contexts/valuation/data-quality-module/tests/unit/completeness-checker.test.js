import { describe, it, expect, beforeEach } from 'vitest';
import { CompletenessChecker } from '../../src/core/completeness-checker.js';

describe('CompletenessChecker', () => {
  let checker;
  
  beforeEach(() => {
    const mockSchema = {
      getRequiredFields: (category) => ['make', 'model', 'year', 'serialNumber', 'hours']
    };
    checker = new CompletenessChecker(mockSchema);
  });

  describe('validateCompleteness', () => {
    it('should pass validation for complete equipment data', () => {
      const equipment = {
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        serialNumber: 'CAT123456',
        hours: 2500,
        bucketSize: '1.2 cu yd'
      };

      const result = checker.validateCompleteness(equipment, 'excavator');

      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThan(80);
      expect(result.issues).toHaveLength(0);
    });

    it('should fail validation for missing required fields', () => {
      const equipment = {
        make: 'CATERPILLAR',
        model: '320D'
        // Missing year, serialNumber, hours
      };

      const result = checker.validateCompleteness(equipment, 'excavator');

      expect(result.isValid).toBe(false);
      expect(result.score).toBeLessThan(60);
      expect(result.issues).toHaveLength(3); // Missing 3 required fields
      expect(result.issues[0].severity).toBe('error');
      expect(result.issues[0].code).toBe('FIELD_REQUIRED');
    });

    it('should detect invalid year values', () => {
      const equipment = {
        make: 'CATERPILLAR',
        model: '320D',
        year: 2030, // Future year
        serialNumber: 'CAT123456',
        hours: 2500
      };

      const result = checker.validateCompleteness(equipment, 'excavator');

      expect(result.issues.some(issue => issue.code === 'INVALID_YEAR')).toBe(true);
    });

    it('should detect invalid hours values', () => {
      const equipment = {
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        serialNumber: 'CAT123456',
        hours: -100 // Negative hours
      };

      const result = checker.validateCompleteness(equipment, 'excavator');

      expect(result.issues.some(issue => issue.code === 'INVALID_HOURS')).toBe(true);
    });

    it('should generate repair suggestions', () => {
      const equipment = {
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        serialNumber: 'CAT123456',
        hours: 2500,
        dealerLocation: 'Calgary, AB'
        // Missing location but has dealerLocation
      };

      const result = checker.validateCompleteness(equipment, 'excavator');

      expect(result.suggestions).toHaveLength(1);
      expect(result.suggestions[0].field).toBe('location');
      expect(result.suggestions[0].proposedValue).toBe('Calgary, AB');
    });
  });

  describe('calculateCoverageScore', () => {
    it('should calculate correct coverage percentage', () => {
      const equipment = {
        make: 'CATERPILLAR',
        model: '320D',
        year: 2020,
        serialNumber: 'CAT123456'
        // 4 out of 6 total fields filled
      };

      const score = checker.calculateCoverageScore(equipment);
      expect(score).toBe(67); // 4/6 * 100 rounded
    });
  });
});