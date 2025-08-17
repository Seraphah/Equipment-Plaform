export interface StorageObject {
  key: string;
  contentHash: string; // SHA-256 hash for content addressing
  size: number;
  contentType: string;
  metadata: StorageMetadata;
  createdAt: string;
  updatedAt: string;
  tenantId: string;
}

export interface StorageMetadata {
  fileName: string;
  uploadedBy: string;
  purpose: MediaPurpose;
  tags: string[];
  dimensions?: {
    width: number;
    height: number;
  };
  duration?: number; // For videos in seconds
  thumbnails?: {
    small: string;  // Storage key
    medium: string;
    large: string;
  };
  processing?: {
    status: 'pending' | 'processing' | 'completed' | 'failed';
    error?: string;
    completedAt?: string;
  };
  custom?: Record<string, any>;
}

export type MediaPurpose = 
  | 'equipment-photo'
  | 'equipment-video'
  | 'equipment-360'
  | 'equipment-document'
  | 'inspection-report'
  | 'bill-of-sale'
  | 'wire-instructions'
  | 'company-logo'
  | 'user-avatar'
  | 'attachment';

export interface UploadOptions {
  tenantId: string;
  userId: string;
  purpose: MediaPurpose;
  tags?: string[];
  fileName: string;
  contentType?: string;
  generateThumbnails?: boolean;
  maxSize?: number; // bytes
  allowedTypes?: string[];
}

export interface DownloadOptions {
  responseType?: 'stream' | 'buffer' | 'url';
  expiresIn?: number; // seconds for presigned URLs
  thumbnail?: 'small' | 'medium' | 'large';
}

export interface StorageProvider {
  upload(data: Buffer | NodeJS.ReadableStream, options: UploadOptions): Promise<StorageObject>;
  download(key: string, options?: DownloadOptions): Promise<Buffer | NodeJS.ReadableStream | string>;
  delete(key: string, tenantId: string): Promise<void>;
  exists(key: string, tenantId: string): Promise<boolean>;
  getMetadata(key: string, tenantId: string): Promise<StorageObject>;
  updateMetadata(key: string, tenantId: string, metadata: Partial<StorageMetadata>): Promise<StorageObject>;
  listObjects(tenantId: string, options?: ListOptions): Promise<StorageListResult>;
  getUsage(tenantId: string): Promise<StorageUsage>;
  generatePresignedUrl(key: string, tenantId: string, expiresIn?: number): Promise<string>;
}

export interface ListOptions {
  prefix?: string;
  purpose?: MediaPurpose;
  tags?: string[];
  limit?: number;
  continuationToken?: string;
  orderBy?: 'createdAt' | 'size' | 'fileName';
  orderDirection?: 'asc' | 'desc';
}

export interface StorageListResult {
  objects: StorageObject[];
  continuationToken?: string;
  hasMore: boolean;
  totalCount: number;
}

export interface StorageUsage {
  tenantId: string;
  totalSize: number;
  objectCount: number;
  byPurpose: Record<MediaPurpose, { size: number; count: number }>;
  quotaLimit?: number;
  quotaUsedPercent?: number;
}

export interface ContentAddressing {
  generateHash(data: Buffer): string;
  verifyHash(data: Buffer, hash: string): boolean;
  deduplicate(hash: string, tenantId: string): Promise<boolean>;
}

export interface ResumableUpload {
  uploadId: string;
  key: string;
  tenantId: string;
  totalSize: number;
  uploadedSize: number;
  parts: UploadPart[];
  status: 'active' | 'completed' | 'cancelled';
  expiresAt: string;
}

export interface UploadPart {
  partNumber: number;
  size: number;
  etag: string;
  uploadedAt: string;
}

export interface ResumableUploadManager {
  initiateUpload(options: UploadOptions, totalSize: number): Promise<ResumableUpload>;
  uploadPart(uploadId: string, partNumber: number, data: Buffer): Promise<UploadPart>;
  completeUpload(uploadId: string): Promise<StorageObject>;
  abortUpload(uploadId: string): Promise<void>;
  getUploadStatus(uploadId: string): Promise<ResumableUpload>;
  listActiveUploads(tenantId: string): Promise<ResumableUpload[]>;
}