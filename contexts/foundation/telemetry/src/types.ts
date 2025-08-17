export interface TelemetryModule {
  startTrace(operation: string): TraceId;
  recordEvent(type: EventType, data: any, userId: string): void;
  calculateSLO(metric: string, window: TimeWindow): number;
  getFunnel(steps: string[], dateRange: DateRange): ConversionRate;
  getJobHealth(tenantId: string): HealthMetrics;
  recordMetric(name: string, value: number, labels?: Record<string, string>): void;
  incrementCounter(name: string, labels?: Record<string, string>): void;
  recordHistogram(name: string, value: number, labels?: Record<string, string>): void;
}

export interface TraceId {
  traceId: string;
  spanId: string;
  finish(): void;
  addEvent(name: string, attributes?: Record<string, any>): void;
  setStatus(status: 'ok' | 'error', message?: string): void;
  setAttribute(key: string, value: string | number | boolean): void;
}

export interface EventType {
  category: 'user' | 'system' | 'business' | 'performance';
  action: string;
  resource?: string;
}

export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface DateRange {
  start: Date;
  end: Date;
}

export interface ConversionRate {
  steps: FunnelStep[];
  overallConversion: number;
  totalUsers: number;
}

export interface FunnelStep {
  step: string;
  users: number;
  conversionFromPrevious?: number;
  dropoffFromPrevious?: number;
}

export interface HealthMetrics {
  tenantId: string;
  jobs: JobHealthMetric[];
  overallHealth: 'healthy' | 'degraded' | 'unhealthy';
  lastUpdated: string;
}

export interface JobHealthMetric {
  jobName: string;
  status: 'running' | 'failed' | 'stopped' | 'pending';
  lastRun: string;
  successRate: number;
  averageDuration: number;
  errors: string[];
}

export interface SLOMetric {
  name: string;
  target: number; // Target percentage (e.g., 99.9)
  current: number; // Current percentage
  window: TimeWindow;
  errorBudget: {
    total: number;
    consumed: number;
    remaining: number;
  };
}

export interface UserBehaviorEvent {
  userId: string;
  sessionId: string;
  eventType: string;
  timestamp: string;
  data: Record<string, any>;
  userAgent?: string;
  ipAddress?: string;
  tenantId: string;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: string;
  labels: Record<string, string>;
}

export interface AlertRule {
  id: string;
  name: string;
  metric: string;
  condition: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  window: number; // minutes
  enabled: boolean;
  actions: AlertAction[];
}

export interface AlertAction {
  type: 'email' | 'webhook' | 'slack';
  target: string;
  message?: string;
}

export interface ServiceLevelIndicator {
  name: string;
  description: string;
  query: string; // Metric query
  goodThreshold?: number;
  totalThreshold?: number;
}

export interface ServiceLevelObjective {
  name: string;
  description: string;
  indicator: ServiceLevelIndicator;
  target: number; // Percentage (e.g., 99.9)
  window: number; // Days
}

export interface TelemetryCollector {
  collect(metric: PerformanceMetric): Promise<void>;
  flush(): Promise<void>;
  getMetrics(filter?: MetricFilter): Promise<PerformanceMetric[]>;
}

export interface MetricFilter {
  name?: string;
  labels?: Record<string, string>;
  timeRange?: DateRange;
  limit?: number;
}

export interface BehaviorTracker {
  track(event: UserBehaviorEvent): Promise<void>;
  getFunnel(steps: string[], dateRange: DateRange): Promise<ConversionRate>;
  getSessionMetrics(sessionId: string): Promise<SessionMetrics>;
  getUserJourney(userId: string, dateRange: DateRange): Promise<UserBehaviorEvent[]>;
}

export interface SessionMetrics {
  sessionId: string;
  userId: string;
  duration: number; // seconds
  pageViews: number;
  interactions: number;
  conversionEvents: string[];
  startTime: string;
  endTime?: string;
}