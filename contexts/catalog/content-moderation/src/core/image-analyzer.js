import sharp from 'sharp';
import Tesseract from 'tesseract.js';
import { createHash } from 'crypto';
import { readFile } from 'fs/promises';

export class ImageAnalyzer {
  constructor() {
    this.watermarkPatterns = [
      'shutterstock',
      'getty',
      'istock',
      'adobe stock',
      '123rf',
      'dreamstime',
      'alamy'
    ];
    
    this.tesseractWorker = null;
  }

  async initialize() {
    if (!this.tesseractWorker) {
      this.tesseractWorker = await Tesseract.createWorker('eng');
    }
  }

  async cleanup() {
    if (this.tesseractWorker) {
      await this.tesseractWorker.terminate();
      this.tesseractWorker = null;
    }
  }

  /**
   * @param {string} imagePath
   * @returns {Promise<import('../types/index.js').ImageAnalysis>}
   */
  async analyzeImage(imagePath) {
    try {
      const metadata = await this.getImageMetadata(imagePath);
      const quality = await this.assessImageQuality(imagePath);
      const watermark = await this.detectWatermark(imagePath);
      const manipulation = await this.detectManipulation(imagePath);
      const text = await this.extractText(imagePath);
      const stockPhoto = this.isLikelyStockPhoto(metadata, text);

      return {
        isValid: quality > 30 && !manipulation.tampered,
        containsWatermark: watermark.found,
        isStockPhoto: stockPhoto,
        hasManipulation: manipulation.tampered,
        quality,
        detectedText: text,
        metadata: {
          ...metadata,
          watermark: watermark.details,
          manipulation: manipulation.evidence
        }
      };
    } catch (error) {
      console.error('Image analysis error:', error);
      return {
        isValid: false,
        containsWatermark: false,
        isStockPhoto: false,
        hasManipulation: false,
        quality: 0,
        detectedText: [],
        metadata: { error: error.message }
      };
    }
  }

  async getImageMetadata(imagePath) {
    const image = sharp(imagePath);
    const metadata = await image.metadata();
    const stats = await image.stats();

    return {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      size: metadata.size,
      density: metadata.density,
      hasAlpha: metadata.hasAlpha,
      channels: metadata.channels,
      brightness: stats.channels[0].mean,
      isGrayscale: stats.channels.length === 1,
      created: metadata.exif?.DateTime,
      camera: metadata.exif?.Make,
      software: metadata.exif?.Software
    };
  }

  async assessImageQuality(imagePath) {
    const image = sharp(imagePath);
    const { width, height } = await image.metadata();
    
    let quality = 100;

    if (width < 800 || height < 600) {
      quality -= 30;
    } else if (width < 1200 || height < 900) {
      quality -= 15;
    }

    const stats = await image.stats();
    const brightness = stats.channels[0].mean;
    
    if (brightness < 30) {
      quality -= 20;
    } else if (brightness > 225) {
      quality -= 20;
    }

    const sharpness = await this.estimateSharpness(imagePath);
    if (sharpness < 0.5) {
      quality -= 25;
    }

    const compression = await this.detectCompression(imagePath);
    if (compression > 0.8) {
      quality -= 15;
    }

    return Math.max(0, quality);
  }

  async estimateSharpness(imagePath) {
    try {
      const image = sharp(imagePath);
      const { data, info } = await image
        .grayscale()
        .convolve({
          width: 3,
          height: 3,
          kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1]
        })
        .raw()
        .toBuffer({ resolveWithObject: true });

      const variance = this.calculateVariance(data);
      return Math.min(1, variance / 1000);
    } catch (error) {
      return 0.5;
    }
  }

  calculateVariance(data) {
    const values = Array.from(data);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    return variance;
  }

  async detectCompression(imagePath) {
    try {
      const fileBuffer = await readFile(imagePath);
      const fileSize = fileBuffer.length;
      
      const image = sharp(imagePath);
      const { width, height, channels } = await image.metadata();
      
      const uncompressedSize = width * height * (channels || 3);
      const compressionRatio = fileSize / uncompressedSize;
      
      return Math.min(1, compressionRatio);
    } catch (error) {
      return 0.5;
    }
  }

  async detectWatermark(imagePath) {
    const text = await this.extractText(imagePath);
    const lowerText = text.join(' ').toLowerCase();
    
    for (const pattern of this.watermarkPatterns) {
      if (lowerText.includes(pattern)) {
        return {
          found: true,
          details: {
            type: 'text',
            pattern,
            confidence: 0.9
          }
        };
      }
    }

    const visualWatermark = await this.detectVisualWatermark(imagePath);
    if (visualWatermark.found) {
      return visualWatermark;
    }

    return {
      found: false,
      details: null
    };
  }

  async detectVisualWatermark(imagePath) {
    try {
      const image = sharp(imagePath);
      const { width, height } = await image.metadata();
      
      const corners = await this.extractCorners(image, width, height);
      const transparency = await this.detectTransparency(corners);
      
      if (transparency > 0.3) {
        return {
          found: true,
          details: {
            type: 'visual',
            location: 'corners',
            confidence: transparency
          }
        };
      }
    } catch (error) {
      console.error('Visual watermark detection error:', error);
    }

    return {
      found: false,
      details: null
    };
  }

  async extractCorners(image, width, height) {
    const cornerSize = Math.min(200, width / 4, height / 4);
    const corners = [];

    const positions = [
      { left: 0, top: 0 },
      { left: width - cornerSize, top: 0 },
      { left: 0, top: height - cornerSize },
      { left: width - cornerSize, top: height - cornerSize }
    ];

    for (const pos of positions) {
      const corner = await image
        .extract({
          left: pos.left,
          top: pos.top,
          width: cornerSize,
          height: cornerSize
        })
        .toBuffer();
      
      corners.push(corner);
    }

    return corners;
  }

  async detectTransparency(corners) {
    let maxTransparency = 0;

    for (const corner of corners) {
      const stats = await sharp(corner).stats();
      const alpha = stats.channels[3];
      
      if (alpha && alpha.mean < 200) {
        const transparency = (255 - alpha.mean) / 255;
        maxTransparency = Math.max(maxTransparency, transparency);
      }
    }

    return maxTransparency;
  }

  async detectManipulation(imagePath) {
    const metadata = await this.getImageMetadata(imagePath);
    const evidence = [];
    let tampered = false;

    if (metadata.software && metadata.software.toLowerCase().includes('photoshop')) {
      evidence.push('Edited with Photoshop');
      tampered = true;
    }

    const ela = await this.performELA(imagePath);
    if (ela.suspicious) {
      evidence.push('ELA analysis shows potential manipulation');
      tampered = true;
    }

    const cloning = await this.detectCloning(imagePath);
    if (cloning.found) {
      evidence.push('Possible cloning detected');
      tampered = true;
    }

    return {
      tampered,
      evidence
    };
  }

  async performELA(imagePath) {
    try {
      const original = sharp(imagePath);
      const compressed = await original
        .jpeg({ quality: 95 })
        .toBuffer();
      
      const recompressed = await sharp(compressed)
        .jpeg({ quality: 95 })
        .toBuffer();

      const diff = await this.calculateImageDifference(compressed, recompressed);
      
      return {
        suspicious: diff > 0.1,
        score: diff
      };
    } catch (error) {
      return {
        suspicious: false,
        score: 0
      };
    }
  }

  async calculateImageDifference(buffer1, buffer2) {
    const hash1 = createHash('sha256').update(buffer1).digest('hex');
    const hash2 = createHash('sha256').update(buffer2).digest('hex');
    
    let diff = 0;
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] !== hash2[i]) diff++;
    }
    
    return diff / hash1.length;
  }

  async detectCloning(imagePath) {
    return {
      found: false,
      regions: []
    };
  }

  async extractText(imagePath) {
    try {
      await this.initialize();
      const { data: { text } } = await this.tesseractWorker.recognize(imagePath);
      
      return text
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 2);
    } catch (error) {
      console.error('OCR error:', error);
      return [];
    }
  }

  isLikelyStockPhoto(metadata, detectedText) {
    const stockIndicators = [
      metadata.camera && metadata.camera.includes('Canon EOS 5D'),
      metadata.width === 3000 && metadata.height === 2000,
      metadata.software && metadata.software.includes('Adobe'),
      detectedText.some(text => 
        this.watermarkPatterns.some(pattern => 
          text.toLowerCase().includes(pattern)
        )
      )
    ];

    const indicatorCount = stockIndicators.filter(Boolean).length;
    return indicatorCount >= 2;
  }

  async compareImages(image1Path, image2Path) {
    try {
      const hash1 = await this.generatePerceptualHash(image1Path);
      const hash2 = await this.generatePerceptualHash(image2Path);
      
      const distance = this.hammingDistance(hash1, hash2);
      const similarity = 1 - (distance / 64);
      
      return {
        similar: similarity > 0.9,
        similarity,
        distance
      };
    } catch (error) {
      return {
        similar: false,
        similarity: 0,
        distance: 64
      };
    }
  }

  async generatePerceptualHash(imagePath) {
    const image = sharp(imagePath);
    const resized = await image
      .resize(8, 8, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer();

    const pixels = Array.from(resized);
    const avg = pixels.reduce((a, b) => a + b, 0) / pixels.length;
    
    let hash = '';
    for (const pixel of pixels) {
      hash += pixel > avg ? '1' : '0';
    }
    
    return hash;
  }

  hammingDistance(hash1, hash2) {
    let distance = 0;
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] !== hash2[i]) distance++;
    }
    return distance;
  }
}