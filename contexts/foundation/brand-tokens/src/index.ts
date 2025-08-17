import { DomainEventCatalog } from '@equipment-platform/events';
import {
  BrandTokensService,
  BrandTokens,
  BrandConfig,
  ValidationResult
} from './types.js';
import { TokenBuilder } from './core/token-builder.js';
import { ColorGenerator } from './core/color-generator.js';
import { CSSGenerator } from './css-generator.js';

export * from './types.js';
export { CSSGenerator } from './css-generator.js';

export class BrandTokensAPI implements BrandTokensService {
  private tokenBuilder = new TokenBuilder();
  private colorGenerator = new ColorGenerator();
  private cssGenerator = new CSSGenerator();
  private eventCatalog = new DomainEventCatalog();
  
  // In-memory storage (replace with database)
  private tokens = new Map<string, BrandTokens>();
  private configs = new Map<string, BrandConfig>();

  createTokens(config: BrandConfig): BrandTokens {
    // Validate config first
    const validation = this.validateConfig(config);
    if (!validation.valid) {
      throw new Error(`Invalid brand config: ${validation.errors?.join(', ')}`);
    }

    // Build tokens from config
    const tokens = this.tokenBuilder.buildTokens(config);
    
    // Store both config and generated tokens
    this.configs.set(config.tenantId, config);
    this.tokens.set(config.tenantId, tokens);
    
    // Emit event
    const event = this.eventCatalog.createEvent(
      'foundation.config.updated',
      {
        type: 'brand_tokens',
        tenantId: config.tenantId,
        config: {
          name: config.name,
          primaryColor: config.colors?.primary,
          hasLogo: !!config.logo,
          hasCustomDomain: !!config.customDomain
        }
      },
      config.tenantId,
      'brand-tokens-api',
      `brand_${Date.now()}`
    );
    
    console.log('Brand tokens created:', event);
    
    return tokens;
  }

  updateTokens(tenantId: string, updates: Partial<BrandConfig>): BrandTokens {
    const existingTokens = this.tokens.get(tenantId);
    const existingConfig = this.configs.get(tenantId);
    
    if (!existingTokens || !existingConfig) {
      throw new Error(`No brand tokens found for tenant: ${tenantId}`);
    }
    
    // Merge configs
    const updatedConfig: BrandConfig = {
      ...existingConfig,
      ...updates,
      tenantId // Ensure tenant ID doesn't change
    };
    
    // Validate merged config
    const validation = this.validateConfig(updatedConfig);
    if (!validation.valid) {
      throw new Error(`Invalid brand config: ${validation.errors?.join(', ')}`);
    }
    
    // Update tokens
    const updatedTokens = this.tokenBuilder.mergeTokens(existingTokens, updates);
    
    // Store updates
    this.configs.set(tenantId, updatedConfig);
    this.tokens.set(tenantId, updatedTokens);
    
    return updatedTokens;
  }

  getTokens(tenantId: string): BrandTokens {
    const tokens = this.tokens.get(tenantId);
    
    if (!tokens) {
      // Return default tokens for unknown tenants
      return this.tokenBuilder.createDefaultTokens(tenantId, 'Default Brand');
    }
    
    return tokens;
  }

  generateCSS(tokens: BrandTokens): string {
    return this.cssGenerator.generateCSS(tokens);
  }

  generateJSON(tokens: BrandTokens): string {
    return this.cssGenerator.generateJSON(tokens);
  }

  validateConfig(config: BrandConfig): ValidationResult {
    const errors: string[] = [];
    
    // Required fields
    if (!config.tenantId) {
      errors.push('tenantId is required');
    }
    
    if (!config.name || config.name.trim().length === 0) {
      errors.push('name is required and cannot be empty');
    }
    
    // Validate colors
    if (config.colors) {
      if (config.colors.primary && !this.colorGenerator.isValidColor(config.colors.primary)) {
        errors.push(`Invalid primary color: ${config.colors.primary}`);
      }
      
      if (config.colors.secondary && !this.colorGenerator.isValidColor(config.colors.secondary)) {
        errors.push(`Invalid secondary color: ${config.colors.secondary}`);
      }
      
      if (config.colors.accent && !this.colorGenerator.isValidColor(config.colors.accent)) {
        errors.push(`Invalid accent color: ${config.colors.accent}`);
      }
    }
    
    // Validate custom domain
    if (config.customDomain) {
      const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/i;
      if (!domainRegex.test(config.customDomain)) {
        errors.push(`Invalid custom domain: ${config.customDomain}`);
      }
    }
    
    // Validate fonts
    if (config.fonts) {
      if (config.fonts.base && config.fonts.base.trim().length === 0) {
        errors.push('Base font cannot be empty');
      }
      
      if (config.fonts.heading && config.fonts.heading.trim().length === 0) {
        errors.push('Heading font cannot be empty');
      }
    }
    
    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Get all tenant brand configs
   */
  getAllConfigs(): Map<string, BrandConfig> {
    return new Map(this.configs);
  }

  /**
   * Delete brand tokens for a tenant
   */
  deleteTokens(tenantId: string): void {
    this.tokens.delete(tenantId);
    this.configs.delete(tenantId);
  }

  /**
   * Export tokens to different formats
   */
  exportTokens(tenantId: string, format: 'css' | 'json' | 'scss' = 'css'): string {
    const tokens = this.getTokens(tenantId);
    
    switch (format) {
      case 'json':
        return this.generateJSON(tokens);
      case 'scss':
        return this.cssGenerator.generateSCSS(tokens);
      case 'css':
      default:
        return this.generateCSS(tokens);
    }
  }

  /**
   * Import tokens from JSON
   */
  importTokens(tenantId: string, jsonString: string): BrandTokens {
    try {
      const imported = JSON.parse(jsonString) as BrandTokens;
      imported.tenantId = tenantId; // Ensure correct tenant
      
      this.tokens.set(tenantId, imported);
      return imported;
    } catch (error) {
      throw new Error(`Failed to import tokens: ${error}`);
    }
  }
}