import Filter from 'bad-words';
import { ContentIssueType } from '../types/index.js';

export class ContentAnalyzer {
  constructor() {
    this.profanityFilter = new Filter();
    this.spamPatterns = this.initializeSpamPatterns();
    this.piiPatterns = this.initializePIIPatterns();
  }

  initializeSpamPatterns() {
    return [
      /\b(click here|buy now|limited time|act now|call now)\b/gi,
      /\b(100% guaranteed|risk free|no obligation)\b/gi,
      /\b(make money|earn cash|work from home)\b/gi,
      /\$\$\$/g,
      /!!!/g,
      /(.)\1{5,}/g,
      /https?:\/\/bit\.ly/gi,
      /https?:\/\/tinyurl/gi
    ];
  }

  initializePIIPatterns() {
    return {
      ssn: /\b\d{3}-\d{2}-\d{4}\b/g,
      creditCard: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
      email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      phone: /\b(\+?1?[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
      driverLicense: /\b[A-Z]\d{7,12}\b/g
    };
  }

  /**
   * @param {string} text
   * @returns {import('../types/index.js').TextAnalysis}
   */
  analyzeText(text) {
    if (!text || typeof text !== 'string') {
      return {
        isClean: true,
        containsProfanity: false,
        containsSpam: false,
        containsPII: false,
        flaggedTerms: [],
        spamScore: 0
      };
    }

    const profanityCheck = this.checkProfanity(text);
    const spamCheck = this.checkSpam(text);
    const piiCheck = this.checkPII(text);

    return {
      isClean: !profanityCheck.found && !spamCheck.isSpam && !piiCheck.found,
      containsProfanity: profanityCheck.found,
      containsSpam: spamCheck.isSpam,
      containsPII: piiCheck.found,
      flaggedTerms: [
        ...profanityCheck.terms,
        ...spamCheck.matches
      ],
      spamScore: spamCheck.score
    };
  }

  checkProfanity(text) {
    try {
      const isProfane = this.profanityFilter.isProfane(text);
      
      if (isProfane) {
        const cleaned = this.profanityFilter.clean(text);
        const terms = this.extractCensoredWords(text, cleaned);
        
        return {
          found: true,
          terms
        };
      }
    } catch (error) {
      console.error('Profanity check error:', error);
    }

    return {
      found: false,
      terms: []
    };
  }

  extractCensoredWords(original, cleaned) {
    const terms = [];
    const words = original.split(/\s+/);
    const cleanedWords = cleaned.split(/\s+/);

    for (let i = 0; i < words.length; i++) {
      if (cleanedWords[i] && cleanedWords[i].includes('*')) {
        terms.push(words[i]);
      }
    }

    return terms;
  }

  checkSpam(text) {
    let score = 0;
    const matches = [];

    for (const pattern of this.spamPatterns) {
      const found = text.match(pattern);
      if (found) {
        score += 20;
        matches.push(...found.slice(0, 3));
      }
    }

    const capsRatio = this.calculateCapsRatio(text);
    if (capsRatio > 0.5) {
      score += 30;
      matches.push('EXCESSIVE_CAPS');
    }

    const exclamationCount = (text.match(/!/g) || []).length;
    if (exclamationCount > 5) {
      score += 20;
      matches.push('EXCESSIVE_EXCLAMATION');
    }

    const urlCount = (text.match(/https?:\/\//gi) || []).length;
    if (urlCount > 3) {
      score += 15;
      matches.push('EXCESSIVE_URLS');
    }

    return {
      isSpam: score >= 50,
      score: Math.min(100, score),
      matches: [...new Set(matches)]
    };
  }

  calculateCapsRatio(text) {
    const letters = text.replace(/[^a-zA-Z]/g, '');
    if (letters.length === 0) return 0;
    
    const upperCount = (letters.match(/[A-Z]/g) || []).length;
    return upperCount / letters.length;
  }

  checkPII(text) {
    const found = [];
    const types = [];

    for (const [type, pattern] of Object.entries(this.piiPatterns)) {
      const matches = text.match(pattern);
      if (matches) {
        found.push(...matches);
        types.push(type);
      }
    }

    return {
      found: found.length > 0,
      types,
      matches: found.slice(0, 5)
    };
  }

  /**
   * @param {Object} equipment
   * @returns {import('../types/index.js').ModerationIssue[]}
   */
  analyzeContent(equipment) {
    const issues = [];

    const fieldsToCheck = [
      { field: 'description', required: false },
      { field: 'title', required: true },
      { field: 'sellerNotes', required: false }
    ];

    for (const { field, required } of fieldsToCheck) {
      const text = equipment[field];
      
      if (required && !text) {
        issues.push({
          category: 'content',
          severity: 'high',
          type: ContentIssueType.MISSING_INFO,
          description: `Required field '${field}' is missing`,
          field,
          evidence: null
        });
        continue;
      }

      if (text) {
        const analysis = this.analyzeText(text);
        
        if (analysis.containsProfanity) {
          issues.push({
            category: 'content',
            severity: 'high',
            type: ContentIssueType.PROFANITY,
            description: 'Profanity detected',
            field,
            evidence: analysis.flaggedTerms
          });
        }

        if (analysis.containsSpam) {
          issues.push({
            category: 'content',
            severity: 'medium',
            type: ContentIssueType.SPAM,
            description: 'Spam content detected',
            field,
            evidence: {
              score: analysis.spamScore,
              matches: analysis.flaggedTerms
            }
          });
        }

        if (analysis.containsPII) {
          issues.push({
            category: 'compliance',
            severity: 'high',
            type: ContentIssueType.PII_EXPOSED,
            description: 'Personal information exposed',
            field,
            evidence: 'PII detected (details hidden for privacy)'
          });
        }
      }
    }

    const qualityIssues = this.checkContentQuality(equipment);
    issues.push(...qualityIssues);

    return issues;
  }

  checkContentQuality(equipment) {
    const issues = [];

    if (equipment.description && equipment.description.length < 50) {
      issues.push({
        category: 'quality',
        severity: 'low',
        type: ContentIssueType.LOW_QUALITY,
        description: 'Description too short',
        field: 'description',
        evidence: {
          length: equipment.description.length,
          minimum: 50
        }
      });
    }

    if (equipment.title) {
      if (equipment.title.length < 10) {
        issues.push({
          category: 'quality',
          severity: 'medium',
          type: ContentIssueType.LOW_QUALITY,
          description: 'Title too short',
          field: 'title',
          evidence: {
            length: equipment.title.length,
            minimum: 10
          }
        });
      }

      if (equipment.title === equipment.title.toUpperCase()) {
        issues.push({
          category: 'quality',
          severity: 'low',
          type: ContentIssueType.LOW_QUALITY,
          description: 'Title is all caps',
          field: 'title',
          evidence: equipment.title
        });
      }
    }

    if (!equipment.images || equipment.images.length === 0) {
      issues.push({
        category: 'quality',
        severity: 'high',
        type: ContentIssueType.MISSING_INFO,
        description: 'No images provided',
        field: 'images',
        evidence: null
      });
    } else if (equipment.images.length < 3) {
      issues.push({
        category: 'quality',
        severity: 'medium',
        type: ContentIssueType.LOW_QUALITY,
        description: 'Insufficient images',
        field: 'images',
        evidence: {
          provided: equipment.images.length,
          recommended: 3
        }
      });
    }

    return issues;
  }

  detectMisleadingContent(equipment) {
    const issues = [];

    if (equipment.condition === 'New' && equipment.hours > 50) {
      issues.push({
        category: 'content',
        severity: 'high',
        type: ContentIssueType.MISLEADING,
        description: 'Condition marked as new but has significant hours',
        field: 'condition',
        evidence: {
          condition: equipment.condition,
          hours: equipment.hours
        }
      });
    }

    if (equipment.year) {
      const currentYear = new Date().getFullYear();
      if (equipment.year > currentYear + 1) {
        issues.push({
          category: 'content',
          severity: 'high',
          type: ContentIssueType.MISLEADING,
          description: 'Year is in the future',
          field: 'year',
          evidence: equipment.year
        });
      }
    }

    return issues;
  }
}