import { ulid } from '@equipment-platform/events';
import {
  ResumableUploadManager,
  ResumableUpload,
  UploadPart,
  UploadOptions,
  StorageObject
} from '../types.js';

export class ResumableUploadService implements ResumableUploadManager {
  private uploads = new Map<string, ResumableUpload>();
  private uploadParts = new Map<string, Map<number, UploadPart>>();
  private uploadBuffers = new Map<string, Map<number, Buffer>>();

  async initiateUpload(
    options: UploadOptions,
    totalSize: number
  ): Promise<ResumableUpload> {
    const uploadId = `upload_${ulid()}`;
    const key = `uploads/${options.tenantId}/${uploadId}`;
    
    const upload: ResumableUpload = {
      uploadId,
      key,
      tenantId: options.tenantId,
      totalSize,
      uploadedSize: 0,
      parts: [],
      status: 'active',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
    };
    
    this.uploads.set(uploadId, upload);
    this.uploadParts.set(uploadId, new Map());
    this.uploadBuffers.set(uploadId, new Map());
    
    return upload;
  }

  async uploadPart(
    uploadId: string,
    partNumber: number,
    data: Buffer
  ): Promise<UploadPart> {
    const upload = this.uploads.get(uploadId);
    if (!upload) {
      throw new Error(`Upload not found: ${uploadId}`);
    }
    
    if (upload.status !== 'active') {
      throw new Error(`Upload is not active: ${upload.status}`);
    }
    
    // Check if upload expired
    if (new Date(upload.expiresAt) < new Date()) {
      upload.status = 'cancelled';
      throw new Error('Upload has expired');
    }
    
    // Calculate etag (simplified - in production use MD5)
    const etag = `"${partNumber}-${data.length}"`;
    
    const part: UploadPart = {
      partNumber,
      size: data.length,
      etag,
      uploadedAt: new Date().toISOString()
    };
    
    // Store part metadata and data
    this.uploadParts.get(uploadId)!.set(partNumber, part);
    this.uploadBuffers.get(uploadId)!.set(partNumber, data);
    
    // Update upload progress
    upload.uploadedSize += data.length;
    upload.parts.push(part);
    upload.parts.sort((a, b) => a.partNumber - b.partNumber);
    
    return part;
  }

  async completeUpload(uploadId: string): Promise<StorageObject> {
    const upload = this.uploads.get(uploadId);
    if (!upload) {
      throw new Error(`Upload not found: ${uploadId}`);
    }
    
    if (upload.status !== 'active') {
      throw new Error(`Upload is not active: ${upload.status}`);
    }
    
    const parts = this.uploadParts.get(uploadId);
    const buffers = this.uploadBuffers.get(uploadId);
    
    if (!parts || !buffers) {
      throw new Error('Upload parts not found');
    }
    
    // Verify all parts are present
    const expectedParts = Math.ceil(upload.totalSize / (5 * 1024 * 1024)); // 5MB parts
    const actualParts = parts.size;
    
    if (upload.uploadedSize < upload.totalSize) {
      throw new Error(
        `Upload incomplete: ${upload.uploadedSize}/${upload.totalSize} bytes`
      );
    }
    
    // Combine all parts
    const sortedBuffers: Buffer[] = [];
    for (let i = 1; i <= parts.size; i++) {
      const buffer = buffers.get(i);
      if (!buffer) {
        throw new Error(`Missing part ${i}`);
      }
      sortedBuffers.push(buffer);
    }
    
    const completeBuffer = Buffer.concat(sortedBuffers);
    
    // Mark upload as completed
    upload.status = 'completed';
    
    // Clean up
    this.uploadParts.delete(uploadId);
    this.uploadBuffers.delete(uploadId);
    
    // Return mock storage object (in production, this would save to actual storage)
    const storageObject: StorageObject = {
      key: upload.key.replace('uploads/', 'content/'),
      contentHash: 'mock-hash', // Would calculate real hash
      size: completeBuffer.length,
      contentType: 'application/octet-stream',
      metadata: {
        fileName: 'uploaded-file',
        uploadedBy: 'user-id',
        purpose: 'equipment-photo',
        tags: []
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tenantId: upload.tenantId
    };
    
    return storageObject;
  }

  async abortUpload(uploadId: string): Promise<void> {
    const upload = this.uploads.get(uploadId);
    if (!upload) {
      throw new Error(`Upload not found: ${uploadId}`);
    }
    
    upload.status = 'cancelled';
    
    // Clean up
    this.uploadParts.delete(uploadId);
    this.uploadBuffers.delete(uploadId);
  }

  async getUploadStatus(uploadId: string): Promise<ResumableUpload> {
    const upload = this.uploads.get(uploadId);
    if (!upload) {
      throw new Error(`Upload not found: ${uploadId}`);
    }
    
    // Check expiry
    if (upload.status === 'active' && new Date(upload.expiresAt) < new Date()) {
      upload.status = 'cancelled';
    }
    
    return upload;
  }

  async listActiveUploads(tenantId: string): Promise<ResumableUpload[]> {
    const now = new Date();
    const activeUploads: ResumableUpload[] = [];
    
    for (const upload of this.uploads.values()) {
      if (upload.tenantId === tenantId && upload.status === 'active') {
        // Check and update expired uploads
        if (new Date(upload.expiresAt) < now) {
          upload.status = 'cancelled';
        } else {
          activeUploads.push(upload);
        }
      }
    }
    
    return activeUploads;
  }

  /**
   * Clean up expired uploads (would run periodically)
   */
  async cleanupExpiredUploads(): Promise<number> {
    const now = new Date();
    let cleaned = 0;
    
    for (const [uploadId, upload] of this.uploads.entries()) {
      if (new Date(upload.expiresAt) < now && upload.status === 'active') {
        upload.status = 'cancelled';
        this.uploadParts.delete(uploadId);
        this.uploadBuffers.delete(uploadId);
        cleaned++;
      }
    }
    
    return cleaned;
  }

  /**
   * Calculate optimal part size based on file size
   */
  calculatePartSize(totalSize: number): number {
    const MIN_PART_SIZE = 5 * 1024 * 1024; // 5MB
    const MAX_PART_SIZE = 100 * 1024 * 1024; // 100MB
    const MAX_PARTS = 10000;
    
    let partSize = Math.ceil(totalSize / MAX_PARTS);
    partSize = Math.max(partSize, MIN_PART_SIZE);
    partSize = Math.min(partSize, MAX_PART_SIZE);
    
    return partSize;
  }
}