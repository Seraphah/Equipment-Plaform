import { ulid } from 'ulid';
import { ConsentPreferences, ConsentRecord } from '../types.js';
import { DomainEventCatalog } from '@equipment-platform/events';

export class ConsentRegistry {
  private consents = new Map<string, ConsentRecord[]>();
  
  constructor(private eventCatalog: DomainEventCatalog) {}

  /**
   * Record consent update
   */
  async updateConsent(
    userId: string,
    tenantId: string,
    preferences: ConsentPreferences,
    ipAddress: string,
    consentType: 'gdpr' | 'casl' | 'pipeda' = 'gdpr'
  ): Promise<ConsentRecord> {
    const consentRecord: ConsentRecord = {
      consentId: `consent_${ulid()}`,
      type: consentType,
      preferences,
      consentedAt: new Date().toISOString(),
      ipAddress,
      version: '1.0.0'
    };

    // Store consent record
    const key = `${tenantId}:${userId}`;
    const userConsents = this.consents.get(key) || [];
    userConsents.push(consentRecord);
    this.consents.set(key, userConsents);

    // Emit consent updated event
    const event = this.eventCatalog.createEvent(
      'identity.consent.updated',
      {
        userId,
        consentId: consentRecord.consentId,
        type: consentType,
        preferences,
        previousConsent: userConsents[userConsents.length - 2]?.consentId
      },
      tenantId,
      'auth-module',
      `consent_${ulid()}`
    );

    // In production, this would publish to event bus
    console.log('Consent event:', event);

    return consentRecord;
  }

  /**
   * Get current consent status
   */
  getCurrentConsent(
    userId: string,
    tenantId: string,
    consentType?: 'gdpr' | 'casl' | 'pipeda'
  ): ConsentRecord | undefined {
    const key = `${tenantId}:${userId}`;
    const userConsents = this.consents.get(key) || [];
    
    if (consentType) {
      return userConsents
        .filter(c => c.type === consentType)
        .sort((a, b) => b.consentedAt.localeCompare(a.consentedAt))[0];
    }
    
    return userConsents[userConsents.length - 1];
  }

  /**
   * Get consent history
   */
  getConsentHistory(
    userId: string,
    tenantId: string
  ): ConsentRecord[] {
    const key = `${tenantId}:${userId}`;
    return this.consents.get(key) || [];
  }

  /**
   * Check if user has valid consent
   */
  hasValidConsent(
    userId: string,
    tenantId: string,
    requiredConsents: Array<'marketing' | 'analytics' | 'thirdPartySharing'>
  ): boolean {
    const current = this.getCurrentConsent(userId, tenantId);
    if (!current) return false;

    for (const required of requiredConsents) {
      if (!current.preferences[required]) {
        return false;
      }
    }

    return true;
  }

  /**
   * Generate consent audit report
   */
  generateAuditReport(
    tenantId: string,
    startDate: Date,
    endDate: Date
  ): any {
    const report = {
      tenantId,
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString()
      },
      totalUpdates: 0,
      byType: {
        gdpr: 0,
        casl: 0,
        pipeda: 0
      },
      optIns: {
        marketing: 0,
        analytics: 0,
        thirdPartySharing: 0
      },
      optOuts: {
        marketing: 0,
        analytics: 0,
        thirdPartySharing: 0
      }
    };

    // Analyze all consents for tenant
    for (const [key, consents] of this.consents.entries()) {
      if (!key.startsWith(tenantId)) continue;

      for (const consent of consents) {
        const consentDate = new Date(consent.consentedAt);
        if (consentDate >= startDate && consentDate <= endDate) {
          report.totalUpdates++;
          report.byType[consent.type]++;

          // Track opt-ins/outs
          if (consent.preferences.marketing) report.optIns.marketing++;
          else report.optOuts.marketing++;

          if (consent.preferences.analytics) report.optIns.analytics++;
          else report.optOuts.analytics++;

          if (consent.preferences.thirdPartySharing) report.optIns.thirdPartySharing++;
          else report.optOuts.thirdPartySharing++;
        }
      }
    }

    return report;
  }

  /**
   * Export user consent data (GDPR requirement)
   */
  exportUserConsents(
    userId: string,
    tenantId: string
  ): any {
    const consents = this.getConsentHistory(userId, tenantId);
    
    return {
      userId,
      tenantId,
      exportDate: new Date().toISOString(),
      consents: consents.map(c => ({
        ...c,
        ipAddress: this.anonymizeIP(c.ipAddress) // Partially anonymize
      }))
    };
  }

  /**
   * Anonymize IP for privacy
   */
  private anonymizeIP(ip: string): string {
    const parts = ip.split('.');
    if (parts.length === 4) {
      parts[3] = '0'; // Zero out last octet
    }
    return parts.join('.');
  }
}