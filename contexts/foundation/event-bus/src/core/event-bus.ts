import EventEmitter from 'eventemitter3';
import { ulid } from '@equipment-platform/events';
import {
  EventBus,
  EventHandler,
  Subscription,
  TopicConfig,
  EventStore,
  DeadLetterQueue,
  RetryPolicy,
  EventRouter,
  EventMetrics
} from '../types.js';
import { DomainEvent } from '@equipment-platform/events';

export class InMemoryEventBus implements EventBus {
  private emitter = new EventEmitter();
  private subscriptions = new Map<string, Subscription>();
  private topics = new Map<string, TopicConfig>();
  private eventStore: EventStore;
  private deadLetterQueue: DeadLetterQueue;
  private router: EventRouter;
  private metrics: EventMetrics;
  
  private retryPolicy: RetryPolicy = {
    maxRetries: 3,
    backoffStrategy: 'exponential',
    baseDelayMs: 1000,
    maxDelayMs: 30000
  };

  constructor(
    eventStore: EventStore,
    deadLetterQueue: DeadLetterQueue,
    router: EventRouter
  ) {
    this.eventStore = eventStore;
    this.deadLetterQueue = deadLetterQueue;
    this.router = router;
    this.metrics = this.initializeMetrics();
  }

  private initializeMetrics(): EventMetrics {
    return {
      eventsPublished: 0,
      eventsConsumed: 0,
      eventsFailed: 0,
      averageProcessingTime: 0,
      byEventType: {}
    };
  }

  async publish(event: DomainEvent): Promise<void> {
    try {
      // Store event
      await this.eventStore.store(event);
      
      // Route to appropriate topics
      const topics = this.router.route(event);
      
      // Emit to all subscribers
      const startTime = Date.now();
      
      // Emit to specific event type listeners
      this.emitter.emit(event.eventType, event);
      
      // Emit to wildcard listeners
      this.emitter.emit('*', event);
      
      // Emit to topic listeners
      for (const topic of topics) {
        this.emitter.emit(`topic:${topic}`, event);
      }
      
      // Update metrics
      this.updatePublishMetrics(event, Date.now() - startTime);
      
    } catch (error) {
      this.metrics.eventsFailed++;
      this.updateEventTypeMetrics(event.eventType, 'failed');
      throw error;
    }
  }

  async subscribe(eventType: string, handler: EventHandler): Promise<Subscription> {
    const subscription: Subscription = {
      id: `sub_${ulid()}`,
      eventType,
      handler,
      active: true
    };

    // Wrap handler with error handling and metrics
    const wrappedHandler = async (event: DomainEvent) => {
      if (!subscription.active) return;
      
      const startTime = Date.now();
      let retryCount = 0;
      
      while (retryCount <= this.retryPolicy.maxRetries) {
        try {
          await handler(event);
          
          // Update success metrics
          this.updateConsumeMetrics(event, Date.now() - startTime);
          return;
          
        } catch (error) {
          retryCount++;
          
          if (retryCount > this.retryPolicy.maxRetries) {
            // Send to dead letter queue
            await this.deadLetterQueue.add(event, error as Error, retryCount - 1);
            this.updateEventTypeMetrics(event.eventType, 'failed');
            return;
          }
          
          // Calculate retry delay
          const delay = this.calculateRetryDelay(retryCount);
          await this.sleep(delay);
        }
      }
    };

    // Register the wrapped handler
    this.emitter.on(eventType, wrappedHandler);
    this.subscriptions.set(subscription.id, subscription);
    
    return subscription;
  }

  async unsubscribe(subscription: Subscription): Promise<void> {
    subscription.active = false;
    this.emitter.removeAllListeners(subscription.eventType);
    this.subscriptions.delete(subscription.id);
  }

  async createTopic(topicName: string, config?: TopicConfig): Promise<void> {
    const topicConfig: TopicConfig = {
      retentionMs: 7 * 24 * 60 * 60 * 1000, // 7 days default
      partitions: 1,
      replicationFactor: 1,
      ...config
    };
    
    this.topics.set(topicName, topicConfig);
  }

  async deleteTopic(topicName: string): Promise<void> {
    this.topics.delete(topicName);
    // Remove all listeners for this topic
    this.emitter.removeAllListeners(`topic:${topicName}`);
  }

  getEventStore(): EventStore {
    return this.eventStore;
  }

  /**
   * Subscribe to multiple event types with a single handler
   */
  async subscribeToMultiple(
    eventTypes: string[],
    handler: EventHandler
  ): Promise<Subscription[]> {
    const subscriptions: Subscription[] = [];
    
    for (const eventType of eventTypes) {
      const subscription = await this.subscribe(eventType, handler);
      subscriptions.push(subscription);
    }
    
    return subscriptions;
  }

  /**
   * Subscribe to all events (wildcard subscription)
   */
  async subscribeToAll(handler: EventHandler): Promise<Subscription> {
    return this.subscribe('*', handler);
  }

  /**
   * Subscribe to a topic
   */
  async subscribeToTopic(topicName: string, handler: EventHandler): Promise<Subscription> {
    const subscription: Subscription = {
      id: `topic_sub_${ulid()}`,
      eventType: `topic:${topicName}`,
      handler,
      active: true
    };

    const wrappedHandler = async (event: DomainEvent) => {
      if (!subscription.active) return;
      
      try {
        await handler(event);
      } catch (error) {
        await this.deadLetterQueue.add(event, error as Error, 0);
      }
    };

    this.emitter.on(`topic:${topicName}`, wrappedHandler);
    this.subscriptions.set(subscription.id, subscription);
    
    return subscription;
  }

  /**
   * Get current metrics
   */
  getMetrics(): EventMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = this.initializeMetrics();
  }

  /**
   * Get active subscriptions
   */
  getSubscriptions(): Subscription[] {
    return Array.from(this.subscriptions.values()).filter(sub => sub.active);
  }

  /**
   * Get configured topics
   */
  getTopics(): Map<string, TopicConfig> {
    return new Map(this.topics);
  }

  // Private helper methods

  private calculateRetryDelay(retryCount: number): number {
    const { backoffStrategy, baseDelayMs, maxDelayMs } = this.retryPolicy;
    
    let delay: number;
    
    switch (backoffStrategy) {
      case 'linear':
        delay = baseDelayMs * retryCount;
        break;
      case 'exponential':
        delay = baseDelayMs * Math.pow(2, retryCount - 1);
        break;
      case 'fixed':
      default:
        delay = baseDelayMs;
    }
    
    return Math.min(delay, maxDelayMs);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private updatePublishMetrics(event: DomainEvent, processingTime: number): void {
    this.metrics.eventsPublished++;
    this.updateEventTypeMetrics(event.eventType, 'published', processingTime);
  }

  private updateConsumeMetrics(event: DomainEvent, processingTime: number): void {
    this.metrics.eventsConsumed++;
    this.updateAverageProcessingTime(processingTime);
    this.updateEventTypeMetrics(event.eventType, 'consumed', processingTime);
  }

  private updateEventTypeMetrics(
    eventType: string,
    operation: 'published' | 'consumed' | 'failed',
    processingTime?: number
  ): void {
    if (!this.metrics.byEventType[eventType]) {
      this.metrics.byEventType[eventType] = {
        published: 0,
        consumed: 0,
        failed: 0,
        avgProcessingTime: 0
      };
    }
    
    const typeMetrics = this.metrics.byEventType[eventType];
    typeMetrics[operation]++;
    
    if (processingTime !== undefined && operation === 'consumed') {
      const totalEvents = typeMetrics.consumed;
      const currentAvg = typeMetrics.avgProcessingTime;
      typeMetrics.avgProcessingTime = 
        (currentAvg * (totalEvents - 1) + processingTime) / totalEvents;
    }
  }

  private updateAverageProcessingTime(processingTime: number): void {
    const totalEvents = this.metrics.eventsConsumed;
    const currentAvg = this.metrics.averageProcessingTime;
    this.metrics.averageProcessingTime = 
      (currentAvg * (totalEvents - 1) + processingTime) / totalEvents;
  }
}