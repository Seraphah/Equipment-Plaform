import sharp from 'sharp';
import { StorageMetadata } from '../types.js';

export interface ProcessingResult {
  thumbnails?: {
    small: Buffer;
    medium: Buffer;
    large: Buffer;
  };
  metadata: {
    width: number;
    height: number;
    format: string;
    size: number;
  };
}

export class MediaProcessor {
  private readonly thumbnailSizes = {
    small: { width: 150, height: 150 },
    medium: { width: 400, height: 400 },
    large: { width: 800, height: 800 }
  };

  /**
   * Process image and generate thumbnails
   */
  async processImage(data: Buffer): Promise<ProcessingResult> {
    const image = sharp(data);
    const metadata = await image.metadata();
    
    if (!metadata.width || !metadata.height) {
      throw new Error('Invalid image metadata');
    }

    // Generate thumbnails
    const thumbnails = await this.generateThumbnails(data);
    
    return {
      thumbnails,
      metadata: {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format || 'unknown',
        size: metadata.size || data.length
      }
    };
  }

  /**
   * Generate multiple thumbnail sizes
   */
  private async generateThumbnails(data: Buffer): Promise<ProcessingResult['thumbnails']> {
    const [small, medium, large] = await Promise.all([
      this.createThumbnail(data, this.thumbnailSizes.small),
      this.createThumbnail(data, this.thumbnailSizes.medium),
      this.createThumbnail(data, this.thumbnailSizes.large)
    ]);

    return { small, medium, large };
  }

  /**
   * Create a single thumbnail
   */
  private async createThumbnail(
    data: Buffer,
    size: { width: number; height: number }
  ): Promise<Buffer> {
    return sharp(data)
      .resize(size.width, size.height, {
        fit: 'inside',
        withoutEnlargement: true
      })
      .jpeg({ quality: 85, progressive: true })
      .toBuffer();
  }

  /**
   * Validate image format and size
   */
  async validateImage(
    data: Buffer,
    options: {
      maxSize?: number;
      allowedFormats?: string[];
      minDimensions?: { width: number; height: number };
      maxDimensions?: { width: number; height: number };
    }
  ): Promise<{ valid: boolean; errors?: string[] }> {
    const errors: string[] = [];

    try {
      const image = sharp(data);
      const metadata = await image.metadata();

      // Check file size
      if (options.maxSize && data.length > options.maxSize) {
        errors.push(`File size exceeds maximum of ${options.maxSize} bytes`);
      }

      // Check format
      if (options.allowedFormats && metadata.format) {
        if (!options.allowedFormats.includes(metadata.format)) {
          errors.push(`Format ${metadata.format} is not allowed`);
        }
      }

      // Check dimensions
      if (metadata.width && metadata.height) {
        if (options.minDimensions) {
          if (metadata.width < options.minDimensions.width ||
              metadata.height < options.minDimensions.height) {
            errors.push(
              `Image dimensions ${metadata.width}x${metadata.height} are below minimum ` +
              `${options.minDimensions.width}x${options.minDimensions.height}`
            );
          }
        }

        if (options.maxDimensions) {
          if (metadata.width > options.maxDimensions.width ||
              metadata.height > options.maxDimensions.height) {
            errors.push(
              `Image dimensions ${metadata.width}x${metadata.height} exceed maximum ` +
              `${options.maxDimensions.width}x${options.maxDimensions.height}`
            );
          }
        }
      }
    } catch (error) {
      errors.push(`Invalid image file: ${error}`);
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Optimize image for web
   */
  async optimizeForWeb(data: Buffer, format: 'jpeg' | 'webp' = 'jpeg'): Promise<Buffer> {
    const pipeline = sharp(data);

    // Auto-rotate based on EXIF
    pipeline.rotate();

    // Strip metadata for privacy
    pipeline.withMetadata({
      orientation: undefined
    });

    // Convert and compress
    if (format === 'webp') {
      return pipeline
        .webp({ quality: 85, effort: 4 })
        .toBuffer();
    } else {
      return pipeline
        .jpeg({ quality: 85, progressive: true, mozjpeg: true })
        .toBuffer();
    }
  }

  /**
   * Extract dominant colors from image
   */
  async extractColors(data: Buffer, count: number = 5): Promise<string[]> {
    const { dominant } = await sharp(data)
      .resize(100, 100) // Resize for faster processing
      .raw()
      .toBuffer({ resolveWithObject: true });

    // Simple color extraction (in production, use a proper algorithm)
    const colors: string[] = [];
    
    // This is a placeholder - real implementation would use k-means clustering
    // or similar algorithm to extract dominant colors
    
    return colors;
  }

  /**
   * Check if image contains equipment
   * (Placeholder for ML-based detection)
   */
  async detectEquipment(data: Buffer): Promise<{
    hasEquipment: boolean;
    confidence: number;
    boundingBox?: { x: number; y: number; width: number; height: number };
  }> {
    // In production, this would use a trained ML model
    // For now, return mock data
    
    return {
      hasEquipment: true,
      confidence: 0.95,
      boundingBox: {
        x: 100,
        y: 100,
        width: 500,
        height: 400
      }
    };
  }
}