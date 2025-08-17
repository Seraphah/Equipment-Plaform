import { BrandTokens, BrandConfig, ColorToken } from '../types.js';
import { ColorGenerator } from './color-generator.js';

export class TokenBuilder {
  private colorGenerator = new ColorGenerator();
  
  /**
   * Create default brand tokens
   */
  createDefaultTokens(tenantId: string, name: string): BrandTokens {
    const primaryColor = '#3b82f6'; // Default blue
    const colors = this.colorGenerator.generatePalette(primaryColor);
    const neutrals = this.colorGenerator.generateNeutrals(primaryColor);
    
    return {
      tenantId,
      name,
      colors: {
        ...colors,
        background: neutrals.background as ColorToken,
        surface: neutrals.surface as ColorToken,
        text: neutrals.text,
        border: neutrals.border
      },
      typography: {
        fontFamily: {
          base: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          heading: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace'
        },
        fontSize: {
          xs: '0.75rem',
          sm: '0.875rem',
          base: '1rem',
          lg: '1.125rem',
          xl: '1.25rem',
          '2xl': '1.5rem',
          '3xl': '1.875rem',
          '4xl': '2.25rem'
        },
        fontWeight: {
          light: 300,
          normal: 400,
          medium: 500,
          semibold: 600,
          bold: 700
        },
        lineHeight: {
          tight: 1.25,
          normal: 1.5,
          relaxed: 1.75
        }
      },
      spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem',
        '2xl': '3rem',
        '3xl': '4rem'
      },
      borderRadius: {
        none: '0',
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        full: '9999px'
      },
      shadows: {
        none: 'none',
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
      },
      breakpoints: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px'
      }
    };
  }

  /**
   * Build tokens from brand config
   */
  buildTokens(config: BrandConfig): BrandTokens {
    const baseTokens = this.createDefaultTokens(config.tenantId, config.name);
    
    // Apply color customizations
    if (config.colors?.primary) {
      const palette = this.colorGenerator.generatePalette(config.colors.primary);
      baseTokens.colors = {
        ...baseTokens.colors,
        ...palette
      };
      
      // Regenerate neutrals based on new primary
      const neutrals = this.colorGenerator.generateNeutrals(config.colors.primary);
      baseTokens.colors.text = neutrals.text;
      baseTokens.colors.border = neutrals.border;
    }
    
    // Apply secondary and accent colors if provided
    if (config.colors?.secondary) {
      baseTokens.colors.secondary = this.colorGenerator.generateColorToken(config.colors.secondary);
    }
    
    if (config.colors?.accent) {
      baseTokens.colors.accent = this.colorGenerator.generateColorToken(config.colors.accent);
    }
    
    // Apply font customizations
    if (config.fonts?.base) {
      baseTokens.typography.fontFamily.base = config.fonts.base;
    }
    
    if (config.fonts?.heading) {
      baseTokens.typography.fontFamily.heading = config.fonts.heading;
    }
    
    return baseTokens;
  }

  /**
   * Merge token updates
   */
  mergeTokens(existing: BrandTokens, updates: Partial<BrandConfig>): BrandTokens {
    const merged = { ...existing };
    
    if (updates.name) {
      merged.name = updates.name;
    }
    
    if (updates.colors) {
      if (updates.colors.primary) {
        const palette = this.colorGenerator.generatePalette(updates.colors.primary);
        merged.colors = {
          ...merged.colors,
          ...palette
        };
      }
      
      if (updates.colors.secondary) {
        merged.colors.secondary = this.colorGenerator.generateColorToken(updates.colors.secondary);
      }
      
      if (updates.colors.accent) {
        merged.colors.accent = this.colorGenerator.generateColorToken(updates.colors.accent);
      }
    }
    
    if (updates.fonts) {
      if (updates.fonts.base) {
        merged.typography.fontFamily.base = updates.fonts.base;
      }
      
      if (updates.fonts.heading) {
        merged.typography.fontFamily.heading = updates.fonts.heading;
      }
    }
    
    return merged;
  }
}