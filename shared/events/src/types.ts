export interface DomainEvent {
  eventId: string;              // ULID/UUID v7
  eventType: string;           // namespaced: 'catalog.equipment.created'
  eventTime: string;           // ISO 8601
  producerId: string;          // service identifier
  tenantId: string;           // isolation scope
  traceId: string;            // correlation across services
  idempotencyKey: string;     // deduplication
  version: string;            // schema version
  attributionId?: string;     // Phase 2 - partner tracking
  data: Record<string, any>;  // event payload
  metadata?: {
    piiFields?: string[];     // fields containing PII for scrubbing
    retentionDays?: number;   // retention policy override
    deprecatedAt?: string;    // deprecation notice
    sunsetDate?: string;      // removal date
  };
}

export interface EventSchema {
  eventType: string;
  version: string;
  schema: Record<string, any>; // JSON Schema
  examples: DomainEvent[];
  changelog?: string[];
}

export interface EventCatalog {
  validateEvent(event: DomainEvent): ValidationResult;
  getSchema(eventType: string, version?: string): EventSchema | null;
  registerSchema(schema: EventSchema): void;
  deprecateSchema(eventType: string, version: string, sunsetDate: string): void;
}

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  warnings?: string[];
}

export type EventType = 
  // Identity & Access Context
  | 'identity.user.created'
  | 'identity.role.assigned'
  | 'identity.session.started'
  | 'identity.consent.updated'
  
  // Catalog Context
  | 'catalog.equipment.created'
  | 'catalog.spec.updated'
  | 'catalog.media.uploaded'
  | 'catalog.fraud.detected'
  
  // Valuation Context
  | 'valuation.price.calculated'
  | 'valuation.comparable.found'
  | 'valuation.quality.failed'
  | 'valuation.benchmark.generated'
  
  // Distribution Context
  | 'distribution.listing.published'
  | 'distribution.marketplace.synced'
  | 'distribution.search.indexed'
  | 'distribution.ad.campaign.started'
  | 'distribution.placement.auctioned'
  
  // Sales Context
  | 'sales.deal.initiated'
  | 'sales.state.transitioned'
  | 'sales.payment.instructions.sent'
  | 'sales.wire.received'
  | 'sales.funds.verified'
  | 'sales.funds.released'
  | 'sales.partner.service.requested'
  | 'sales.quote.received'
  
  // Foundation Context
  | 'foundation.storage.quota.exceeded'
  | 'foundation.notification.sent'
  | 'foundation.config.updated'
  | 'foundation.subscription.activated'
  | 'foundation.partner.onboarded'
  | 'foundation.attribution.tracked';