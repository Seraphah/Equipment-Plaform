import { NormalizationReason } from '../types/index.js';

export class DataNormalizer {
  constructor() {
    this.exchangeRates = {
      USD: 1.0,
      CAD: 1.35,
      EUR: 0.92,
      GBP: 0.79
    };
    
    this.unitConversions = {
      distance: {
        miles: { km: 1.60934, miles: 1 },
        km: { miles: 0.621371, km: 1 }
      },
      weight: {
        lbs: { kg: 0.453592, lbs: 1, tons: 0.0005 },
        kg: { lbs: 2.20462, kg: 1, tons: 0.001 },
        tons: { lbs: 2000, kg: 907.185, tons: 1 }
      },
      volume: {
        'cu yd': { 'm3': 0.764555, 'cu yd': 1 },
        'm3': { 'cu yd': 1.30795, 'm3': 1 }
      }
    };
  }

  /**
   * @param {Object} record
   * @param {Object} options
   * @returns {import('../types/index.js').NormalizedData}
   */
  normalizeData(record, options = {}) {
    const normalized = { ...record };
    const changes = [];

    if (options.normalizeUnits !== false) {
      this.normalizeUnits(normalized, changes);
    }

    if (options.normalizeCurrency !== false && record.price) {
      this.normalizeCurrency(normalized, changes, options.targetCurrency || 'USD');
    }

    if (options.adjustForTax !== false && record.price && record.taxRate) {
      this.adjustForTax(normalized, changes);
    }

    if (options.adjustForFreight !== false && record.freightCost) {
      this.adjustForFreight(normalized, changes);
    }

    if (options.standardizeFormat !== false) {
      this.standardizeFormat(normalized, changes);
    }

    return {
      original: record,
      normalized,
      changes
    };
  }

  normalizeUnits(record, changes) {
    if (record.hours !== undefined && typeof record.hours === 'string') {
      const hours = this.parseHours(record.hours);
      if (hours !== record.hours) {
        changes.push({
          field: 'hours',
          originalValue: record.hours,
          normalizedValue: hours,
          reason: NormalizationReason.UNIT_CONVERSION
        });
        record.hours = hours;
      }
    }

    if (record.mileage && record.mileageUnit) {
      const normalized = this.convertDistance(record.mileage, record.mileageUnit, 'miles');
      if (normalized !== record.mileage) {
        changes.push({
          field: 'mileage',
          originalValue: `${record.mileage} ${record.mileageUnit}`,
          normalizedValue: `${normalized} miles`,
          reason: NormalizationReason.UNIT_CONVERSION
        });
        record.mileage = normalized;
        record.mileageUnit = 'miles';
      }
    }

    if (record.weight && record.weightUnit) {
      const normalized = this.convertWeight(record.weight, record.weightUnit, 'lbs');
      if (normalized !== record.weight) {
        changes.push({
          field: 'weight',
          originalValue: `${record.weight} ${record.weightUnit}`,
          normalizedValue: `${normalized} lbs`,
          reason: NormalizationReason.UNIT_CONVERSION
        });
        record.weight = normalized;
        record.weightUnit = 'lbs';
      }
    }

    if (record.bucketCapacity && record.bucketUnit) {
      const normalized = this.convertVolume(record.bucketCapacity, record.bucketUnit, 'cu yd');
      if (normalized !== record.bucketCapacity) {
        changes.push({
          field: 'bucketCapacity',
          originalValue: `${record.bucketCapacity} ${record.bucketUnit}`,
          normalizedValue: `${normalized} cu yd`,
          reason: NormalizationReason.UNIT_CONVERSION
        });
        record.bucketCapacity = normalized;
        record.bucketUnit = 'cu yd';
      }
    }
  }

  parseHours(hoursString) {
    if (typeof hoursString === 'number') return hoursString;
    
    const cleaned = hoursString.replace(/[^0-9.,]/g, '');
    const normalized = cleaned.replace(',', '');
    return parseFloat(normalized) || 0;
  }

  convertDistance(value, fromUnit, toUnit) {
    const conversions = this.unitConversions.distance;
    if (!conversions[fromUnit] || !conversions[fromUnit][toUnit]) return value;
    return Math.round(value * conversions[fromUnit][toUnit] * 100) / 100;
  }

  convertWeight(value, fromUnit, toUnit) {
    const conversions = this.unitConversions.weight;
    if (!conversions[fromUnit] || !conversions[fromUnit][toUnit]) return value;
    return Math.round(value * conversions[fromUnit][toUnit] * 100) / 100;
  }

  convertVolume(value, fromUnit, toUnit) {
    const conversions = this.unitConversions.volume;
    if (!conversions[fromUnit] || !conversions[fromUnit][toUnit]) return value;
    return Math.round(value * conversions[fromUnit][toUnit] * 100) / 100;
  }

  normalizeCurrency(record, changes, targetCurrency) {
    if (!record.currency || record.currency === targetCurrency) return;
    
    const fromRate = this.exchangeRates[record.currency];
    const toRate = this.exchangeRates[targetCurrency];
    
    if (!fromRate || !toRate) return;
    
    const originalPrice = record.price;
    const convertedPrice = Math.round((record.price / fromRate) * toRate);
    
    changes.push({
      field: 'price',
      originalValue: `${originalPrice} ${record.currency}`,
      normalizedValue: `${convertedPrice} ${targetCurrency}`,
      reason: NormalizationReason.CURRENCY_CONVERSION
    });
    
    record.price = convertedPrice;
    record.currency = targetCurrency;
  }

  adjustForTax(record, changes) {
    const priceWithoutTax = Math.round(record.price / (1 + record.taxRate));
    
    changes.push({
      field: 'price',
      originalValue: record.price,
      normalizedValue: priceWithoutTax,
      reason: NormalizationReason.TAX_ADJUSTMENT
    });
    
    record.priceBeforeTax = priceWithoutTax;
    record.taxAmount = record.price - priceWithoutTax;
  }

  adjustForFreight(record, changes) {
    const priceWithoutFreight = record.price - (record.freightCost || 0);
    
    changes.push({
      field: 'price',
      originalValue: record.price,
      normalizedValue: priceWithoutFreight,
      reason: NormalizationReason.FREIGHT_ADJUSTMENT
    });
    
    record.priceExFreight = priceWithoutFreight;
  }

  standardizeFormat(record, changes) {
    const fieldsToUpperCase = ['make', 'model'];
    const fieldsToTitleCase = ['condition', 'location'];
    
    for (const field of fieldsToUpperCase) {
      if (record[field] && typeof record[field] === 'string') {
        const normalized = record[field].toUpperCase().trim();
        if (normalized !== record[field]) {
          changes.push({
            field,
            originalValue: record[field],
            normalizedValue: normalized,
            reason: NormalizationReason.CASE_NORMALIZATION
          });
          record[field] = normalized;
        }
      }
    }
    
    for (const field of fieldsToTitleCase) {
      if (record[field] && typeof record[field] === 'string') {
        const normalized = this.toTitleCase(record[field]);
        if (normalized !== record[field]) {
          changes.push({
            field,
            originalValue: record[field],
            normalizedValue: normalized,
            reason: NormalizationReason.CASE_NORMALIZATION
          });
          record[field] = normalized;
        }
      }
    }

    if (record.serialNumber && typeof record.serialNumber === 'string') {
      const normalized = record.serialNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (normalized !== record.serialNumber) {
        changes.push({
          field: 'serialNumber',
          originalValue: record.serialNumber,
          normalizedValue: normalized,
          reason: NormalizationReason.FORMAT_STANDARDIZATION
        });
        record.serialNumber = normalized;
      }
    }
  }

  toTitleCase(str) {
    return str.toLowerCase().replace(/\b\w/g, l => l.toUpperCase());
  }
}