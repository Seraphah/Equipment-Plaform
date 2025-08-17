import { trace, context, SpanStatusCode, SpanKind } from '@opentelemetry/api';
import { ulid } from '@equipment-platform/events';
import { TraceId } from '../types.js';

export class TraceManager {
  private tracer = trace.getTracer('equipment-platform');
  private correlationIds = new Map<string, string>();

  /**
   * Start a new trace operation
   */
  startTrace(operation: string, attributes?: Record<string, any>): TraceId {
    const traceId = ulid();
    
    const span = this.tracer.startSpan(operation, {
      kind: SpanKind.SERVER,
      attributes: {
        'operation.name': operation,
        'trace.id': traceId,
        ...attributes
      }
    });

    // Store correlation
    this.correlationIds.set(traceId, span.spanContext().spanId);

    return {
      traceId,
      spanId: span.spanContext().spanId,
      
      finish: () => {
        span.end();
        this.correlationIds.delete(traceId);
      },
      
      addEvent: (name: string, eventAttributes?: Record<string, any>) => {
        span.addEvent(name, eventAttributes);
      },
      
      setStatus: (status: 'ok' | 'error', message?: string) => {
        if (status === 'ok') {
          span.setStatus({ code: SpanStatusCode.OK });
        } else {
          span.setStatus({ 
            code: SpanStatusCode.ERROR, 
            message: message || 'Operation failed' 
          });
        }
      },
      
      setAttribute: (key: string, value: string | number | boolean) => {
        span.setAttribute(key, value);
      }
    };
  }

  /**
   * Create a child span within an existing trace
   */
  createChildSpan(parentTraceId: string, operation: string): TraceId | null {
    const parentSpanId = this.correlationIds.get(parentTraceId);
    if (!parentSpanId) {
      return null;
    }

    // Create span context for parent
    const parentContext = trace.setSpanContext(
      context.active(),
      {
        traceId: parentTraceId,
        spanId: parentSpanId,
        traceFlags: 1
      } as any
    );

    const span = this.tracer.startSpan(operation, {
      kind: SpanKind.INTERNAL,
      attributes: {
        'operation.name': operation,
        'parent.trace.id': parentTraceId
      }
    }, parentContext);

    const childTraceId = ulid();
    this.correlationIds.set(childTraceId, span.spanContext().spanId);

    return {
      traceId: childTraceId,
      spanId: span.spanContext().spanId,
      
      finish: () => {
        span.end();
        this.correlationIds.delete(childTraceId);
      },
      
      addEvent: (name: string, eventAttributes?: Record<string, any>) => {
        span.addEvent(name, eventAttributes);
      },
      
      setStatus: (status: 'ok' | 'error', message?: string) => {
        if (status === 'ok') {
          span.setStatus({ code: SpanStatusCode.OK });
        } else {
          span.setStatus({ 
            code: SpanStatusCode.ERROR, 
            message: message || 'Operation failed' 
          });
        }
      },
      
      setAttribute: (key: string, value: string | number | boolean) => {
        span.setAttribute(key, value);
      }
    };
  }

  /**
   * Auto-instrument a function with tracing
   */
  async instrument<T>(
    operation: string,
    fn: (trace: TraceId) => Promise<T>,
    attributes?: Record<string, any>
  ): Promise<T> {
    const traceId = this.startTrace(operation, attributes);
    
    try {
      const result = await fn(traceId);
      traceId.setStatus('ok');
      return result;
    } catch (error) {
      traceId.setStatus('error', String(error));
      traceId.setAttribute('error.message', String(error));
      throw error;
    } finally {
      traceId.finish();
    }
  }

  /**
   * Get correlation ID for a trace
   */
  getCorrelationId(traceId: string): string | undefined {
    return this.correlationIds.get(traceId);
  }

  /**
   * Propagate trace context to external calls
   */
  getTraceHeaders(traceId: string): Record<string, string> {
    const spanId = this.correlationIds.get(traceId);
    if (!spanId) {
      return {};
    }

    return {
      'x-trace-id': traceId,
      'x-span-id': spanId,
      'traceparent': `00-${traceId}-${spanId}-01`
    };
  }

  /**
   * Extract trace context from incoming headers
   */
  extractTraceContext(headers: Record<string, string>): {
    traceId?: string;
    spanId?: string;
  } {
    const traceId = headers['x-trace-id'];
    const spanId = headers['x-span-id'];
    
    // Also try to parse traceparent header (W3C standard)
    const traceparent = headers['traceparent'];
    if (traceparent) {
      const parts = traceparent.split('-');
      if (parts.length >= 3) {
        return {
          traceId: parts[1],
          spanId: parts[2]
        };
      }
    }
    
    return { traceId, spanId };
  }

  /**
   * Get active traces count
   */
  getActiveTracesCount(): number {
    return this.correlationIds.size;
  }

  /**
   * Get all active trace IDs
   */
  getActiveTraceIds(): string[] {
    return Array.from(this.correlationIds.keys());
  }

  /**
   * Force cleanup of old traces (for memory management)
   */
  cleanup(): void {
    // In a real implementation, you'd track trace start times
    // and clean up traces older than a certain threshold
    this.correlationIds.clear();
  }
}