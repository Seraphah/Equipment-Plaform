import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { ulid } from 'ulid';
import { DomainEvent, EventSchema, EventCatalog, ValidationResult } from './types.js';

export class DomainEventCatalog implements EventCatalog {
  private schemas = new Map<string, EventSchema>();
  private ajv = new Ajv({ allErrors: true });

  constructor() {
    addFormats(this.ajv);
    this.setupBaseSchemas();
  }

  private setupBaseSchemas(): void {
    // Base event schema with required fields
    this.ajv.addSchema({
      $id: 'base-event',
      type: 'object',
      required: [
        'eventId', 'eventType', 'eventTime', 'producerId', 
        'tenantId', 'traceId', 'idempotencyKey', 'version', 'data'
      ],
      properties: {
        eventId: { type: 'string', pattern: '^[0-9A-HJKMNP-TV-Z]{26}$' }, // ULID format
        eventType: { type: 'string', pattern: '^[a-z]+\\.[a-z]+\\.[a-z]+$' },
        eventTime: { type: 'string', format: 'date-time' },
        producerId: { type: 'string', minLength: 1 },
        tenantId: { type: 'string', minLength: 1 },
        traceId: { type: 'string', minLength: 1 },
        idempotencyKey: { type: 'string', minLength: 1 },
        version: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$' },
        attributionId: { type: 'string' },
        data: { type: 'object' },
        metadata: {
          type: 'object',
          properties: {
            piiFields: { type: 'array', items: { type: 'string' } },
            retentionDays: { type: 'number', minimum: 1 },
            deprecatedAt: { type: 'string', format: 'date-time' },
            sunsetDate: { type: 'string', format: 'date-time' }
          }
        }
      }
    });
  }

  validateEvent(event: DomainEvent): ValidationResult {
    // First validate base structure
    const baseValid = this.ajv.validate('base-event', event);
    if (!baseValid) {
      return {
        valid: false,
        errors: this.ajv.errors?.map(err => `${err.instancePath}: ${err.message}`) || []
      };
    }

    // Then validate specific event schema if available
    const schema = this.getSchema(event.eventType, event.version);
    if (!schema) {
      return {
        valid: true,
        warnings: [`No specific schema found for ${event.eventType} v${event.version}`]
      };
    }

    const schemaValid = this.ajv.validate(schema.schema, event.data);
    if (!schemaValid) {
      return {
        valid: false,
        errors: this.ajv.errors?.map(err => `data${err.instancePath}: ${err.message}`) || []
      };
    }

    // Check for deprecation warnings
    const warnings: string[] = [];
    if (schema.schema.metadata?.deprecatedAt) {
      warnings.push(`Event type ${event.eventType} is deprecated since ${schema.schema.metadata.deprecatedAt}`);
    }

    return { valid: true, warnings: warnings.length > 0 ? warnings : undefined };
  }

  getSchema(eventType: string, version?: string): EventSchema | null {
    const key = version ? `${eventType}:${version}` : eventType;
    return this.schemas.get(key) || null;
  }

  registerSchema(schema: EventSchema): void {
    const key = `${schema.eventType}:${schema.version}`;
    
    // Validate schema itself
    const schemaValidator = this.ajv.compile({
      type: 'object',
      required: ['type', 'properties'],
      properties: {
        type: { const: 'object' },
        properties: { type: 'object' }
      }
    });

    if (!schemaValidator(schema.schema)) {
      throw new Error(`Invalid schema for ${schema.eventType}: ${JSON.stringify(schemaValidator.errors)}`);
    }

    this.schemas.set(key, schema);
    this.schemas.set(schema.eventType, schema); // Latest version shorthand
    
    // Add to AJV for validation
    this.ajv.addSchema(schema.schema, key);
  }

  deprecateSchema(eventType: string, version: string, sunsetDate: string): void {
    const key = `${eventType}:${version}`;
    const schema = this.schemas.get(key);
    
    if (!schema) {
      throw new Error(`Schema not found: ${key}`);
    }

    schema.schema.metadata = {
      ...schema.schema.metadata,
      deprecatedAt: new Date().toISOString(),
      sunsetDate
    };

    this.schemas.set(key, schema);
  }

  createEvent<T = any>(
    eventType: string,
    data: T,
    tenantId: string,
    producerId: string,
    traceId: string,
    version = '1.0.0'
  ): DomainEvent {
    const event: DomainEvent = {
      eventId: ulid(),
      eventType,
      eventTime: new Date().toISOString(),
      producerId,
      tenantId,
      traceId,
      idempotencyKey: ulid(),
      version,
      data: data as Record<string, any>
    };

    const validation = this.validateEvent(event);
    if (!validation.valid) {
      throw new Error(`Invalid event: ${validation.errors?.join(', ')}`);
    }

    return event;
  }

  getAllSchemas(): EventSchema[] {
    return Array.from(this.schemas.values());
  }

  getEventTypes(): string[] {
    return Array.from(new Set(
      Array.from(this.schemas.keys())
        .filter(key => !key.includes(':'))
    ));
  }
}