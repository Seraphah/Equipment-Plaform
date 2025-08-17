import { FraudSignalType } from '../types/index.js';
import { EventEmitter } from 'events';

export class FraudDetector extends EventEmitter {
  constructor(equipmentRepository, telemetryService) {
    super();
    this.equipmentRepository = equipmentRepository;
    this.telemetryService = telemetryService;
    this.knownFraudPatterns = this.initializeFraudPatterns();
  }

  initializeFraudPatterns() {
    return {
      serialPatterns: [
        /^0{5,}/,
        /^1{5,}/,
        /^12345/,
        /^SAMPLE/i,
        /^TEST/i,
        /^DEMO/i
      ],
      suspiciousEmails: [
        /@(guerrillamail|mailinator|tempmail|throwaway)/i,
        /\d{10,}@/,
        /^(test|demo|sample)/i
      ],
      suspiciousPhones: [
        /^555-/,
        /^000/,
        /^111/,
        /^123456/
      ]
    };
  }

  /**
   * @param {Object} equipment
   * @param {Object} context
   * @returns {Promise<import('../types/index.js').FraudSignal[]>}
   */
  async detectFraudSignals(equipment, context = {}) {
    const signals = [];

    const duplicateSignal = await this.checkDuplicateListing(equipment, context.userId);
    if (duplicateSignal) signals.push(duplicateSignal);

    const priceSignal = await this.checkPriceManipulation(equipment);
    if (priceSignal) signals.push(priceSignal);

    const serialSignal = this.checkFakeSerial(equipment);
    if (serialSignal) signals.push(serialSignal);

    const contactSignal = this.checkSuspiciousContact(equipment);
    if (contactSignal) signals.push(contactSignal);

    const locationSignal = await this.checkLocationMismatch(equipment, context);
    if (locationSignal) signals.push(locationSignal);

    const repostingSignal = await this.checkRapidReposting(equipment, context.userId);
    if (repostingSignal) signals.push(repostingSignal);

    const imageSignals = await this.checkImageFraud(equipment);
    signals.push(...imageSignals);

    this.emitFraudMetrics(signals, equipment);

    return signals;
  }

  async checkDuplicateListing(equipment, userId) {
    const recentListings = await this.equipmentRepository.findRecentByUser(
      userId,
      { days: 7 }
    );

    for (const listing of recentListings) {
      if (this.isSimilarListing(equipment, listing)) {
        return {
          type: FraudSignalType.DUPLICATE_LISTING,
          confidence: 0.9,
          description: 'Similar listing posted recently by same user',
          evidence: {
            previousListingId: listing.id,
            postedAt: listing.createdAt,
            similarity: this.calculateSimilarity(equipment, listing)
          }
        };
      }
    }

    return null;
  }

  isSimilarListing(equipment1, equipment2) {
    if (equipment1.serialNumber === equipment2.serialNumber) return true;
    
    const similarity = this.calculateSimilarity(equipment1, equipment2);
    return similarity > 0.85;
  }

  calculateSimilarity(equipment1, equipment2) {
    let matchCount = 0;
    let totalFields = 0;

    const fields = ['make', 'model', 'year', 'hours', 'price', 'location'];
    
    for (const field of fields) {
      if (equipment1[field] !== undefined && equipment2[field] !== undefined) {
        totalFields++;
        if (equipment1[field] === equipment2[field]) {
          matchCount++;
        } else if (field === 'hours' || field === 'price') {
          const diff = Math.abs(equipment1[field] - equipment2[field]);
          const avg = (equipment1[field] + equipment2[field]) / 2;
          if (diff / avg < 0.1) matchCount += 0.5;
        }
      }
    }

    return totalFields > 0 ? matchCount / totalFields : 0;
  }

  async checkPriceManipulation(equipment) {
    const comparables = await this.equipmentRepository.findComparables(
      equipment.make,
      equipment.model,
      equipment.year,
      { limit: 10 }
    );

    if (comparables.length < 3) return null;

    const prices = comparables.map(c => c.price).filter(p => p > 0);
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
    const stdDev = Math.sqrt(
      prices.reduce((sum, price) => sum + Math.pow(price - avgPrice, 2), 0) / prices.length
    );

    const deviation = Math.abs(equipment.price - avgPrice);
    
    if (deviation > stdDev * 3) {
      return {
        type: FraudSignalType.PRICE_MANIPULATION,
        confidence: Math.min(0.95, deviation / (stdDev * 4)),
        description: `Price significantly deviates from market average`,
        evidence: {
          listedPrice: equipment.price,
          marketAverage: Math.round(avgPrice),
          standardDeviation: Math.round(stdDev),
          deviationMultiple: (deviation / stdDev).toFixed(1)
        }
      };
    }

    if (equipment.price < avgPrice * 0.3) {
      return {
        type: FraudSignalType.PRICE_MANIPULATION,
        confidence: 0.8,
        description: 'Price appears too good to be true',
        evidence: {
          listedPrice: equipment.price,
          marketAverage: Math.round(avgPrice),
          percentBelowMarket: Math.round((1 - equipment.price / avgPrice) * 100)
        }
      };
    }

    return null;
  }

  checkFakeSerial(equipment) {
    if (!equipment.serialNumber) return null;

    const serial = equipment.serialNumber.toUpperCase();

    for (const pattern of this.knownFraudPatterns.serialPatterns) {
      if (pattern.test(serial)) {
        return {
          type: FraudSignalType.FAKE_SERIAL,
          confidence: 0.9,
          description: 'Serial number matches known fake pattern',
          evidence: {
            serialNumber: serial,
            pattern: pattern.toString()
          }
        };
      }
    }

    if (serial.length < 5 || serial.length > 20) {
      return {
        type: FraudSignalType.FAKE_SERIAL,
        confidence: 0.6,
        description: 'Serial number length is unusual',
        evidence: {
          serialNumber: serial,
          length: serial.length
        }
      };
    }

    if (!/[A-Z]/.test(serial) || !/[0-9]/.test(serial)) {
      return {
        type: FraudSignalType.FAKE_SERIAL,
        confidence: 0.5,
        description: 'Serial number format is suspicious',
        evidence: {
          serialNumber: serial,
          hasLetters: /[A-Z]/.test(serial),
          hasNumbers: /[0-9]/.test(serial)
        }
      };
    }

    return null;
  }

  checkSuspiciousContact(equipment) {
    const issues = [];

    if (equipment.contactEmail) {
      for (const pattern of this.knownFraudPatterns.suspiciousEmails) {
        if (pattern.test(equipment.contactEmail)) {
          issues.push({
            field: 'email',
            pattern: pattern.toString()
          });
        }
      }
    }

    if (equipment.contactPhone) {
      const phone = equipment.contactPhone.replace(/\D/g, '');
      for (const pattern of this.knownFraudPatterns.suspiciousPhones) {
        if (pattern.test(phone)) {
          issues.push({
            field: 'phone',
            pattern: pattern.toString()
          });
        }
      }
    }

    if (issues.length > 0) {
      return {
        type: FraudSignalType.SUSPICIOUS_CONTACT,
        confidence: Math.min(0.9, issues.length * 0.5),
        description: 'Contact information appears suspicious',
        evidence: {
          issues,
          email: equipment.contactEmail,
          phone: equipment.contactPhone
        }
      };
    }

    return null;
  }

  async checkLocationMismatch(equipment, context) {
    if (!equipment.location || !context.ipLocation) return null;

    const distance = this.calculateDistance(
      equipment.location,
      context.ipLocation
    );

    if (distance > 500) {
      const previousListings = await this.equipmentRepository.findByUser(
        context.userId,
        { limit: 5 }
      );

      const locations = previousListings
        .map(l => l.location)
        .filter(l => l);

      if (locations.length > 0) {
        const avgDistance = locations.reduce((sum, loc) => 
          sum + this.calculateDistance(equipment.location, loc), 0
        ) / locations.length;

        if (avgDistance > 300) {
          return {
            type: FraudSignalType.LOCATION_MISMATCH,
            confidence: Math.min(0.8, avgDistance / 1000),
            description: 'Location inconsistent with user history',
            evidence: {
              currentLocation: equipment.location,
              averageDistance: Math.round(avgDistance),
              previousLocations: locations.slice(0, 3)
            }
          };
        }
      }
    }

    return null;
  }

  calculateDistance(loc1, loc2) {
    if (!loc1.lat || !loc2.lat) return 0;
    
    const R = 6371;
    const dLat = (loc2.lat - loc1.lat) * Math.PI / 180;
    const dLon = (loc2.lon - loc1.lon) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(loc1.lat * Math.PI / 180) * Math.cos(loc2.lat * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    
    return R * c;
  }

  async checkRapidReposting(equipment, userId) {
    const recentDeleted = await this.equipmentRepository.findDeletedByUser(
      userId,
      { days: 3 }
    );

    for (const deleted of recentDeleted) {
      if (this.isSimilarListing(equipment, deleted)) {
        return {
          type: FraudSignalType.RAPID_REPOSTING,
          confidence: 0.7,
          description: 'Similar listing was recently deleted and reposted',
          evidence: {
            deletedId: deleted.id,
            deletedAt: deleted.deletedAt,
            similarity: this.calculateSimilarity(equipment, deleted)
          }
        };
      }
    }

    return null;
  }

  async checkImageFraud(equipment) {
    const signals = [];

    if (!equipment.images || equipment.images.length === 0) {
      return signals;
    }

    const reverseSearchResults = await this.performReverseImageSearch(
      equipment.images[0]
    );

    if (reverseSearchResults.foundElsewhere) {
      signals.push({
        type: FraudSignalType.STOLEN_IMAGES,
        confidence: reverseSearchResults.confidence,
        description: 'Images found on other websites',
        evidence: {
          sources: reverseSearchResults.sources,
          firstSeen: reverseSearchResults.firstSeen
        }
      });
    }

    return signals;
  }

  async performReverseImageSearch(imagePath) {
    return {
      foundElsewhere: false,
      confidence: 0,
      sources: [],
      firstSeen: null
    };
  }

  emitFraudMetrics(signals, equipment) {
    const highRiskSignals = signals.filter(s => s.confidence > 0.7);
    
    if (highRiskSignals.length > 0) {
      this.emit('fraud:detected', {
        equipmentId: equipment.id,
        signals: highRiskSignals,
        riskScore: Math.min(100, highRiskSignals.length * 30)
      });

      this.telemetryService.recordMetric('fraud.signals.detected', {
        count: highRiskSignals.length,
        types: highRiskSignals.map(s => s.type)
      });
    }
  }

  calculateRiskScore(signals) {
    if (signals.length === 0) return 0;

    const weightedScore = signals.reduce((score, signal) => {
      const weight = this.getSignalWeight(signal.type);
      return score + (signal.confidence * weight);
    }, 0);

    return Math.min(100, Math.round(weightedScore * 20));
  }

  getSignalWeight(signalType) {
    const weights = {
      [FraudSignalType.DUPLICATE_LISTING]: 3,
      [FraudSignalType.STOLEN_IMAGES]: 5,
      [FraudSignalType.PRICE_MANIPULATION]: 4,
      [FraudSignalType.FAKE_SERIAL]: 4,
      [FraudSignalType.SUSPICIOUS_CONTACT]: 2,
      [FraudSignalType.LOCATION_MISMATCH]: 2,
      [FraudSignalType.RAPID_REPOSTING]: 3,
      [FraudSignalType.WATERMARK_REMOVED]: 3,
      [FraudSignalType.TEXT_IMAGE_MISMATCH]: 2
    };

    return weights[signalType] || 1;
  }
}