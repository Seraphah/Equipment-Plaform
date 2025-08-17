import { ulid } from '@equipment-platform/events';
import { DomainEvent } from '@equipment-platform/events';
import { DeadLetterQueue, DeadLetterFilter, FailedEvent } from '../types.js';

export class InMemoryDeadLetterQueue implements DeadLetterQueue {
  private failedEvents = new Map<string, FailedEvent>();
  private eventsByType = new Map<string, Set<string>>();
  private eventsByTenant = new Map<string, Set<string>>();

  async add(event: DomainEvent, error: Error, retryCount: number): Promise<void> {
    const failedEvent: FailedEvent = {
      event,
      error: error.message,
      failedAt: new Date().toISOString(),
      retryCount,
      lastRetryAt: retryCount > 0 ? new Date().toISOString() : undefined
    };

    const failedEventId = `failed_${ulid()}`;
    this.failedEvents.set(failedEventId, failedEvent);

    // Index by event type
    if (!this.eventsByType.has(event.eventType)) {
      this.eventsByType.set(event.eventType, new Set());
    }
    this.eventsByType.get(event.eventType)!.add(failedEventId);

    // Index by tenant
    if (!this.eventsByTenant.has(event.tenantId)) {
      this.eventsByTenant.set(event.tenantId, new Set());
    }
    this.eventsByTenant.get(event.tenantId)!.add(failedEventId);

    console.warn(`Event ${event.eventId} added to dead letter queue:`, {
      eventType: event.eventType,
      tenantId: event.tenantId,
      error: error.message,
      retryCount
    });
  }

  async getFailedEvents(filter?: DeadLetterFilter): Promise<FailedEvent[]> {
    let candidateIds: Set<string> = new Set(this.failedEvents.keys());

    // Apply filters
    if (filter?.eventType) {
      const typeIds = this.eventsByType.get(filter.eventType);
      if (!typeIds) return [];
      candidateIds = new Set([...candidateIds].filter(id => typeIds.has(id)));
    }

    if (filter?.tenantId) {
      const tenantIds = this.eventsByTenant.get(filter.tenantId);
      if (!tenantIds) return [];
      candidateIds = new Set([...candidateIds].filter(id => tenantIds.has(id)));
    }

    // Get actual failed events and apply remaining filters
    let results: FailedEvent[] = [];

    for (const failedEventId of candidateIds) {
      const failedEvent = this.failedEvents.get(failedEventId);
      if (!failedEvent) continue;

      // Apply timestamp filters
      if (filter?.fromTimestamp && failedEvent.failedAt < filter.fromTimestamp) continue;
      if (filter?.toTimestamp && failedEvent.failedAt > filter.toTimestamp) continue;

      results.push(failedEvent);
    }

    // Sort by failed timestamp (newest first)
    results.sort((a, b) => b.failedAt.localeCompare(a.failedAt));

    // Apply limit
    if (filter?.limit) {
      results = results.slice(0, filter.limit);
    }

    return results;
  }

  async retry(eventId: string): Promise<void> {
    // Find the failed event by original event ID
    let failedEventEntry: [string, FailedEvent] | undefined;

    for (const [failedId, failedEvent] of this.failedEvents.entries()) {
      if (failedEvent.event.eventId === eventId) {
        failedEventEntry = [failedId, failedEvent];
        break;
      }
    }

    if (!failedEventEntry) {
      throw new Error(`Failed event not found: ${eventId}`);
    }

    const [failedId, failedEvent] = failedEventEntry;

    // Update retry info
    failedEvent.retryCount++;
    failedEvent.lastRetryAt = new Date().toISOString();

    // In a real implementation, you would re-publish the event to the event bus
    // For now, we'll just log it
    console.log(`Retrying event ${eventId} (attempt ${failedEvent.retryCount})`);

    // You could implement a callback or event publisher here
    // await this.eventBus.publish(failedEvent.event);
  }

  async discard(eventId: string): Promise<void> {
    // Find and remove the failed event
    let failedEventId: string | undefined;

    for (const [failedId, failedEvent] of this.failedEvents.entries()) {
      if (failedEvent.event.eventId === eventId) {
        failedEventId = failedId;
        break;
      }
    }

    if (!failedEventId) {
      throw new Error(`Failed event not found: ${eventId}`);
    }

    const failedEvent = this.failedEvents.get(failedEventId)!;

    // Remove from main storage
    this.failedEvents.delete(failedEventId);

    // Remove from indexes
    this.eventsByType.get(failedEvent.event.eventType)?.delete(failedEventId);
    this.eventsByTenant.get(failedEvent.event.tenantId)?.delete(failedEventId);

    console.log(`Discarded failed event ${eventId}`);
  }

  /**
   * Get statistics about failed events
   */
  getStatistics(): {
    totalFailedEvents: number;
    byEventType: Record<string, number>;
    byTenant: Record<string, number>;
    byError: Record<string, number>;
    averageRetryCount: number;
  } {
    const stats = {
      totalFailedEvents: this.failedEvents.size,
      byEventType: {} as Record<string, number>,
      byTenant: {} as Record<string, number>,
      byError: {} as Record<string, number>,
      averageRetryCount: 0
    };

    let totalRetries = 0;

    for (const failedEvent of this.failedEvents.values()) {
      // Count by event type
      const eventType = failedEvent.event.eventType;
      stats.byEventType[eventType] = (stats.byEventType[eventType] || 0) + 1;

      // Count by tenant
      const tenantId = failedEvent.event.tenantId;
      stats.byTenant[tenantId] = (stats.byTenant[tenantId] || 0) + 1;

      // Count by error type
      const errorType = failedEvent.error.split(':')[0]; // Get error type before colon
      stats.byError[errorType] = (stats.byError[errorType] || 0) + 1;

      // Sum retry counts
      totalRetries += failedEvent.retryCount;
    }

    if (this.failedEvents.size > 0) {
      stats.averageRetryCount = totalRetries / this.failedEvents.size;
    }

    return stats;
  }

  /**
   * Cleanup old failed events
   */
  async cleanup(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
    const cutoffTimestamp = cutoffDate.toISOString();

    let cleanedCount = 0;
    const idsToRemove: string[] = [];

    for (const [failedId, failedEvent] of this.failedEvents.entries()) {
      if (failedEvent.failedAt < cutoffTimestamp) {
        idsToRemove.push(failedId);
      }
    }

    for (const failedId of idsToRemove) {
      const failedEvent = this.failedEvents.get(failedId);
      if (!failedEvent) continue;

      // Remove from main storage
      this.failedEvents.delete(failedId);

      // Remove from indexes
      this.eventsByType.get(failedEvent.event.eventType)?.delete(failedId);
      this.eventsByTenant.get(failedEvent.event.tenantId)?.delete(failedId);

      cleanedCount++;
    }

    return cleanedCount;
  }

  /**
   * Get all failed events for a specific tenant
   */
  async getFailedEventsByTenant(tenantId: string): Promise<FailedEvent[]> {
    return this.getFailedEvents({ tenantId });
  }

  /**
   * Retry all failed events for a specific event type
   */
  async retryAllOfType(eventType: string): Promise<number> {
    const failedEvents = await this.getFailedEvents({ eventType });
    let retriedCount = 0;

    for (const failedEvent of failedEvents) {
      try {
        await this.retry(failedEvent.event.eventId);
        retriedCount++;
      } catch (error) {
        console.error(`Failed to retry event ${failedEvent.event.eventId}:`, error);
      }
    }

    return retriedCount;
  }

  /**
   * Check if there are any failed events that need attention
   */
  hasFailedEvents(): boolean {
    return this.failedEvents.size > 0;
  }

  /**
   * Get the most recent failed events
   */
  async getRecentFailedEvents(limit: number = 10): Promise<FailedEvent[]> {
    return this.getFailedEvents({ limit });
  }
}