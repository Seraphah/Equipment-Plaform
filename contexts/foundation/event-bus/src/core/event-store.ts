import { DomainEvent } from '@equipment-platform/events';
import { EventStore, EventFilter } from '../types.js';

export class InMemoryEventStore implements EventStore {
  private events = new Map<string, DomainEvent>();
  private eventsByType = new Map<string, Set<string>>();
  private eventsByTenant = new Map<string, Set<string>>();
  private eventsByTrace = new Map<string, Set<string>>();
  private snapshots = new Map<string, any>();
  private eventOrder: string[] = [];

  async store(event: DomainEvent): Promise<void> {
    // Store the event
    this.events.set(event.eventId, event);
    this.eventOrder.push(event.eventId);
    
    // Index by event type
    if (!this.eventsByType.has(event.eventType)) {
      this.eventsByType.set(event.eventType, new Set());
    }
    this.eventsByType.get(event.eventType)!.add(event.eventId);
    
    // Index by tenant
    if (!this.eventsByTenant.has(event.tenantId)) {
      this.eventsByTenant.set(event.tenantId, new Set());
    }
    this.eventsByTenant.get(event.tenantId)!.add(event.eventId);
    
    // Index by trace ID
    if (!this.eventsByTrace.has(event.traceId)) {
      this.eventsByTrace.set(event.traceId, new Set());
    }
    this.eventsByTrace.get(event.traceId)!.add(event.eventId);
  }

  async getEvents(filter: EventFilter): Promise<DomainEvent[]> {
    let candidateIds: Set<string> = new Set(this.eventOrder);
    
    // Apply filters to narrow down candidates
    if (filter.eventType) {
      const typeIds = this.eventsByType.get(filter.eventType);
      if (!typeIds) return [];
      candidateIds = new Set([...candidateIds].filter(id => typeIds.has(id)));
    }
    
    if (filter.tenantId) {
      const tenantIds = this.eventsByTenant.get(filter.tenantId);
      if (!tenantIds) return [];
      candidateIds = new Set([...candidateIds].filter(id => tenantIds.has(id)));
    }
    
    if (filter.traceId) {
      const traceIds = this.eventsByTrace.get(filter.traceId);
      if (!traceIds) return [];
      candidateIds = new Set([...candidateIds].filter(id => traceIds.has(id)));
    }
    
    // Get actual events and apply remaining filters
    let results: DomainEvent[] = [];
    
    for (const eventId of candidateIds) {
      const event = this.events.get(eventId);
      if (!event) continue;
      
      // Apply timestamp filters
      if (filter.fromTimestamp && event.eventTime < filter.fromTimestamp) continue;
      if (filter.toTimestamp && event.eventTime > filter.toTimestamp) continue;
      
      results.push(event);
    }
    
    // Sort by timestamp
    results.sort((a, b) => a.eventTime.localeCompare(b.eventTime));
    
    // Apply pagination
    const offset = filter.offset || 0;
    const limit = filter.limit || results.length;
    
    return results.slice(offset, offset + limit);
  }

  async *replay(
    eventType: string,
    fromTimestamp?: string
  ): AsyncIterableIterator<DomainEvent> {
    const typeIds = this.eventsByType.get(eventType);
    if (!typeIds) return;
    
    // Get events in chronological order
    const events: DomainEvent[] = [];
    
    for (const eventId of this.eventOrder) {
      if (!typeIds.has(eventId)) continue;
      
      const event = this.events.get(eventId);
      if (!event) continue;
      
      if (fromTimestamp && event.eventTime < fromTimestamp) continue;
      
      events.push(event);
    }
    
    // Yield events one by one
    for (const event of events) {
      yield event;
    }
  }

  async createSnapshot(aggregateId: string, snapshot: any): Promise<void> {
    this.snapshots.set(aggregateId, {
      ...snapshot,
      createdAt: new Date().toISOString(),
      aggregateId
    });
  }

  async getSnapshot(aggregateId: string): Promise<any> {
    return this.snapshots.get(aggregateId) || null;
  }

  async getEventsByCorrelationId(traceId: string): Promise<DomainEvent[]> {
    const traceIds = this.eventsByTrace.get(traceId);
    if (!traceIds) return [];
    
    const events: DomainEvent[] = [];
    
    for (const eventId of traceIds) {
      const event = this.events.get(eventId);
      if (event) {
        events.push(event);
      }
    }
    
    // Sort by timestamp
    return events.sort((a, b) => a.eventTime.localeCompare(b.eventTime));
  }

  /**
   * Get all events (for debugging/admin)
   */
  async getAllEvents(): Promise<DomainEvent[]> {
    return this.eventOrder
      .map(id => this.events.get(id))
      .filter((event): event is DomainEvent => event !== undefined);
  }

  /**
   * Get event count by type
   */
  getEventCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    
    for (const [eventType, eventIds] of this.eventsByType.entries()) {
      counts[eventType] = eventIds.size;
    }
    
    return counts;
  }

  /**
   * Get total event count
   */
  getTotalEventCount(): number {
    return this.events.size;
  }

  /**
   * Get events by tenant
   */
  async getEventsByTenant(tenantId: string, limit?: number): Promise<DomainEvent[]> {
    return this.getEvents({
      tenantId,
      limit
    });
  }

  /**
   * Delete events older than specified date (for retention)
   */
  async cleanupOldEvents(beforeTimestamp: string): Promise<number> {
    let deletedCount = 0;
    const idsToDelete: string[] = [];
    
    for (const [eventId, event] of this.events.entries()) {
      if (event.eventTime < beforeTimestamp) {
        idsToDelete.push(eventId);
      }
    }
    
    for (const eventId of idsToDelete) {
      const event = this.events.get(eventId);
      if (!event) continue;
      
      // Remove from main storage
      this.events.delete(eventId);
      
      // Remove from indexes
      this.eventsByType.get(event.eventType)?.delete(eventId);
      this.eventsByTenant.get(event.tenantId)?.delete(eventId);
      this.eventsByTrace.get(event.traceId)?.delete(eventId);
      
      // Remove from order
      const orderIndex = this.eventOrder.indexOf(eventId);
      if (orderIndex !== -1) {
        this.eventOrder.splice(orderIndex, 1);
      }
      
      deletedCount++;
    }
    
    return deletedCount;
  }

  /**
   * Get storage statistics
   */
  getStorageStats(): {
    totalEvents: number;
    totalSnapshots: number;
    eventsByType: Record<string, number>;
    eventsByTenant: Record<string, number>;
    oldestEvent?: string;
    newestEvent?: string;
  } {
    const stats = {
      totalEvents: this.events.size,
      totalSnapshots: this.snapshots.size,
      eventsByType: {} as Record<string, number>,
      eventsByTenant: {} as Record<string, number>,
      oldestEvent: undefined as string | undefined,
      newestEvent: undefined as string | undefined
    };
    
    // Count by type
    for (const [eventType, eventIds] of this.eventsByType.entries()) {
      stats.eventsByType[eventType] = eventIds.size;
    }
    
    // Count by tenant
    for (const [tenantId, eventIds] of this.eventsByTenant.entries()) {
      stats.eventsByTenant[tenantId] = eventIds.size;
    }
    
    // Find oldest and newest events
    if (this.eventOrder.length > 0) {
      const oldestEvent = this.events.get(this.eventOrder[0]);
      const newestEvent = this.events.get(this.eventOrder[this.eventOrder.length - 1]);
      
      stats.oldestEvent = oldestEvent?.eventTime;
      stats.newestEvent = newestEvent?.eventTime;
    }
    
    return stats;
  }
}