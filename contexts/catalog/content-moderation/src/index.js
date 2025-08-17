import { EventEmitter } from 'events';
import { FraudDetector } from './core/fraud-detector.js';
import { ContentAnalyzer } from './core/content-analyzer.js';
import { ImageAnalyzer } from './core/image-analyzer.js';
import { ModerationCategory, ModerationSeverity } from './types/index.js';

export * from './types/index.js';

export class ContentModerationModule extends EventEmitter {
  constructor({ equipmentRepository, telemetryService }) {
    super();
    this.fraudDetector = new FraudDetector(equipmentRepository, telemetryService);
    this.contentAnalyzer = new ContentAnalyzer();
    this.imageAnalyzer = new ImageAnalyzer();
    
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.fraudDetector.on('fraud:detected', (event) => {
      this.emit('moderation:fraudDetected', event);
    });
  }

  /**
   * Complete moderation pipeline
   * @param {Object} equipment
   * @param {Object} context
   * @returns {Promise<import('./types/index.js').ModerationResult>}
   */
  async moderate(equipment, context = {}) {
    const issues = [];
    const fraudSignals = await this.fraudDetector.detectFraudSignals(equipment, context);
    
    const contentIssues = this.contentAnalyzer.analyzeContent(equipment);
    issues.push(...contentIssues);

    const misleadingIssues = this.contentAnalyzer.detectMisleadingContent(equipment);
    issues.push(...misleadingIssues);

    const imageIssues = await this.analyzeImages(equipment.images || []);
    issues.push(...imageIssues);

    const riskScore = this.calculateRiskScore(issues, fraudSignals);
    const approved = this.shouldApprove(issues, fraudSignals, riskScore);

    const result = {
      approved,
      riskScore,
      issues,
      fraudSignals,
      metadata: {
        moderatedAt: new Date(),
        moderationVersion: '1.0.0',
        context
      }
    };

    this.emitModerationResult(result, equipment);

    return result;
  }

  async analyzeImages(imagePaths) {
    const issues = [];

    if (!imagePaths || imagePaths.length === 0) {
      return issues;
    }

    for (const [index, imagePath] of imagePaths.entries()) {
      const analysis = await this.imageAnalyzer.analyzeImage(imagePath);

      if (!analysis.isValid) {
        issues.push({
          category: ModerationCategory.QUALITY,
          severity: ModerationSeverity.HIGH,
          type: 'invalid_image',
          description: `Image ${index + 1} is invalid or corrupted`,
          field: `images[${index}]`,
          evidence: analysis.metadata
        });
      }

      if (analysis.containsWatermark) {
        issues.push({
          category: ModerationCategory.CONTENT,
          severity: ModerationSeverity.HIGH,
          type: 'watermark',
          description: `Image ${index + 1} contains watermark`,
          field: `images[${index}]`,
          evidence: analysis.metadata.watermark
        });
      }

      if (analysis.isStockPhoto) {
        issues.push({
          category: ModerationCategory.FRAUD,
          severity: ModerationSeverity.MEDIUM,
          type: 'stock_photo',
          description: `Image ${index + 1} appears to be a stock photo`,
          field: `images[${index}]`,
          evidence: analysis.metadata
        });
      }

      if (analysis.hasManipulation) {
        issues.push({
          category: ModerationCategory.FRAUD,
          severity: ModerationSeverity.HIGH,
          type: 'manipulated',
          description: `Image ${index + 1} shows signs of manipulation`,
          field: `images[${index}]`,
          evidence: analysis.metadata.manipulation
        });
      }

      if (analysis.quality < 50) {
        issues.push({
          category: ModerationCategory.QUALITY,
          severity: ModerationSeverity.LOW,
          type: 'low_quality',
          description: `Image ${index + 1} has low quality`,
          field: `images[${index}]`,
          evidence: {
            quality: analysis.quality
          }
        });
      }
    }

    return issues;
  }

  calculateRiskScore(issues, fraudSignals) {
    let score = 0;

    for (const issue of issues) {
      const severityScore = {
        [ModerationSeverity.HIGH]: 30,
        [ModerationSeverity.MEDIUM]: 15,
        [ModerationSeverity.LOW]: 5
      };
      
      score += severityScore[issue.severity] || 0;
    }

    const fraudScore = this.fraudDetector.calculateRiskScore(fraudSignals);
    score += fraudScore;

    return Math.min(100, score);
  }

  shouldApprove(issues, fraudSignals, riskScore) {
    const highSeverityIssues = issues.filter(i => i.severity === ModerationSeverity.HIGH);
    
    if (highSeverityIssues.length > 0) {
      return false;
    }

    const highConfidenceFraud = fraudSignals.filter(s => s.confidence > 0.8);
    if (highConfidenceFraud.length > 0) {
      return false;
    }

    if (riskScore > 70) {
      return false;
    }

    return true;
  }

  emitModerationResult(result, equipment) {
    if (!result.approved) {
      this.emit('moderation:rejected', {
        equipmentId: equipment.id,
        riskScore: result.riskScore,
        issueCount: result.issues.length,
        fraudSignalCount: result.fraudSignals.length
      });
    } else if (result.riskScore > 30) {
      this.emit('moderation:flagged', {
        equipmentId: equipment.id,
        riskScore: result.riskScore,
        requiresReview: true
      });
    } else {
      this.emit('moderation:approved', {
        equipmentId: equipment.id,
        riskScore: result.riskScore
      });
    }
  }

  /**
   * Analyze text content only
   * @param {string} text
   * @returns {import('./types/index.js').TextAnalysis}
   */
  analyzeText(text) {
    return this.contentAnalyzer.analyzeText(text);
  }

  /**
   * Analyze image only
   * @param {string} imagePath
   * @returns {Promise<import('./types/index.js').ImageAnalysis>}
   */
  async analyzeImage(imagePath) {
    return await this.imageAnalyzer.analyzeImage(imagePath);
  }

  /**
   * Detect fraud signals only
   * @param {Object} equipment
   * @param {Object} context
   * @returns {Promise<import('./types/index.js').FraudSignal[]>}
   */
  async detectFraud(equipment, context = {}) {
    return await this.fraudDetector.detectFraudSignals(equipment, context);
  }

  /**
   * Check for duplicate listings
   * @param {Object} equipment
   * @param {string} userId
   * @returns {Promise<boolean>}
   */
  async checkForDuplicates(equipment, userId) {
    const signal = await this.fraudDetector.checkDuplicateListing(equipment, userId);
    return signal !== null;
  }

  /**
   * Validate price reasonableness
   * @param {Object} equipment
   * @returns {Promise<import('./types/index.js').PriceAnalysis>}
   */
  async analyzePricing(equipment) {
    const signal = await this.fraudDetector.checkPriceManipulation(equipment);
    
    if (signal && signal.evidence) {
      return {
        isReasonable: signal.confidence < 0.5,
        expectedMin: signal.evidence.marketAverage * 0.7,
        expectedMax: signal.evidence.marketAverage * 1.3,
        deviation: signal.evidence.deviationMultiple || 0,
        analysis: signal.description
      };
    }

    return {
      isReasonable: true,
      expectedMin: 0,
      expectedMax: 0,
      deviation: 0,
      analysis: 'Insufficient data for price analysis'
    };
  }

  async cleanup() {
    await this.imageAnalyzer.cleanup();
  }
}