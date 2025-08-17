import Fuse from 'fuse.js';
import { MatchType } from '../types/index.js';
import { imageHash } from 'image-hash';
import { promisify } from 'util';

const getImageHash = promisify(imageHash);

export class DuplicateDetector {
  constructor(equipmentRepository) {
    this.equipmentRepository = equipmentRepository;
    this.fuseOptions = {
      keys: ['make', 'model', 'serialNumber'],
      threshold: 0.3,
      includeScore: true
    };
  }

  /**
   * @param {Object} equipment
   * @returns {Promise<import('../types/index.js').DuplicateMatch[]>}
   */
  async detectDuplicates(equipment) {
    const matches = [];
    
    if (equipment.serialNumber) {
      const exactMatch = await this.findBySerialNumber(equipment.serialNumber);
      if (exactMatch.length > 0) {
        matches.push(...exactMatch.map(match => ({
          equipmentId: match.id,
          confidence: 1.0,
          matchingFields: ['serialNumber'],
          matchType: MatchType.EXACT
        })));
      }
    }

    const fuzzyMatches = await this.findFuzzyMatches(equipment);
    matches.push(...fuzzyMatches);

    if (equipment.images && equipment.images.length > 0) {
      const imageMatches = await this.findImageMatches(equipment.images);
      matches.push(...imageMatches);
    }

    return this.deduplicateAndSort(matches);
  }

  async findBySerialNumber(serialNumber) {
    const normalized = serialNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return await this.equipmentRepository.findBySerialNumber(normalized);
  }

  async findFuzzyMatches(equipment) {
    const candidates = await this.equipmentRepository.findByMakeModel(
      equipment.make,
      equipment.model,
      equipment.year
    );

    if (candidates.length === 0) return [];

    const fuse = new Fuse(candidates, this.fuseOptions);
    const searchTerm = `${equipment.make} ${equipment.model} ${equipment.serialNumber || ''}`.trim();
    const results = fuse.search(searchTerm);

    return results
      .filter(result => result.score < 0.3)
      .map(result => ({
        equipmentId: result.item.id,
        confidence: 1 - result.score,
        matchingFields: this.identifyMatchingFields(equipment, result.item),
        matchType: MatchType.FUZZY
      }));
  }

  identifyMatchingFields(equipment1, equipment2) {
    const fields = ['make', 'model', 'year', 'hours', 'location'];
    const matching = [];

    for (const field of fields) {
      if (equipment1[field] && equipment2[field]) {
        if (field === 'hours') {
          const diff = Math.abs(equipment1[field] - equipment2[field]);
          if (diff < 100) matching.push(field);
        } else if (equipment1[field] === equipment2[field]) {
          matching.push(field);
        }
      }
    }

    return matching;
  }

  async findImageMatches(images) {
    const matches = [];
    
    for (const image of images) {
      try {
        const hash = await this.calculateImageHash(image);
        const similarImages = await this.equipmentRepository.findByImageHash(hash);
        
        for (const similar of similarImages) {
          const distance = this.hammingDistance(hash, similar.hash);
          if (distance < 10) {
            matches.push({
              equipmentId: similar.equipmentId,
              confidence: 1 - (distance / 64),
              matchingFields: ['image'],
              matchType: MatchType.PERCEPTUAL
            });
          }
        }
      } catch (error) {
        console.error('Error calculating image hash:', error);
      }
    }

    return matches;
  }

  async calculateImageHash(imagePath) {
    try {
      const hash = await getImageHash(imagePath, 16, true);
      return hash;
    } catch (error) {
      return null;
    }
  }

  hammingDistance(hash1, hash2) {
    if (!hash1 || !hash2 || hash1.length !== hash2.length) return 64;
    
    let distance = 0;
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] !== hash2[i]) distance++;
    }
    return distance;
  }

  deduplicateAndSort(matches) {
    const uniqueMatches = new Map();
    
    for (const match of matches) {
      const existing = uniqueMatches.get(match.equipmentId);
      if (!existing || match.confidence > existing.confidence) {
        uniqueMatches.set(match.equipmentId, match);
      }
    }

    return Array.from(uniqueMatches.values())
      .sort((a, b) => b.confidence - a.confidence);
  }

  calculateSimilarityScore(equipment1, equipment2) {
    const weights = {
      serialNumber: 0.4,
      make: 0.15,
      model: 0.15,
      year: 0.1,
      hours: 0.1,
      location: 0.1
    };

    let totalScore = 0;
    let totalWeight = 0;

    for (const [field, weight] of Object.entries(weights)) {
      if (equipment1[field] && equipment2[field]) {
        if (field === 'serialNumber' && equipment1[field] === equipment2[field]) {
          totalScore += weight;
        } else if (field === 'hours') {
          const diff = Math.abs(equipment1[field] - equipment2[field]);
          const similarity = Math.max(0, 1 - (diff / 1000));
          totalScore += weight * similarity;
        } else if (equipment1[field] === equipment2[field]) {
          totalScore += weight;
        }
        totalWeight += weight;
      }
    }

    return totalWeight > 0 ? totalScore / totalWeight : 0;
  }
}