import { describe, it, expect, beforeEach } from 'vitest';
import { DataNormalizer } from '../../src/core/normalizer.js';

describe('DataNormalizer', () => {
  let normalizer;
  
  beforeEach(() => {
    normalizer = new DataNormalizer();
  });

  describe('normalizeData', () => {
    it('should normalize unit conversions', () => {
      const record = {
        hours: '2,500 hrs',
        mileage: 50000,
        mileageUnit: 'km',
        weight: 20000,
        weightUnit: 'kg'
      };

      const result = normalizer.normalizeData(record);

      expect(result.normalized.hours).toBe(2500);
      expect(result.normalized.mileage).toBe(31068.5); // km to miles
      expect(result.normalized.mileageUnit).toBe('miles');
      expect(result.normalized.weight).toBe(44092.4); // kg to lbs
      expect(result.normalized.weightUnit).toBe('lbs');
      expect(result.changes).toHaveLength(3);
    });

    it('should normalize currency', () => {
      const record = {
        price: 100000,
        currency: 'CAD'
      };

      const result = normalizer.normalizeData(record, { targetCurrency: 'USD' });

      expect(result.normalized.price).toBe(74074); // CAD to USD
      expect(result.normalized.currency).toBe('USD');
      expect(result.changes[0].reason).toBe('currency_conversion');
    });

    it('should standardize text formatting', () => {
      const record = {
        make: 'caterpillar',
        model: 'excavator 320d',
        condition: 'EXCELLENT',
        serialNumber: 'cat-123-456'
      };

      const result = normalizer.normalizeData(record);

      expect(result.normalized.make).toBe('CATERPILLAR');
      expect(result.normalized.condition).toBe('Excellent');
      expect(result.normalized.serialNumber).toBe('CAT123456');
    });

    it('should handle tax adjustments', () => {
      const record = {
        price: 100000,
        taxRate: 0.13 // 13% tax
      };

      const result = normalizer.normalizeData(record);

      expect(result.normalized.priceBeforeTax).toBe(88496); // Price without tax
      expect(result.normalized.taxAmount).toBe(11504);
    });
  });

  describe('unit conversion helpers', () => {
    it('should convert distances correctly', () => {
      expect(normalizer.convertDistance(100, 'km', 'miles')).toBe(62.14);
      expect(normalizer.convertDistance(100, 'miles', 'km')).toBe(160.93);
    });

    it('should convert weights correctly', () => {
      expect(normalizer.convertWeight(1000, 'kg', 'lbs')).toBe(2204.62);
      expect(normalizer.convertWeight(2000, 'lbs', 'kg')).toBe(907.18);
    });

    it('should parse hours from strings', () => {
      expect(normalizer.parseHours('2,500 hours')).toBe(2500);
      expect(normalizer.parseHours('1500')).toBe(1500);
      expect(normalizer.parseHours('invalid')).toBe(0);
    });
  });
});