import { BrandTokens } from './types.js';
import { ColorGenerator } from './core/color-generator.js';

export class CSSGenerator {
  private colorGenerator = new ColorGenerator();
  
  /**
   * Generate complete CSS with custom properties
   */
  generateCSS(tokens: BrandTokens): string {
    const css = `
/* Brand Tokens for ${tokens.name} (${tokens.tenantId}) */
:root {
  /* Colors */
${this.colorGenerator.generateColorCSS(tokens.colors)}
  
  /* Typography */
  --font-family-base: ${tokens.typography.fontFamily.base};
  --font-family-heading: ${tokens.typography.fontFamily.heading};
  --font-family-mono: ${tokens.typography.fontFamily.mono};
  
${this.generateTypographyCSS(tokens.typography)}
  
  /* Spacing */
${this.generateSpacingCSS(tokens.spacing)}
  
  /* Border Radius */
${this.generateBorderRadiusCSS(tokens.borderRadius)}
  
  /* Shadows */
${this.generateShadowsCSS(tokens.shadows)}
  
  /* Breakpoints */
${this.generateBreakpointsCSS(tokens.breakpoints)}
}

/* Utility Classes */
${this.generateUtilityClasses(tokens)}

/* Component Classes */
${this.generateComponentClasses(tokens)}
`;
    
    return css.trim();
  }

  /**
   * Generate typography CSS variables
   */
  private generateTypographyCSS(typography: BrandTokens['typography']): string {
    const vars: string[] = [];
    
    // Font sizes
    Object.entries(typography.fontSize).forEach(([key, value]) => {
      vars.push(`  --font-size-${key}: ${value};`);
    });
    
    // Font weights
    Object.entries(typography.fontWeight).forEach(([key, value]) => {
      vars.push(`  --font-weight-${key}: ${value};`);
    });
    
    // Line heights
    Object.entries(typography.lineHeight).forEach(([key, value]) => {
      vars.push(`  --line-height-${key}: ${value};`);
    });
    
    return vars.join('\n');
  }

  /**
   * Generate spacing CSS variables
   */
  private generateSpacingCSS(spacing: BrandTokens['spacing']): string {
    return Object.entries(spacing)
      .map(([key, value]) => `  --spacing-${key}: ${value};`)
      .join('\n');
  }

  /**
   * Generate border radius CSS variables
   */
  private generateBorderRadiusCSS(borderRadius: BrandTokens['borderRadius']): string {
    return Object.entries(borderRadius)
      .map(([key, value]) => `  --border-radius-${key}: ${value};`)
      .join('\n');
  }

  /**
   * Generate shadow CSS variables
   */
  private generateShadowsCSS(shadows: BrandTokens['shadows']): string {
    return Object.entries(shadows)
      .map(([key, value]) => `  --shadow-${key}: ${value};`)
      .join('\n');
  }

  /**
   * Generate breakpoint CSS variables
   */
  private generateBreakpointsCSS(breakpoints: BrandTokens['breakpoints']): string {
    return Object.entries(breakpoints)
      .map(([key, value]) => `  --breakpoint-${key}: ${value};`)
      .join('\n');
  }

  /**
   * Generate utility classes
   */
  private generateUtilityClasses(tokens: BrandTokens): string {
    return `
/* Text Colors */
.text-primary { color: var(--color-text-primary); }
.text-secondary { color: var(--color-text-secondary); }
.text-disabled { color: var(--color-text-disabled); }
.text-inverse { color: var(--color-text-inverse); }

/* Background Colors */
.bg-primary { background-color: var(--color-primary); color: var(--color-primary-contrast); }
.bg-secondary { background-color: var(--color-secondary); color: var(--color-secondary-contrast); }
.bg-accent { background-color: var(--color-accent); color: var(--color-accent-contrast); }
.bg-success { background-color: var(--color-success); color: var(--color-success-contrast); }
.bg-warning { background-color: var(--color-warning); color: var(--color-warning-contrast); }
.bg-error { background-color: var(--color-error); color: var(--color-error-contrast); }
.bg-info { background-color: var(--color-info); color: var(--color-info-contrast); }

/* Typography */
.font-base { font-family: var(--font-family-base); }
.font-heading { font-family: var(--font-family-heading); }
.font-mono { font-family: var(--font-family-mono); }

${Object.keys(tokens.typography.fontSize).map(size => 
  `.text-${size} { font-size: var(--font-size-${size}); }`
).join('\n')}

${Object.keys(tokens.typography.fontWeight).map(weight => 
  `.font-${weight} { font-weight: var(--font-weight-${weight}); }`
).join('\n')}

/* Spacing */
${Object.keys(tokens.spacing).map(size => `
.m-${size} { margin: var(--spacing-${size}); }
.mx-${size} { margin-left: var(--spacing-${size}); margin-right: var(--spacing-${size}); }
.my-${size} { margin-top: var(--spacing-${size}); margin-bottom: var(--spacing-${size}); }
.mt-${size} { margin-top: var(--spacing-${size}); }
.mr-${size} { margin-right: var(--spacing-${size}); }
.mb-${size} { margin-bottom: var(--spacing-${size}); }
.ml-${size} { margin-left: var(--spacing-${size}); }

.p-${size} { padding: var(--spacing-${size}); }
.px-${size} { padding-left: var(--spacing-${size}); padding-right: var(--spacing-${size}); }
.py-${size} { padding-top: var(--spacing-${size}); padding-bottom: var(--spacing-${size}); }
.pt-${size} { padding-top: var(--spacing-${size}); }
.pr-${size} { padding-right: var(--spacing-${size}); }
.pb-${size} { padding-bottom: var(--spacing-${size}); }
.pl-${size} { padding-left: var(--spacing-${size}); }
`).join('\n')}

/* Border Radius */
${Object.keys(tokens.borderRadius).map(size => 
  `.rounded-${size} { border-radius: var(--border-radius-${size}); }`
).join('\n')}

/* Shadows */
${Object.keys(tokens.shadows).map(size => 
  `.shadow-${size} { box-shadow: var(--shadow-${size}); }`
).join('\n')}
`;
  }

  /**
   * Generate component classes
   */
  private generateComponentClasses(tokens: BrandTokens): string {
    return `
/* Buttons */
.btn {
  padding: var(--spacing-sm) var(--spacing-md);
  border-radius: var(--border-radius-md);
  font-weight: var(--font-weight-medium);
  transition: all 0.2s;
  cursor: pointer;
  border: none;
  font-size: var(--font-size-base);
}

.btn-primary {
  background-color: var(--color-primary);
  color: var(--color-primary-contrast);
}

.btn-primary:hover {
  background-color: var(--color-primary-dark);
}

.btn-secondary {
  background-color: var(--color-secondary);
  color: var(--color-secondary-contrast);
}

.btn-secondary:hover {
  background-color: var(--color-secondary-dark);
}

/* Cards */
.card {
  background-color: var(--color-surface);
  border-radius: var(--border-radius-lg);
  box-shadow: var(--shadow-md);
  padding: var(--spacing-lg);
}

/* Forms */
.input {
  padding: var(--spacing-sm) var(--spacing-md);
  border: 1px solid var(--color-border-medium);
  border-radius: var(--border-radius-md);
  font-size: var(--font-size-base);
  background-color: var(--color-background);
  color: var(--color-text-primary);
}

.input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-light);
}

/* Links */
a {
  color: var(--color-primary);
  text-decoration: none;
}

a:hover {
  color: var(--color-primary-dark);
  text-decoration: underline;
}
`;
  }

  /**
   * Generate JSON export of tokens
   */
  generateJSON(tokens: BrandTokens): string {
    return JSON.stringify(tokens, null, 2);
  }

  /**
   * Generate SCSS/SASS variables
   */
  generateSCSS(tokens: BrandTokens): string {
    const scss: string[] = [];
    
    // Colors
    const processColors = (obj: any, prefix = '$color') => {
      Object.entries(obj).forEach(([key, value]) => {
        if (typeof value === 'string') {
          scss.push(`${prefix}-${key}: ${value};`);
        } else if (typeof value === 'object' && 'base' in value) {
          scss.push(`${prefix}-${key}: ${value.base};`);
          scss.push(`${prefix}-${key}-light: ${value.light};`);
          scss.push(`${prefix}-${key}-dark: ${value.dark};`);
          scss.push(`${prefix}-${key}-contrast: ${value.contrast};`);
        } else if (typeof value === 'object') {
          Object.entries(value).forEach(([subKey, subValue]) => {
            scss.push(`${prefix}-${key}-${subKey}: ${subValue};`);
          });
        }
      });
    };
    
    processColors(tokens.colors);
    
    return scss.join('\n');
  }
}