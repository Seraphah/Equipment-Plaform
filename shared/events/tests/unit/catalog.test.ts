import { describe, it, expect, beforeEach } from 'vitest';
import { DomainEventCatalog } from '../../src/catalog.js';
import { DomainEvent, EventSchema } from '../../src/types.js';

describe('DomainEventCatalog', () => {
  let catalog: DomainEventCatalog;

  beforeEach(() => {
    catalog = new DomainEventCatalog();
  });

  describe('createEvent', () => {
    it('should create valid event with required fields', () => {
      const event = catalog.createEvent(
        'catalog.equipment.created',
        { equipmentId: 'eq-123' },
        'tenant-1',
        'catalog-service',
        'trace-1'
      );

      expect(event.eventId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/); // ULID format
      expect(event.eventType).toBe('catalog.equipment.created');
      expect(event.tenantId).toBe('tenant-1');
      expect(event.producerId).toBe('catalog-service');
      expect(event.traceId).toBe('trace-1');
      expect(event.version).toBe('1.0.0');
      expect(event.data).toEqual({ equipmentId: 'eq-123' });
    });

    it('should generate unique event IDs', () => {
      const event1 = catalog.createEvent('test.event.created', {}, 'tenant-1', 'service', 'trace-1');
      const event2 = catalog.createEvent('test.event.created', {}, 'tenant-1', 'service', 'trace-1');
      
      expect(event1.eventId).not.toBe(event2.eventId);
      expect(event1.idempotencyKey).not.toBe(event2.idempotencyKey);
    });
  });

  describe('validateEvent', () => {
    it('should validate event with all required fields', () => {
      const event: DomainEvent = {
        eventId: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
        eventType: 'catalog.equipment.created',
        eventTime: '2024-01-15T10:30:00.000Z',
        producerId: 'catalog-service',
        tenantId: 'tenant-1',
        traceId: 'trace-1',
        idempotencyKey: 'idem-1',
        version: '1.0.0',
        data: { equipmentId: 'eq-123' }
      };

      const result = catalog.validateEvent(event);
      expect(result.valid).toBe(true);
    });

    it('should reject event missing required fields', () => {
      const event: Partial<DomainEvent> = {
        eventId: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
        eventType: 'catalog.equipment.created',
        // missing other required fields
      };

      const result = catalog.validateEvent(event as DomainEvent);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });

    it('should reject event with invalid ULID format', () => {
      const event: DomainEvent = {
        eventId: 'invalid-ulid',
        eventType: 'catalog.equipment.created',
        eventTime: '2024-01-15T10:30:00.000Z',
        producerId: 'catalog-service',
        tenantId: 'tenant-1',
        traceId: 'trace-1',
        idempotencyKey: 'idem-1',
        version: '1.0.0',
        data: {}
      };

      const result = catalog.validateEvent(event);
      expect(result.valid).toBe(false);
      expect(result.errors?.[0]).toMatch(/eventId.*pattern/);
    });

    it('should reject event with invalid eventType format', () => {
      const event: DomainEvent = {
        eventId: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
        eventType: 'invalid-format',
        eventTime: '2024-01-15T10:30:00.000Z',
        producerId: 'catalog-service',
        tenantId: 'tenant-1',
        traceId: 'trace-1',
        idempotencyKey: 'idem-1',
        version: '1.0.0',
        data: {}
      };

      const result = catalog.validateEvent(event);
      expect(result.valid).toBe(false);
    });
  });

  describe('schema management', () => {
    it('should register and retrieve schemas', () => {
      const schema: EventSchema = {
        eventType: 'test.event.created',
        version: '1.0.0',
        schema: {
          type: 'object',
          properties: {
            testId: { type: 'string' }
          }
        },
        examples: []
      };

      catalog.registerSchema(schema);
      
      const retrieved = catalog.getSchema('test.event.created', '1.0.0');
      expect(retrieved).toEqual(schema);
      
      const latest = catalog.getSchema('test.event.created');
      expect(latest).toEqual(schema);
    });

    it('should deprecate schemas', () => {
      const schema: EventSchema = {
        eventType: 'test.event.created',
        version: '1.0.0',
        schema: {
          type: 'object',
          properties: {}
        },
        examples: []
      };

      catalog.registerSchema(schema);
      catalog.deprecateSchema('test.event.created', '1.0.0', '2024-12-31T23:59:59Z');
      
      const deprecated = catalog.getSchema('test.event.created', '1.0.0');
      expect(deprecated?.schema.metadata?.deprecatedAt).toBeDefined();
      expect(deprecated?.schema.metadata?.sunsetDate).toBe('2024-12-31T23:59:59Z');
    });

    it('should validate events against registered schemas', () => {
      const schema: EventSchema = {
        eventType: 'test.event.created',
        version: '1.0.0',
        schema: {
          type: 'object',
          required: ['testId'],
          properties: {
            testId: { type: 'string' }
          }
        },
        examples: []
      };

      catalog.registerSchema(schema);

      const validEvent = catalog.createEvent(
        'test.event.created',
        { testId: 'test-123' },
        'tenant-1',
        'service',
        'trace-1'
      );

      expect(() => catalog.createEvent(
        'test.event.created',
        { wrongField: 'value' },
        'tenant-1',
        'service',
        'trace-1'
      )).toThrow();
    });
  });
});