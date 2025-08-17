import { DomainEventCatalog } from '@equipment-platform/events';
import {
  StorageProvider,
  StorageObject,
  UploadOptions,
  DownloadOptions,
  ResumableUploadManager
} from './types.js';
import { LocalStorageProvider } from './adapters/local-storage.js';
import { ContentAddressService } from './core/content-addressing.js';
import { ResumableUploadService } from './core/resumable-upload.js';
import { MediaProcessor } from './core/media-processor.js';

export * from './types.js';
export { ContentAddressService } from './core/content-addressing.js';
export { ResumableUploadService } from './core/resumable-upload.js';
export { MediaProcessor } from './core/media-processor.js';

export class StorageService {
  private provider: StorageProvider;
  private resumableUpload: ResumableUploadManager;
  private eventCatalog: DomainEventCatalog;
  private contentAddress: ContentAddressService;

  constructor(provider?: StorageProvider) {
    this.provider = provider || new LocalStorageProvider();
    this.resumableUpload = new ResumableUploadService();
    this.eventCatalog = new DomainEventCatalog();
    this.contentAddress = new ContentAddressService();
  }

  /**
   * Upload file with automatic content addressing
   */
  async upload(
    data: Buffer | NodeJS.ReadableStream,
    options: UploadOptions
  ): Promise<StorageObject> {
    // Validate quota before upload
    const usage = await this.provider.getUsage(options.tenantId);
    if (usage.quotaLimit && usage.totalSize + (data as Buffer).length > usage.quotaLimit) {
      // Emit quota exceeded event
      const event = this.eventCatalog.createEvent(
        'foundation.storage.quota.exceeded',
        {
          tenantId: options.tenantId,
          currentUsage: usage.totalSize,
          quotaLimit: usage.quotaLimit,
          attemptedSize: (data as Buffer).length
        },
        options.tenantId,
        'storage-service',
        `quota_${Date.now()}`
      );
      
      throw new Error('Storage quota exceeded');
    }

    // Upload file
    const result = await this.provider.upload(data, options);

    // Emit upload event
    const uploadEvent = this.eventCatalog.createEvent(
      'catalog.media.uploaded',
      {
        storageKey: result.key,
        contentHash: result.contentHash,
        fileName: result.metadata.fileName,
        purpose: result.metadata.purpose,
        size: result.size,
        contentType: result.contentType
      },
      options.tenantId,
      'storage-service',
      `upload_${Date.now()}`
    );

    return result;
  }

  /**
   * Download file
   */
  async download(
    key: string,
    tenantId: string,
    options?: DownloadOptions
  ): Promise<Buffer | NodeJS.ReadableStream | string> {
    // Verify tenant has access
    const exists = await this.provider.exists(key, tenantId);
    if (!exists) {
      throw new Error('File not found or access denied');
    }

    return this.provider.download(key, options);
  }

  /**
   * Delete file
   */
  async delete(key: string, tenantId: string): Promise<void> {
    await this.provider.delete(key, tenantId);
  }

  /**
   * Get storage metadata
   */
  async getMetadata(key: string, tenantId: string): Promise<StorageObject> {
    return this.provider.getMetadata(key, tenantId);
  }

  /**
   * Update metadata
   */
  async updateMetadata(
    key: string,
    tenantId: string,
    metadata: Partial<StorageObject['metadata']>
  ): Promise<StorageObject> {
    return this.provider.updateMetadata(key, tenantId, metadata);
  }

  /**
   * List objects
   */
  async listObjects(tenantId: string, options?: any): Promise<any> {
    return this.provider.listObjects(tenantId, options);
  }

  /**
   * Get storage usage
   */
  async getUsage(tenantId: string): Promise<any> {
    return this.provider.getUsage(tenantId);
  }

  /**
   * Generate presigned URL
   */
  async generatePresignedUrl(
    key: string,
    tenantId: string,
    expiresIn?: number
  ): Promise<string> {
    return this.provider.generatePresignedUrl(key, tenantId, expiresIn);
  }

  /**
   * Start resumable upload
   */
  async startResumableUpload(
    options: UploadOptions,
    totalSize: number
  ): Promise<any> {
    return this.resumableUpload.initiateUpload(options, totalSize);
  }

  /**
   * Upload part for resumable upload
   */
  async uploadPart(
    uploadId: string,
    partNumber: number,
    data: Buffer
  ): Promise<any> {
    return this.resumableUpload.uploadPart(uploadId, partNumber, data);
  }

  /**
   * Complete resumable upload
   */
  async completeResumableUpload(uploadId: string): Promise<StorageObject> {
    const result = await this.resumableUpload.completeUpload(uploadId);
    
    // Process the completed upload through the storage provider
    // In production, this would move the assembled file to permanent storage
    
    return result;
  }

  /**
   * Abort resumable upload
   */
  async abortResumableUpload(uploadId: string): Promise<void> {
    return this.resumableUpload.abortUpload(uploadId);
  }

  /**
   * Get resumable upload status
   */
  async getResumableUploadStatus(uploadId: string): Promise<any> {
    return this.resumableUpload.getUploadStatus(uploadId);
  }

  /**
   * List active resumable uploads
   */
  async listResumableUploads(tenantId: string): Promise<any[]> {
    return this.resumableUpload.listActiveUploads(tenantId);
  }

  /**
   * Verify file integrity
   */
  async verifyIntegrity(key: string, tenantId: string): Promise<boolean> {
    const metadata = await this.provider.getMetadata(key, tenantId);
    const data = await this.provider.download(key) as Buffer;
    
    return this.contentAddress.verifyHash(data, metadata.contentHash);
  }

  /**
   * Get deduplication statistics
   */
  getDeduplicationStats(): any {
    return this.contentAddress.getDeduplicationStats();
  }
}