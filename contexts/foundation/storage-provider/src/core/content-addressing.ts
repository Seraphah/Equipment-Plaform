import crypto from 'crypto';
import { ContentAddressing } from '../types.js';

export class ContentAddressService implements ContentAddressing {
  private deduplicationMap = new Map<string, Set<string>>(); // hash -> tenantIds
  
  /**
   * Generate SHA-256 hash for content
   */
  generateHash(data: Buffer): string {
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  /**
   * Verify data matches hash
   */
  verifyHash(data: Buffer, hash: string): boolean {
    const calculatedHash = this.generateHash(data);
    return calculatedHash === hash;
  }

  /**
   * Check if content already exists (deduplication)
   */
  async deduplicate(hash: string, tenantId: string): Promise<boolean> {
    const tenants = this.deduplicationMap.get(hash);
    
    if (tenants) {
      // Content exists, add tenant to allowed list
      tenants.add(tenantId);
      return true; // Deduplicated
    }
    
    // New content
    this.deduplicationMap.set(hash, new Set([tenantId]));
    return false; // Not deduplicated
  }

  /**
   * Get all tenants that have access to content
   */
  getContentTenants(hash: string): string[] {
    const tenants = this.deduplicationMap.get(hash);
    return tenants ? Array.from(tenants) : [];
  }

  /**
   * Remove tenant access to content
   */
  removeTenantAccess(hash: string, tenantId: string): boolean {
    const tenants = this.deduplicationMap.get(hash);
    
    if (!tenants) {
      return false;
    }
    
    tenants.delete(tenantId);
    
    // If no tenants have access, remove the hash entry
    if (tenants.size === 0) {
      this.deduplicationMap.delete(hash);
      return true; // Content can be deleted
    }
    
    return false; // Other tenants still have access
  }

  /**
   * Generate content-addressed storage key
   */
  generateStorageKey(hash: string, extension: string = ''): string {
    // Split hash into directory structure for better file system performance
    // e.g., abc123... -> ab/c1/23/abc123...
    const prefix = hash.substring(0, 6);
    const dir1 = prefix.substring(0, 2);
    const dir2 = prefix.substring(2, 4);
    const dir3 = prefix.substring(4, 6);
    
    return `content/${dir1}/${dir2}/${dir3}/${hash}${extension}`;
  }

  /**
   * Extract hash from storage key
   */
  extractHashFromKey(key: string): string | null {
    const match = key.match(/content\/\w{2}\/\w{2}\/\w{2}\/([a-f0-9]{64})/);
    return match ? match[1] : null;
  }

  /**
   * Calculate storage statistics
   */
  getDeduplicationStats(): {
    uniqueContent: number;
    totalReferences: number;
    averageReferences: number;
  } {
    let totalReferences = 0;
    
    for (const tenants of this.deduplicationMap.values()) {
      totalReferences += tenants.size;
    }
    
    const uniqueContent = this.deduplicationMap.size;
    
    return {
      uniqueContent,
      totalReferences,
      averageReferences: uniqueContent > 0 ? totalReferences / uniqueContent : 0
    };
  }
}