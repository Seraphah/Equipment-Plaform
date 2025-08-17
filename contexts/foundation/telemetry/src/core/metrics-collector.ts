import { metrics } from '@opentelemetry/api';
import { PerformanceMetric, TelemetryCollector, MetricFilter, SLOMetric, TimeWindow } from '../types.js';

export class MetricsCollector implements TelemetryCollector {
  private meter = metrics.getMeter('equipment-platform');
  private storedMetrics = new Map<string, PerformanceMetric[]>();
  
  // OpenTelemetry instruments
  private counters = new Map<string, any>();
  private histograms = new Map<string, any>();
  private gauges = new Map<string, any>();

  constructor() {
    this.initializeDefaultMetrics();
  }

  private initializeDefaultMetrics(): void {
    // API metrics
    this.createCounter('api_requests_total', 'Total number of API requests');
    this.createCounter('api_errors_total', 'Total number of API errors');
    this.createHistogram('api_request_duration_ms', 'API request duration in milliseconds');
    
    // Business metrics
    this.createCounter('equipment_created_total', 'Total equipment items created');
    this.createCounter('deals_initiated_total', 'Total deals initiated');
    this.createCounter('payments_processed_total', 'Total payments processed');
    this.createHistogram('deal_completion_time_hours', 'Time to complete deals in hours');
    
    // System metrics
    this.createGauge('active_users', 'Number of active users');
    this.createGauge('storage_usage_bytes', 'Storage usage in bytes');
    this.createCounter('events_published_total', 'Total events published');
    this.createCounter('events_failed_total', 'Total failed events');
  }

  private createCounter(name: string, description: string) {
    const counter = this.meter.createCounter(name, { description });
    this.counters.set(name, counter);
    return counter;
  }

  private createHistogram(name: string, description: string) {
    const histogram = this.meter.createHistogram(name, { description });
    this.histograms.set(name, histogram);
    return histogram;
  }

  private createGauge(name: string, description: string) {
    const gauge = this.meter.createObservableGauge(name, { description });
    this.gauges.set(name, gauge);
    return gauge;
  }

  async collect(metric: PerformanceMetric): Promise<void> {
    // Store metric for later retrieval
    if (!this.storedMetrics.has(metric.name)) {
      this.storedMetrics.set(metric.name, []);
    }
    this.storedMetrics.get(metric.name)!.push(metric);
    
    // Also record in OpenTelemetry
    await this.recordInOpenTelemetry(metric);
  }

  private async recordInOpenTelemetry(metric: PerformanceMetric): Promise<void> {
    const { name, value, labels } = metric;
    
    // Try to record as counter
    if (this.counters.has(name)) {
      this.counters.get(name).add(value, labels);
      return;
    }
    
    // Try to record as histogram
    if (this.histograms.has(name)) {
      this.histograms.get(name).record(value, labels);
      return;
    }
    
    // Create dynamic counter if not exists
    if (!this.counters.has(name)) {
      this.createCounter(name, `Dynamic metric: ${name}`);
      this.counters.get(name).add(value, labels);
    }
  }

  async flush(): Promise<void> {
    // In a real implementation, this would flush metrics to external systems
    console.log('Flushing metrics...');
  }

  async getMetrics(filter?: MetricFilter): Promise<PerformanceMetric[]> {
    let allMetrics: PerformanceMetric[] = [];
    
    // Collect all stored metrics
    for (const metrics of this.storedMetrics.values()) {
      allMetrics.push(...metrics);
    }
    
    // Apply filters
    if (filter) {
      allMetrics = this.applyFilter(allMetrics, filter);
    }
    
    return allMetrics;
  }

  private applyFilter(metrics: PerformanceMetric[], filter: MetricFilter): PerformanceMetric[] {
    return metrics.filter(metric => {
      // Name filter
      if (filter.name && metric.name !== filter.name) {
        return false;
      }
      
      // Labels filter
      if (filter.labels) {
        for (const [key, value] of Object.entries(filter.labels)) {
          if (metric.labels[key] !== value) {
            return false;
          }
        }
      }
      
      // Time range filter
      if (filter.timeRange) {
        const metricTime = new Date(metric.timestamp);
        if (metricTime < filter.timeRange.start || metricTime > filter.timeRange.end) {
          return false;
        }
      }
      
      return true;
    }).slice(0, filter.limit);
  }

  /**
   * Record a counter metric
   */
  incrementCounter(name: string, labels?: Record<string, string>): void {
    this.recordMetric(name, 1, labels);
  }

  /**
   * Record a histogram metric
   */
  recordHistogram(name: string, value: number, labels?: Record<string, string>): void {
    this.recordMetric(name, value, labels);
  }

  /**
   * Record a generic metric
   */
  recordMetric(name: string, value: number, labels?: Record<string, string>): void {
    const metric: PerformanceMetric = {
      name,
      value,
      unit: this.getMetricUnit(name),
      timestamp: new Date().toISOString(),
      labels: labels || {}
    };
    
    this.collect(metric);
  }

  private getMetricUnit(name: string): string {
    if (name.includes('duration') || name.includes('time')) {
      if (name.includes('ms')) return 'milliseconds';
      if (name.includes('seconds')) return 'seconds';
      if (name.includes('hours')) return 'hours';
      return 'milliseconds';
    }
    
    if (name.includes('bytes')) return 'bytes';
    if (name.includes('count') || name.includes('total')) return 'count';
    if (name.includes('rate')) return 'rate';
    if (name.includes('percentage')) return 'percentage';
    
    return 'count';
  }

  /**
   * Calculate SLO for a metric
   */
  calculateSLO(metricName: string, window: TimeWindow): SLOMetric {
    const windowMetrics = this.storedMetrics.get(metricName) || [];
    const filteredMetrics = windowMetrics.filter(metric => {
      const timestamp = new Date(metric.timestamp);
      return timestamp >= window.start && timestamp <= window.end;
    });
    
    if (filteredMetrics.length === 0) {
      return {
        name: metricName,
        target: 99.9,
        current: 0,
        window,
        errorBudget: {
          total: 0,
          consumed: 0,
          remaining: 0
        }
      };
    }
    
    // Calculate success rate (assuming values are 0/1 for success/failure)
    const successCount = filteredMetrics.filter(m => m.value === 1).length;
    const totalCount = filteredMetrics.length;
    const successRate = (successCount / totalCount) * 100;
    
    const target = 99.9; // Default SLO target
    const errorBudgetTotal = ((100 - target) / 100) * totalCount;
    const errorBudgetConsumed = totalCount - successCount;
    const errorBudgetRemaining = Math.max(0, errorBudgetTotal - errorBudgetConsumed);
    
    return {
      name: metricName,
      target,
      current: successRate,
      window,
      errorBudget: {
        total: errorBudgetTotal,
        consumed: errorBudgetConsumed,
        remaining: errorBudgetRemaining
      }
    };
  }

  /**
   * Get aggregated metrics for a time window
   */
  getAggregatedMetrics(
    metricName: string,
    window: TimeWindow,
    aggregation: 'sum' | 'avg' | 'min' | 'max' | 'count' = 'avg'
  ): number {
    const windowMetrics = this.storedMetrics.get(metricName) || [];
    const filteredMetrics = windowMetrics.filter(metric => {
      const timestamp = new Date(metric.timestamp);
      return timestamp >= window.start && timestamp <= window.end;
    });
    
    if (filteredMetrics.length === 0) return 0;
    
    const values = filteredMetrics.map(m => m.value);
    
    switch (aggregation) {
      case 'sum':
        return values.reduce((sum, val) => sum + val, 0);
      case 'avg':
        return values.reduce((sum, val) => sum + val, 0) / values.length;
      case 'min':
        return Math.min(...values);
      case 'max':
        return Math.max(...values);
      case 'count':
        return values.length;
      default:
        return 0;
    }
  }

  /**
   * Get metric statistics
   */
  getMetricStats(): {
    totalMetrics: number;
    metricsByName: Record<string, number>;
    oldestMetric?: string;
    newestMetric?: string;
  } {
    let totalMetrics = 0;
    const metricsByName: Record<string, number> = {};
    let oldestTimestamp: string | undefined;
    let newestTimestamp: string | undefined;
    
    for (const [name, metrics] of this.storedMetrics.entries()) {
      metricsByName[name] = metrics.length;
      totalMetrics += metrics.length;
      
      metrics.forEach(metric => {
        if (!oldestTimestamp || metric.timestamp < oldestTimestamp) {
          oldestTimestamp = metric.timestamp;
        }
        if (!newestTimestamp || metric.timestamp > newestTimestamp) {
          newestTimestamp = metric.timestamp;
        }
      });
    }
    
    return {
      totalMetrics,
      metricsByName,
      oldestMetric: oldestTimestamp,
      newestMetric: newestTimestamp
    };
  }

  /**
   * Clear old metrics (for memory management)
   */
  clearOldMetrics(olderThanHours: number = 24): number {
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - olderThanHours);
    
    let deletedCount = 0;
    
    for (const [name, metrics] of this.storedMetrics.entries()) {
      const filteredMetrics = metrics.filter(metric => {
        const metricTime = new Date(metric.timestamp);
        const shouldDelete = metricTime < cutoffTime;
        if (shouldDelete) deletedCount++;
        return !shouldDelete;
      });
      
      this.storedMetrics.set(name, filteredMetrics);
    }
    
    return deletedCount;
  }
}