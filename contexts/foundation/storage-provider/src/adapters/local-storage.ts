import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { pipeline } from 'stream/promises';
import { createReadStream, createWriteStream } from 'fs';
import {
  StorageProvider,
  StorageObject,
  UploadOptions,
  DownloadOptions,
  ListOptions,
  StorageListResult,
  StorageUsage,
  StorageMetadata
} from '../types.js';
import { ContentAddressService } from '../core/content-addressing.js';
import { MediaProcessor } from '../core/media-processor.js';
import { ulid } from '@equipment-platform/events';
import mime from 'mime-types';

export class LocalStorageProvider implements StorageProvider {
  private basePath: string;
  private contentAddress: ContentAddressService;
  private mediaProcessor: MediaProcessor;
  private metadata = new Map<string, StorageObject>();

  constructor(basePath: string = './storage') {
    this.basePath = path.resolve(basePath);
    this.contentAddress = new ContentAddressService();
    this.mediaProcessor = new MediaProcessor();
    this.initializeStorage();
  }

  private async initializeStorage(): Promise<void> {
    // Create base directories
    const dirs = [
      this.basePath,
      path.join(this.basePath, 'content'),
      path.join(this.basePath, 'thumbnails'),
      path.join(this.basePath, 'temp')
    ];

    for (const dir of dirs) {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  async upload(
    data: Buffer | NodeJS.ReadableStream,
    options: UploadOptions
  ): Promise<StorageObject> {
    // Convert stream to buffer if needed
    const buffer = Buffer.isBuffer(data) ? data : await this.streamToBuffer(data);

    // Validate file
    if (options.maxSize && buffer.length > options.maxSize) {
      throw new Error(`File size ${buffer.length} exceeds maximum ${options.maxSize}`);
    }

    // Generate content hash
    const contentHash = this.contentAddress.generateHash(buffer);
    
    // Check deduplication
    const isDuplicate = await this.contentAddress.deduplicate(contentHash, options.tenantId);
    
    // Determine content type
    const contentType = options.contentType || 
      mime.lookup(options.fileName) || 
      'application/octet-stream';

    // Generate storage key
    const extension = path.extname(options.fileName);
    const storageKey = this.contentAddress.generateStorageKey(contentHash, extension);
    const filePath = path.join(this.basePath, storageKey);

    // Create metadata
    const metadata: StorageMetadata = {
      fileName: options.fileName,
      uploadedBy: options.userId,
      purpose: options.purpose,
      tags: options.tags || []
    };

    // Process media if it's an image
    if (contentType.startsWith('image/') && options.generateThumbnails !== false) {
      try {
        const processed = await this.mediaProcessor.processImage(buffer);
        metadata.dimensions = {
          width: processed.metadata.width,
          height: processed.metadata.height
        };

        // Save thumbnails
        if (processed.thumbnails) {
          const thumbKeys = await this.saveThumbnails(contentHash, processed.thumbnails);
          metadata.thumbnails = thumbKeys;
        }

        metadata.processing = {
          status: 'completed',
          completedAt: new Date().toISOString()
        };
      } catch (error) {
        metadata.processing = {
          status: 'failed',
          error: String(error)
        };
      }
    }

    // Save file if not duplicate
    if (!isDuplicate) {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, buffer);
    }

    // Create storage object
    const storageObject: StorageObject = {
      key: storageKey,
      contentHash,
      size: buffer.length,
      contentType,
      metadata,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tenantId: options.tenantId
    };

    // Store metadata
    this.metadata.set(`${options.tenantId}:${storageKey}`, storageObject);

    return storageObject;
  }

  async download(
    key: string,
    options?: DownloadOptions
  ): Promise<Buffer | NodeJS.ReadableStream | string> {
    const filePath = path.join(this.basePath, key);

    // Check if file exists
    try {
      await fs.access(filePath);
    } catch {
      throw new Error(`File not found: ${key}`);
    }

    // Handle thumbnail request
    if (options?.thumbnail) {
      const thumbKey = await this.getThumbnailKey(key, options.thumbnail);
      if (thumbKey) {
        const thumbPath = path.join(this.basePath, thumbKey);
        return this.download(thumbKey, { ...options, thumbnail: undefined });
      }
    }

    // Return based on response type
    switch (options?.responseType) {
      case 'stream':
        return createReadStream(filePath);
      
      case 'url':
        // For local storage, return file:// URL
        return `file://${filePath}`;
      
      case 'buffer':
      default:
        return fs.readFile(filePath);
    }
  }

  async delete(key: string, tenantId: string): Promise<void> {
    const contentHash = this.contentAddress.extractHashFromKey(key);
    
    if (contentHash) {
      // Remove tenant access
      const canDelete = this.contentAddress.removeTenantAccess(contentHash, tenantId);
      
      if (canDelete) {
        // No other tenants have access, safe to delete
        const filePath = path.join(this.basePath, key);
        await fs.unlink(filePath).catch(() => {}); // Ignore if already deleted
        
        // Delete thumbnails
        const metadata = this.metadata.get(`${tenantId}:${key}`);
        if (metadata?.metadata.thumbnails) {
          for (const thumbKey of Object.values(metadata.metadata.thumbnails)) {
            await fs.unlink(path.join(this.basePath, thumbKey)).catch(() => {});
          }
        }
      }
    }
    
    // Remove metadata
    this.metadata.delete(`${tenantId}:${key}`);
  }

  async exists(key: string, tenantId: string): Promise<boolean> {
    const filePath = path.join(this.basePath, key);
    try {
      await fs.access(filePath);
      
      // Check if tenant has access
      const contentHash = this.contentAddress.extractHashFromKey(key);
      if (contentHash) {
        const tenants = this.contentAddress.getContentTenants(contentHash);
        return tenants.includes(tenantId);
      }
      
      return true;
    } catch {
      return false;
    }
  }

  async getMetadata(key: string, tenantId: string): Promise<StorageObject> {
    const metadata = this.metadata.get(`${tenantId}:${key}`);
    
    if (!metadata) {
      throw new Error(`Metadata not found for ${key}`);
    }
    
    return metadata;
  }

  async updateMetadata(
    key: string,
    tenantId: string,
    updates: Partial<StorageMetadata>
  ): Promise<StorageObject> {
    const existing = await this.getMetadata(key, tenantId);
    
    existing.metadata = {
      ...existing.metadata,
      ...updates
    };
    existing.updatedAt = new Date().toISOString();
    
    this.metadata.set(`${tenantId}:${key}`, existing);
    
    return existing;
  }

  async listObjects(
    tenantId: string,
    options?: ListOptions
  ): Promise<StorageListResult> {
    const objects: StorageObject[] = [];
    
    // Filter metadata by tenant
    for (const [key, obj] of this.metadata.entries()) {
      if (!key.startsWith(`${tenantId}:`)) continue;
      
      // Apply filters
      if (options?.purpose && obj.metadata.purpose !== options.purpose) continue;
      if (options?.tags?.length) {
        const hasAllTags = options.tags.every(tag => 
          obj.metadata.tags.includes(tag)
        );
        if (!hasAllTags) continue;
      }
      
      objects.push(obj);
    }
    
    // Sort
    if (options?.orderBy) {
      objects.sort((a, b) => {
        let aVal: any, bVal: any;
        
        switch (options.orderBy) {
          case 'size':
            aVal = a.size;
            bVal = b.size;
            break;
          case 'fileName':
            aVal = a.metadata.fileName;
            bVal = b.metadata.fileName;
            break;
          case 'createdAt':
          default:
            aVal = a.createdAt;
            bVal = b.createdAt;
        }
        
        const direction = options.orderDirection === 'desc' ? -1 : 1;
        return aVal > bVal ? direction : -direction;
      });
    }
    
    // Paginate
    const limit = options?.limit || 100;
    const start = 0; // Would use continuation token in production
    const paginatedObjects = objects.slice(start, start + limit);
    
    return {
      objects: paginatedObjects,
      hasMore: objects.length > start + limit,
      totalCount: objects.length
    };
  }

  async getUsage(tenantId: string): Promise<StorageUsage> {
    let totalSize = 0;
    let objectCount = 0;
    const byPurpose: Record<string, { size: number; count: number }> = {};
    
    for (const [key, obj] of this.metadata.entries()) {
      if (!key.startsWith(`${tenantId}:`)) continue;
      
      totalSize += obj.size;
      objectCount++;
      
      const purpose = obj.metadata.purpose;
      if (!byPurpose[purpose]) {
        byPurpose[purpose] = { size: 0, count: 0 };
      }
      byPurpose[purpose].size += obj.size;
      byPurpose[purpose].count++;
    }
    
    return {
      tenantId,
      totalSize,
      objectCount,
      byPurpose: byPurpose as any
    };
  }

  async generatePresignedUrl(
    key: string,
    tenantId: string,
    expiresIn: number = 3600
  ): Promise<string> {
    // For local storage, generate a temporary access token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + expiresIn * 1000;
    
    // In production, store token -> key mapping
    return `http://localhost:3000/storage/${key}?token=${token}&expires=${expiresAt}`;
  }

  // Helper methods

  private async streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  private async saveThumbnails(
    contentHash: string,
    thumbnails: { small: Buffer; medium: Buffer; large: Buffer }
  ): Promise<{ small: string; medium: string; large: string }> {
    const keys = {
      small: `thumbnails/${contentHash}_small.jpg`,
      medium: `thumbnails/${contentHash}_medium.jpg`,
      large: `thumbnails/${contentHash}_large.jpg`
    };

    await Promise.all([
      fs.writeFile(path.join(this.basePath, keys.small), thumbnails.small),
      fs.writeFile(path.join(this.basePath, keys.medium), thumbnails.medium),
      fs.writeFile(path.join(this.basePath, keys.large), thumbnails.large)
    ]);

    return keys;
  }

  private async getThumbnailKey(
    key: string,
    size: 'small' | 'medium' | 'large'
  ): Promise<string | null> {
    const contentHash = this.contentAddress.extractHashFromKey(key);
    if (!contentHash) return null;
    
    return `thumbnails/${contentHash}_${size}.jpg`;
  }
}