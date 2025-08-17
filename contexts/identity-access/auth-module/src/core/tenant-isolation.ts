import { User, TenantConfig } from '../types.js';

export class TenantIsolationService {
  private tenantConfigs = new Map<string, TenantConfig>();

  /**
   * SQL query interceptor middleware
   * Automatically injects tenant_id into all queries
   */
  injectTenantId(query: string, tenantId: string): string {
    // For SELECT queries
    if (query.toLowerCase().includes('select')) {
      if (!query.toLowerCase().includes('where')) {
        query += ` WHERE tenant_id = '${tenantId}'`;
      } else {
        query += ` AND tenant_id = '${tenantId}'`;
      }
    }
    
    // For INSERT queries
    if (query.toLowerCase().includes('insert into')) {
      const match = query.match(/\(([^)]+)\)\s*VALUES/i);
      if (match) {
        const columns = match[1];
        if (!columns.includes('tenant_id')) {
          query = query.replace(
            /\(([^)]+)\)\s*VALUES\s*\(/i,
            `(${columns}, tenant_id) VALUES (`
          );
          query = query.replace(/\)$/, `, '${tenantId}')`);
        }
      }
    }
    
    // For UPDATE queries
    if (query.toLowerCase().includes('update')) {
      if (!query.toLowerCase().includes('where')) {
        query += ` WHERE tenant_id = '${tenantId}'`;
      } else {
        query += ` AND tenant_id = '${tenantId}'`;
      }
    }
    
    // For DELETE queries
    if (query.toLowerCase().includes('delete from')) {
      if (!query.toLowerCase().includes('where')) {
        query += ` WHERE tenant_id = '${tenantId}'`;
      } else {
        query += ` AND tenant_id = '${tenantId}'`;
      }
    }
    
    return query;
  }

  /**
   * Validates that a query includes tenant scope
   * Used in test harness to fail on missing tenant scope
   */
  validateTenantScope(query: string): boolean {
    const queryLower = query.toLowerCase();
    
    // Skip validation for system queries
    if (queryLower.includes('information_schema') || 
        queryLower.includes('pg_catalog')) {
      return true;
    }
    
    // Check if tenant_id is present
    return queryLower.includes('tenant_id');
  }

  /**
   * Check if IP is allowed for tenant
   */
  async checkIPAllowlist(tenantId: string, ipAddress: string): Promise<boolean> {
    const config = this.tenantConfigs.get(tenantId);
    if (!config) return true; // Allow if no config
    
    // Check denylist first
    if (config.ipDenylist?.length) {
      for (const deniedIP of config.ipDenylist) {
        if (this.matchIP(ipAddress, deniedIP)) {
          return false;
        }
      }
    }
    
    // Check allowlist
    if (config.ipAllowlist?.length) {
      for (const allowedIP of config.ipAllowlist) {
        if (this.matchIP(ipAddress, allowedIP)) {
          return true;
        }
      }
      return false; // Not in allowlist
    }
    
    return true; // No restrictions
  }

  /**
   * Match IP address against pattern (supports CIDR)
   */
  private matchIP(ip: string, pattern: string): boolean {
    // Simple exact match for now
    // In production, would support CIDR notation
    if (pattern.includes('/')) {
      // CIDR notation - simplified implementation
      const [subnet] = pattern.split('/');
      return ip.startsWith(subnet.split('.').slice(0, -1).join('.'));
    }
    
    return ip === pattern;
  }

  /**
   * Get tenant configuration
   */
  getTenantConfig(tenantId: string): TenantConfig | undefined {
    return this.tenantConfigs.get(tenantId);
  }

  /**
   * Update tenant configuration
   */
  updateTenantConfig(config: TenantConfig): void {
    this.tenantConfigs.set(config.tenantId, config);
  }

  /**
   * Ensure user belongs to tenant
   */
  validateUserTenant(user: User, tenantId: string): boolean {
    return user.tenantId === tenantId;
  }

  /**
   * Create default tenant config
   */
  createDefaultConfig(tenantId: string): TenantConfig {
    return {
      tenantId,
      encryptionKey: '', // Would be generated and encrypted
      mfaRequired: false,
      sessionTimeout: 30, // 30 minutes
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireNumbers: true,
        requireSpecialChars: true,
        maxAge: 90 // 90 days
      }
    };
  }
}