import { DomainEvent } from '@equipment-platform/events';

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe(eventType: string, handler: EventHandler): Promise<Subscription>;
  unsubscribe(subscription: Subscription): Promise<void>;
  createTopic(topicName: string, config?: TopicConfig): Promise<void>;
  deleteTopic(topicName: string): Promise<void>;
  getEventStore(): EventStore;
}

export interface EventHandler {
  (event: DomainEvent): Promise<void>;
}

export interface Subscription {
  id: string;
  eventType: string;
  handler: EventHandler;
  active: boolean;
}

export interface TopicConfig {
  retentionMs?: number; // How long to keep events
  partitions?: number; // Number of partitions for scaling
  replicationFactor?: number; // Replication for durability
}

export interface EventStore {
  store(event: DomainEvent): Promise<void>;
  getEvents(filter: EventFilter): Promise<DomainEvent[]>;
  replay(eventType: string, fromTimestamp?: string): AsyncIterableIterator<DomainEvent>;
  createSnapshot(aggregateId: string, snapshot: any): Promise<void>;
  getSnapshot(aggregateId: string): Promise<any>;
  getEventsByCorrelationId(traceId: string): Promise<DomainEvent[]>;
}

export interface EventFilter {
  eventType?: string;
  tenantId?: string;
  traceId?: string;
  fromTimestamp?: string;
  toTimestamp?: string;
  limit?: number;
  offset?: number;
}

export interface DeadLetterQueue {
  add(event: DomainEvent, error: Error, retryCount: number): Promise<void>;
  getFailedEvents(filter?: DeadLetterFilter): Promise<FailedEvent[]>;
  retry(eventId: string): Promise<void>;
  discard(eventId: string): Promise<void>;
}

export interface DeadLetterFilter {
  eventType?: string;
  tenantId?: string;
  fromTimestamp?: string;
  toTimestamp?: string;
  limit?: number;
}

export interface FailedEvent {
  event: DomainEvent;
  error: string;
  failedAt: string;
  retryCount: number;
  lastRetryAt?: string;
}

export interface RetryPolicy {
  maxRetries: number;
  backoffStrategy: 'linear' | 'exponential' | 'fixed';
  baseDelayMs: number;
  maxDelayMs: number;
}

export interface EventRouter {
  route(event: DomainEvent): string[]; // Returns topic names
  addRoute(eventType: string, topics: string[]): void;
  removeRoute(eventType: string): void;
}

export interface EventMetrics {
  eventsPublished: number;
  eventsConsumed: number;
  eventsFailed: number;
  averageProcessingTime: number;
  byEventType: Record<string, {
    published: number;
    consumed: number;
    failed: number;
    avgProcessingTime: number;
  }>;
}

export interface EventProjection {
  name: string;
  eventTypes: string[];
  handler: ProjectionHandler;
  state: any;
  lastProcessedEvent?: string;
}

export interface ProjectionHandler {
  (state: any, event: DomainEvent): any;
}