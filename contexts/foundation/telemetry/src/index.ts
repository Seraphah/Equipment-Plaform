import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';

import { TraceManager } from './core/trace-manager.js';
import { MetricsCollector } from './core/metrics-collector.js';
import {
  TelemetryModule,
  TraceId,
  EventType,
  TimeWindow,
  DateRange,
  ConversionRate,
  HealthMetrics,
  UserBehaviorEvent,
  SessionMetrics,
  BehaviorTracker
} from './types.js';

export * from './types.js';
export { TraceManager } from './core/trace-manager.js';
export { MetricsCollector } from './core/metrics-collector.js';

export class TelemetryService implements TelemetryModule {
  private traceManager: TraceManager;
  private metricsCollector: MetricsCollector;
  private behaviorTracker: InMemoryBehaviorTracker;
  private sdk: NodeSDK;
  private initialized = false;

  constructor() {
    this.traceManager = new TraceManager();
    this.metricsCollector = new MetricsCollector();
    this.behaviorTracker = new InMemoryBehaviorTracker();
    this.sdk = this.createSDK();
  }

  private createSDK(): NodeSDK {
    return new NodeSDK({
      resource: new Resource({
        [SemanticResourceAttributes.SERVICE_NAME]: 'equipment-platform',
        [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
        [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development'
      }),
      instrumentations: [getNodeAutoInstrumentations()]
    });
  }

  /**
   * Initialize OpenTelemetry
   */
  initialize(): void {
    if (this.initialized) return;
    
    this.sdk.start();
    this.initialized = true;
    
    console.log('OpenTelemetry initialized successfully');
  }

  /**
   * Shutdown telemetry
   */
  async shutdown(): Promise<void> {
    if (!this.initialized) return;
    
    await this.sdk.shutdown();
    this.initialized = false;
    
    console.log('OpenTelemetry shutdown successfully');
  }

  startTrace(operation: string, attributes?: Record<string, any>): TraceId {
    return this.traceManager.startTrace(operation, attributes);
  }

  recordEvent(type: EventType, data: any, userId: string): void {
    const event: UserBehaviorEvent = {
      userId,
      sessionId: data.sessionId || 'unknown',
      eventType: `${type.category}.${type.action}`,
      timestamp: new Date().toISOString(),
      data,
      tenantId: data.tenantId || 'unknown'
    };

    this.behaviorTracker.track(event);
    
    // Also record as metric
    this.metricsCollector.incrementCounter('user_events_total', {
      category: type.category,
      action: type.action,
      resource: type.resource || 'unknown'
    });
  }

  calculateSLO(metric: string, window: TimeWindow): number {
    const slo = this.metricsCollector.calculateSLO(metric, window);
    return slo.current;
  }

  async getFunnel(steps: string[], dateRange: DateRange): Promise<ConversionRate> {
    return this.behaviorTracker.getFunnel(steps, dateRange);
  }

  getJobHealth(tenantId: string): HealthMetrics {
    // Mock implementation - in production would check actual job statuses
    const jobs = [
      {
        jobName: 'equipment-indexing',
        status: 'running' as const,
        lastRun: new Date().toISOString(),
        successRate: 99.5,
        averageDuration: 120000, // 2 minutes
        errors: []
      },
      {
        jobName: 'payment-processing',
        status: 'running' as const,
        lastRun: new Date().toISOString(),
        successRate: 99.9,
        averageDuration: 5000, // 5 seconds
        errors: []
      },
      {
        jobName: 'marketplace-sync',
        status: 'running' as const,
        lastRun: new Date().toISOString(),
        successRate: 98.0,
        averageDuration: 30000, // 30 seconds
        errors: ['Timeout on external API call']
      }
    ];

    const overallSuccessRate = jobs.reduce((sum, job) => sum + job.successRate, 0) / jobs.length;
    
    return {
      tenantId,
      jobs,
      overallHealth: overallSuccessRate > 99 ? 'healthy' : 
                    overallSuccessRate > 95 ? 'degraded' : 'unhealthy',
      lastUpdated: new Date().toISOString()
    };
  }

  recordMetric(name: string, value: number, labels?: Record<string, string>): void {
    this.metricsCollector.recordMetric(name, value, labels);
  }

  incrementCounter(name: string, labels?: Record<string, string>): void {
    this.metricsCollector.incrementCounter(name, labels);
  }

  recordHistogram(name: string, value: number, labels?: Record<string, string>): void {
    this.metricsCollector.recordHistogram(name, value, labels);
  }

  /**
   * Get trace manager instance
   */
  getTraceManager(): TraceManager {
    return this.traceManager;
  }

  /**
   * Get metrics collector instance
   */
  getMetricsCollector(): MetricsCollector {
    return this.metricsCollector;
  }

  /**
   * Get behavior tracker instance
   */
  getBehaviorTracker(): BehaviorTracker {
    return this.behaviorTracker;
  }

  /**
   * Record API request metrics
   */
  recordAPIRequest(
    method: string,
    path: string,
    statusCode: number,
    duration: number,
    tenantId?: string
  ): void {
    const labels = {
      method,
      path,
      status_code: statusCode.toString(),
      tenant_id: tenantId || 'unknown'
    };

    this.incrementCounter('api_requests_total', labels);
    this.recordHistogram('api_request_duration_ms', duration, labels);

    if (statusCode >= 400) {
      this.incrementCounter('api_errors_total', labels);
    }
  }

  /**
   * Record business event
   */
  recordBusinessEvent(
    eventType: string,
    value: number = 1,
    tenantId?: string,
    metadata?: Record<string, string>
  ): void {
    const labels = {
      event_type: eventType,
      tenant_id: tenantId || 'unknown',
      ...metadata
    };

    this.recordMetric(`business_events_${eventType}_total`, value, labels);
  }

  /**
   * Get system health overview
   */
  async getSystemHealth(): Promise<{
    telemetry: {
      initialized: boolean;
      activeTraces: number;
      totalMetrics: number;
    };
    metrics: any;
    traces: {
      activeCount: number;
      activeTraceIds: string[];
    };
    behavior: {
      totalEvents: number;
      activeSessions: number;
    };
  }> {
    return {
      telemetry: {
        initialized: this.initialized,
        activeTraces: this.traceManager.getActiveTracesCount(),
        totalMetrics: this.metricsCollector.getMetricStats().totalMetrics
      },
      metrics: this.metricsCollector.getMetricStats(),
      traces: {
        activeCount: this.traceManager.getActiveTracesCount(),
        activeTraceIds: this.traceManager.getActiveTraceIds()
      },
      behavior: {
        totalEvents: await this.behaviorTracker.getTotalEventCount(),
        activeSessions: await this.behaviorTracker.getActiveSessionCount()
      }
    };
  }
}

/**
 * Simple in-memory behavior tracker
 */
class InMemoryBehaviorTracker implements BehaviorTracker {
  private events: UserBehaviorEvent[] = [];
  private sessions = new Map<string, SessionMetrics>();

  async track(event: UserBehaviorEvent): Promise<void> {
    this.events.push(event);
    this.updateSession(event);
  }

  private updateSession(event: UserBehaviorEvent): void {
    let session = this.sessions.get(event.sessionId);
    
    if (!session) {
      session = {
        sessionId: event.sessionId,
        userId: event.userId,
        duration: 0,
        pageViews: 0,
        interactions: 0,
        conversionEvents: [],
        startTime: event.timestamp
      };
      this.sessions.set(event.sessionId, session);
    }

    // Update session metrics
    if (event.eventType.includes('page_view')) {
      session.pageViews++;
    } else if (event.eventType.includes('click') || event.eventType.includes('interaction')) {
      session.interactions++;
    } else if (event.eventType.includes('conversion')) {
      session.conversionEvents.push(event.eventType);
    }

    // Update duration
    const eventTime = new Date(event.timestamp).getTime();
    const startTime = new Date(session.startTime).getTime();
    session.duration = Math.round((eventTime - startTime) / 1000);
    session.endTime = event.timestamp;
  }

  async getFunnel(steps: string[], dateRange: DateRange): Promise<ConversionRate> {
    const relevantEvents = this.events.filter(event => {
      const eventTime = new Date(event.timestamp);
      return eventTime >= dateRange.start && eventTime <= dateRange.end;
    });

    const userSteps = new Map<string, Set<string>>();
    
    // Track which steps each user completed
    relevantEvents.forEach(event => {
      if (steps.includes(event.eventType)) {
        if (!userSteps.has(event.userId)) {
          userSteps.set(event.userId, new Set());
        }
        userSteps.get(event.userId)!.add(event.eventType);
      }
    });

    const funnelSteps = steps.map((step, index) => {
      const usersAtStep = Array.from(userSteps.values()).filter(userStepSet => 
        userStepSet.has(step)
      ).length;

      const previousStepUsers = index === 0 ? userSteps.size : 
        Array.from(userSteps.values()).filter(userStepSet => 
          userStepSet.has(steps[index - 1])
        ).length;

      return {
        step,
        users: usersAtStep,
        conversionFromPrevious: index === 0 ? 100 : 
          previousStepUsers > 0 ? (usersAtStep / previousStepUsers) * 100 : 0,
        dropoffFromPrevious: index === 0 ? 0 :
          previousStepUsers > 0 ? ((previousStepUsers - usersAtStep) / previousStepUsers) * 100 : 0
      };
    });

    const totalUsers = userSteps.size;
    const completedUsers = Array.from(userSteps.values()).filter(userStepSet => 
      steps.every(step => userStepSet.has(step))
    ).length;

    return {
      steps: funnelSteps,
      overallConversion: totalUsers > 0 ? (completedUsers / totalUsers) * 100 : 0,
      totalUsers
    };
  }

  async getSessionMetrics(sessionId: string): Promise<SessionMetrics> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return session;
  }

  async getUserJourney(userId: string, dateRange: DateRange): Promise<UserBehaviorEvent[]> {
    return this.events.filter(event => {
      const eventTime = new Date(event.timestamp);
      return event.userId === userId && 
             eventTime >= dateRange.start && 
             eventTime <= dateRange.end;
    }).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  async getTotalEventCount(): Promise<number> {
    return this.events.length;
  }

  async getActiveSessionCount(): Promise<number> {
    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);
    
    return Array.from(this.sessions.values()).filter(session => {
      const lastActivity = new Date(session.endTime || session.startTime);
      return lastActivity > oneHourAgo;
    }).length;
  }
}