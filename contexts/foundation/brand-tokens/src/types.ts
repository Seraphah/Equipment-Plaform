export interface BrandTokens {
  tenantId: string;
  name: string;
  // Colors
  colors: {
    primary: ColorToken;
    secondary: ColorToken;
    accent: ColorToken;
    success: ColorToken;
    warning: ColorToken;
    error: ColorToken;
    info: ColorToken;
    // Neutrals
    background: ColorToken;
    surface: ColorToken;
    text: {
      primary: string;
      secondary: string;
      disabled: string;
      inverse: string;
    };
    border: {
      light: string;
      medium: string;
      dark: string;
    };
  };
  // Typography
  typography: {
    fontFamily: {
      base: string;
      heading: string;
      mono: string;
    };
    fontSize: {
      xs: string;
      sm: string;
      base: string;
      lg: string;
      xl: string;
      '2xl': string;
      '3xl': string;
      '4xl': string;
    };
    fontWeight: {
      light: number;
      normal: number;
      medium: number;
      semibold: number;
      bold: number;
    };
    lineHeight: {
      tight: number;
      normal: number;
      relaxed: number;
    };
  };
  // Spacing
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
    '2xl': string;
    '3xl': string;
  };
  // Border radius
  borderRadius: {
    none: string;
    sm: string;
    md: string;
    lg: string;
    full: string;
  };
  // Shadows
  shadows: {
    none: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
  // Breakpoints
  breakpoints: {
    sm: string;
    md: string;
    lg: string;
    xl: string;
    '2xl': string;
  };
  // Custom overrides
  custom?: Record<string, any>;
}

export interface ColorToken {
  base: string;
  light: string;
  dark: string;
  contrast: string; // Text color for this background
}

export interface BrandConfig {
  tenantId: string;
  name: string;
  logo?: {
    light: string; // URL or base64
    dark: string;
    favicon?: string;
  };
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
  };
  fonts?: {
    base?: string;
    heading?: string;
  };
  customDomain?: string;
  customCSS?: string;
}

export interface BrandTokensService {
  createTokens(config: BrandConfig): BrandTokens;
  updateTokens(tenantId: string, updates: Partial<BrandConfig>): BrandTokens;
  getTokens(tenantId: string): BrandTokens;
  generateCSS(tokens: BrandTokens): string;
  generateJSON(tokens: BrandTokens): string;
  validateConfig(config: BrandConfig): ValidationResult;
}

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
}