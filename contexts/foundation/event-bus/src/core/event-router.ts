import { DomainEvent } from '@equipment-platform/events';
import { EventRouter } from '../types.js';

export class DefaultEventRouter implements EventRouter {
  private routes = new Map<string, string[]>();
  private patterns = new Map<string, string[]>(); // For pattern-based routing

  constructor() {
    this.setupDefaultRoutes();
  }

  private setupDefaultRoutes(): void {
    // Identity & Access events
    this.addRoute('identity.*', ['user-management', 'security']);
    this.addRoute('identity.session.*', ['security', 'analytics']);
    
    // Catalog events
    this.addRoute('catalog.*', ['catalog-updates', 'search-indexing']);
    this.addRoute('catalog.equipment.created', ['catalog-updates', 'search-indexing', 'analytics']);
    this.addRoute('catalog.media.uploaded', ['media-processing', 'content-moderation']);
    this.addRoute('catalog.fraud.detected', ['security', 'compliance']);
    
    // Valuation events
    this.addRoute('valuation.*', ['pricing-updates', 'analytics']);
    this.addRoute('valuation.price.calculated', ['pricing-updates', 'marketplace-sync']);
    
    // Distribution events
    this.addRoute('distribution.*', ['marketplace-sync', 'analytics']);
    this.addRoute('distribution.listing.published', ['marketplace-sync', 'notifications']);
    this.addRoute('distribution.ad.*', ['advertising', 'analytics']);
    
    // Sales events
    this.addRoute('sales.*', ['order-processing', 'payments', 'analytics']);
    this.addRoute('sales.payment.*', ['payments', 'compliance', 'notifications']);
    this.addRoute('sales.deal.*', ['order-processing', 'notifications']);
    
    // Foundation events
    this.addRoute('foundation.*', ['system-monitoring', 'analytics']);
    this.addRoute('foundation.storage.*', ['storage-management']);
    this.addRoute('foundation.notification.*', ['notification-delivery']);
  }

  route(event: DomainEvent): string[] {
    const topics = new Set<string>();
    
    // Check exact matches first
    const exactTopics = this.routes.get(event.eventType);
    if (exactTopics) {
      exactTopics.forEach(topic => topics.add(topic));
    }
    
    // Check pattern matches
    for (const [pattern, patternTopics] of this.routes.entries()) {
      if (this.matchesPattern(event.eventType, pattern)) {
        patternTopics.forEach(topic => topics.add(topic));
      }
    }
    
    // Context-based routing
    const contextTopics = this.routeByContext(event);
    contextTopics.forEach(topic => topics.add(topic));
    
    // Tenant-specific routing
    const tenantTopics = this.routeByTenant(event);
    tenantTopics.forEach(topic => topics.add(topic));
    
    return Array.from(topics);
  }

  addRoute(eventType: string, topics: string[]): void {
    this.routes.set(eventType, topics);
  }

  removeRoute(eventType: string): void {
    this.routes.delete(eventType);
  }

  /**
   * Add pattern-based route (e.g., "sales.*" matches all sales events)
   */
  addPatternRoute(pattern: string, topics: string[]): void {
    this.patterns.set(pattern, topics);
    this.routes.set(pattern, topics); // Also add to main routes for lookup
  }

  /**
   * Route based on event context/domain
   */
  private routeByContext(event: DomainEvent): string[] {
    const topics: string[] = [];
    
    // Extract context from event type (e.g., "catalog" from "catalog.equipment.created")
    const context = event.eventType.split('.')[0];
    
    switch (context) {
      case 'identity':
        topics.push('user-events', 'security-events');
        break;
      case 'catalog':
        topics.push('catalog-events', 'content-events');
        break;
      case 'valuation':
        topics.push('pricing-events', 'market-data');
        break;
      case 'distribution':
        topics.push('marketplace-events', 'publishing-events');
        break;
      case 'sales':
        topics.push('transaction-events', 'financial-events');
        break;
      case 'foundation':
        topics.push('system-events', 'infrastructure-events');
        break;
    }
    
    return topics;
  }

  /**
   * Route based on tenant (for tenant-specific processing)
   */
  private routeByTenant(event: DomainEvent): string[] {
    const topics: string[] = [];
    
    // Add tenant-specific topic
    topics.push(`tenant-${event.tenantId}`);
    
    // Add tenant-specific context topic
    const context = event.eventType.split('.')[0];
    topics.push(`tenant-${event.tenantId}-${context}`);
    
    return topics;
  }

  /**
   * Check if event type matches a pattern
   */
  private matchesPattern(eventType: string, pattern: string): boolean {
    if (pattern === eventType) return true;
    if (!pattern.includes('*')) return false;
    
    // Convert pattern to regex
    const regexPattern = pattern
      .replace(/\./g, '\\.')
      .replace(/\*/g, '[^.]*')
      .replace(/\*\*/g, '.*');
    
    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(eventType);
  }

  /**
   * Get all configured routes
   */
  getRoutes(): Map<string, string[]> {
    return new Map(this.routes);
  }

  /**
   * Get routes for a specific event type
   */
  getRoutesForEventType(eventType: string): string[] {
    return this.route({ eventType } as DomainEvent);
  }

  /**
   * Add conditional routing based on event data
   */
  addConditionalRoute(
    eventType: string,
    condition: (event: DomainEvent) => boolean,
    topics: string[]
  ): void {
    // Store conditional routes separately
    // This would be implemented with a more sophisticated routing system
    // For now, we'll use the basic pattern matching
    this.addRoute(eventType, topics);
  }

  /**
   * Route based on event priority (if implemented)
   */
  routeByPriority(event: DomainEvent): string[] {
    const topics: string[] = [];
    
    // Check if event has priority metadata
    const priority = event.metadata?.priority;
    
    if (priority === 'high') {
      topics.push('high-priority-events');
    } else if (priority === 'low') {
      topics.push('low-priority-events');
    } else {
      topics.push('normal-priority-events');
    }
    
    return topics;
  }

  /**
   * Get routing statistics
   */
  getRoutingStats(): {
    totalRoutes: number;
    routesByPattern: Record<string, number>;
    topicCounts: Record<string, number>;
  } {
    const stats = {
      totalRoutes: this.routes.size,
      routesByPattern: {} as Record<string, number>,
      topicCounts: {} as Record<string, number>
    };
    
    for (const [pattern, topics] of this.routes.entries()) {
      // Count patterns
      const patternType = pattern.includes('*') ? 'wildcard' : 'exact';
      stats.routesByPattern[patternType] = (stats.routesByPattern[patternType] || 0) + 1;
      
      // Count topic usage
      topics.forEach(topic => {
        stats.topicCounts[topic] = (stats.topicCounts[topic] || 0) + 1;
      });
    }
    
    return stats;
  }

  /**
   * Validate routing configuration
   */
  validateRoutes(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    for (const [pattern, topics] of this.routes.entries()) {
      // Check for empty topics
      if (topics.length === 0) {
        errors.push(`Route '${pattern}' has no topics`);
      }
      
      // Check for invalid topic names
      topics.forEach(topic => {
        if (!/^[a-z0-9-_]+$/.test(topic)) {
          errors.push(`Invalid topic name '${topic}' in route '${pattern}'`);
        }
      });
      
      // Check for invalid patterns
      if (pattern.includes('**') && pattern.split('**').length > 2) {
        errors.push(`Invalid pattern '${pattern}': multiple ** not supported`);
      }
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }
}