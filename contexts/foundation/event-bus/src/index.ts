import { InMemoryEventBus } from './core/event-bus.js';
import { InMemoryEventStore } from './core/event-store.js';
import { InMemoryDeadLetterQueue } from './core/dead-letter-queue.js';
import { DefaultEventRouter } from './core/event-router.js';

export * from './types.js';
export { InMemoryEventBus } from './core/event-bus.js';
export { InMemoryEventStore } from './core/event-store.js';
export { InMemoryDeadLetterQueue } from './core/dead-letter-queue.js';
export { DefaultEventRouter } from './core/event-router.js';

export class EventBusService {
  private eventBus: InMemoryEventBus;
  private eventStore: InMemoryEventStore;
  private deadLetterQueue: InMemoryDeadLetterQueue;
  private router: DefaultEventRouter;

  constructor() {
    this.eventStore = new InMemoryEventStore();
    this.deadLetterQueue = new InMemoryDeadLetterQueue();
    this.router = new DefaultEventRouter();
    this.eventBus = new InMemoryEventBus(
      this.eventStore,
      this.deadLetterQueue,
      this.router
    );
  }

  /**
   * Get the event bus instance
   */
  getBus(): InMemoryEventBus {
    return this.eventBus;
  }

  /**
   * Get the event store instance
   */
  getStore(): InMemoryEventStore {
    return this.eventStore;
  }

  /**
   * Get the dead letter queue instance
   */
  getDeadLetterQueue(): InMemoryDeadLetterQueue {
    return this.deadLetterQueue;
  }

  /**
   * Get the event router instance
   */
  getRouter(): DefaultEventRouter {
    return this.router;
  }

  /**
   * Get comprehensive system health
   */
  async getSystemHealth(): Promise<{
    eventBus: {
      activeSubscriptions: number;
      configuredTopics: number;
      metrics: any;
    };
    eventStore: {
      totalEvents: number;
      storageStats: any;
    };
    deadLetterQueue: {
      failedEvents: number;
      hasFailures: boolean;
      statistics: any;
    };
    router: {
      totalRoutes: number;
      routingStats: any;
      validationResult: any;
    };
  }> {
    return {
      eventBus: {
        activeSubscriptions: this.eventBus.getSubscriptions().length,
        configuredTopics: this.eventBus.getTopics().size,
        metrics: this.eventBus.getMetrics()
      },
      eventStore: {
        totalEvents: this.eventStore.getTotalEventCount(),
        storageStats: this.eventStore.getStorageStats()
      },
      deadLetterQueue: {
        failedEvents: this.deadLetterQueue.getStatistics().totalFailedEvents,
        hasFailures: this.deadLetterQueue.hasFailedEvents(),
        statistics: this.deadLetterQueue.getStatistics()
      },
      router: {
        totalRoutes: this.router.getRoutes().size,
        routingStats: this.router.getRoutingStats(),
        validationResult: this.router.validateRoutes()
      }
    };
  }

  /**
   * Perform system maintenance
   */
  async performMaintenance(options: {
    cleanupOldEvents?: boolean;
    eventRetentionDays?: number;
    cleanupFailedEvents?: boolean;
    failedEventRetentionDays?: number;
    resetMetrics?: boolean;
  } = {}): Promise<{
    eventsDeleted: number;
    failedEventsDeleted: number;
    metricsReset: boolean;
  }> {
    let eventsDeleted = 0;
    let failedEventsDeleted = 0;
    let metricsReset = false;

    // Cleanup old events
    if (options.cleanupOldEvents) {
      const retentionDays = options.eventRetentionDays || 30;
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
      
      eventsDeleted = await this.eventStore.cleanupOldEvents(cutoffDate.toISOString());
    }

    // Cleanup old failed events
    if (options.cleanupFailedEvents) {
      const retentionDays = options.failedEventRetentionDays || 7;
      failedEventsDeleted = await this.deadLetterQueue.cleanup(retentionDays);
    }

    // Reset metrics
    if (options.resetMetrics) {
      this.eventBus.resetMetrics();
      metricsReset = true;
    }

    return {
      eventsDeleted,
      failedEventsDeleted,
      metricsReset
    };
  }

  /**
   * Setup default event handlers for common patterns
   */
  setupDefaultHandlers(): void {
    // Setup logging handler for all events
    this.eventBus.subscribeToAll(async (event) => {
      console.log(`Event processed: ${event.eventType}`, {
        eventId: event.eventId,
        tenantId: event.tenantId,
        traceId: event.traceId,
        timestamp: event.eventTime
      });
    });

    // Setup error tracking for failed events
    this.eventBus.subscribe('*', async (event) => {
      // This would be caught by the error handling in the event bus
      // and automatically sent to dead letter queue
    });
  }
}