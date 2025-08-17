import Color from 'color';
import { ColorToken } from '../types.js';

export class ColorGenerator {
  /**
   * Generate color variations from a base color
   */
  generateColorToken(baseColor: string): ColorToken {
    const color = Color(baseColor);
    
    return {
      base: color.hex(),
      light: color.lighten(0.2).hex(),
      dark: color.darken(0.2).hex(),
      contrast: this.getContrastColor(color)
    };
  }

  /**
   * Get appropriate contrast color (black or white) for text
   */
  getContrastColor(color: Color): string {
    const luminance = color.luminosity();
    return luminance > 0.5 ? '#000000' : '#ffffff';
  }

  /**
   * Generate a color palette from primary color
   */
  generatePalette(primaryColor: string): Record<string, ColorToken> {
    const primary = Color(primaryColor);
    
    // Generate complementary colors
    const secondary = primary.rotate(120);
    const accent = primary.rotate(240);
    
    // Generate semantic colors
    const success = Color('#10b981'); // Green
    const warning = Color('#f59e0b'); // Amber
    const error = Color('#ef4444'); // Red
    const info = Color('#3b82f6'); // Blue
    
    return {
      primary: this.generateColorToken(primary.hex()),
      secondary: this.generateColorToken(secondary.hex()),
      accent: this.generateColorToken(accent.hex()),
      success: this.generateColorToken(success.hex()),
      warning: this.generateColorToken(warning.hex()),
      error: this.generateColorToken(error.hex()),
      info: this.generateColorToken(info.hex())
    };
  }

  /**
   * Generate neutral colors based on primary
   */
  generateNeutrals(primaryColor: string): Record<string, string> {
    const primary = Color(primaryColor);
    const desaturated = primary.desaturate(0.95);
    
    return {
      background: '#ffffff',
      surface: desaturated.lighten(0.48).hex(),
      border: {
        light: desaturated.lighten(0.4).hex(),
        medium: desaturated.lighten(0.3).hex(),
        dark: desaturated.lighten(0.1).hex()
      },
      text: {
        primary: desaturated.darken(0.4).hex(),
        secondary: desaturated.darken(0.2).hex(),
        disabled: desaturated.lighten(0.2).hex(),
        inverse: '#ffffff'
      }
    };
  }

  /**
   * Validate color string
   */
  isValidColor(color: string): boolean {
    try {
      Color(color);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Generate CSS custom properties from colors
   */
  generateColorCSS(colors: Record<string, any>, prefix = '--color'): string {
    const cssVars: string[] = [];
    
    const processColors = (obj: any, path: string[] = []) => {
      Object.entries(obj).forEach(([key, value]) => {
        const varPath = [...path, key];
        
        if (typeof value === 'string') {
          cssVars.push(`${prefix}-${varPath.join('-')}: ${value};`);
        } else if (typeof value === 'object' && value !== null) {
          if ('base' in value && 'light' in value && 'dark' in value) {
            // ColorToken
            cssVars.push(`${prefix}-${varPath.join('-')}: ${value.base};`);
            cssVars.push(`${prefix}-${varPath.join('-')}-light: ${value.light};`);
            cssVars.push(`${prefix}-${varPath.join('-')}-dark: ${value.dark};`);
            cssVars.push(`${prefix}-${varPath.join('-')}-contrast: ${value.contrast};`);
          } else {
            processColors(value, varPath);
          }
        }
      });
    };
    
    processColors(colors);
    return cssVars.join('\n  ');
  }
}