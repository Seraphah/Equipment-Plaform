import crypto from 'crypto';
import { EncryptionService } from '../types.js';

export class PerTenantEncryption implements EncryptionService {
  private tenantKeys = new Map<string, Buffer>();
  private algorithm = 'aes-256-gcm';

  constructor() {
    // In production, keys would be loaded from secure key management (KMS, Vault, etc.)
  }

  /**
   * Get or generate encryption key for tenant
   */
  private getTenantKey(tenantId: string): Buffer {
    let key = this.tenantKeys.get(tenantId);
    
    if (!key) {
      // Generate new key for tenant
      key = crypto.randomBytes(32);
      this.tenantKeys.set(tenantId, key);
      
      // In production, persist to secure storage
      this.persistKey(tenantId, key);
    }
    
    return key;
  }

  /**
   * Persist key to secure storage (placeholder)
   */
  private persistKey(tenantId: string, key: Buffer): void {
    // In production:
    // - Encrypt key with master key
    // - Store in database or key management service
    // - Set up key rotation schedule
    console.log(`Key generated for tenant ${tenantId}`);
  }

  async encrypt(data: string, tenantId: string): Promise<string> {
    const key = this.getTenantKey(tenantId);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipheriv(this.algorithm, key, iv);
    
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    // Combine iv, authTag, and encrypted data
    const combined = Buffer.concat([
      iv,
      authTag,
      Buffer.from(encrypted, 'hex')
    ]);
    
    return combined.toString('base64');
  }

  async decrypt(encryptedData: string, tenantId: string): Promise<string> {
    const key = this.getTenantKey(tenantId);
    const combined = Buffer.from(encryptedData, 'base64');
    
    // Extract components
    const iv = combined.slice(0, 16);
    const authTag = combined.slice(16, 32);
    const encrypted = combined.slice(32);
    
    const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, undefined, 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  async rotateKey(tenantId: string): Promise<void> {
    const oldKey = this.tenantKeys.get(tenantId);
    if (!oldKey) {
      throw new Error(`No key found for tenant ${tenantId}`);
    }
    
    // Generate new key
    const newKey = crypto.randomBytes(32);
    
    // In production:
    // 1. Decrypt all data with old key
    // 2. Re-encrypt with new key
    // 3. Update all encrypted fields
    // 4. Mark old key for deletion after grace period
    
    this.tenantKeys.set(tenantId, newKey);
    this.persistKey(tenantId, newKey);
    
    console.log(`Key rotated for tenant ${tenantId}`);
  }

  /**
   * Encrypt specific PII fields in an object
   */
  async encryptPIIFields<T extends Record<string, any>>(
    obj: T,
    piiFields: string[],
    tenantId: string
  ): Promise<T> {
    const encrypted = { ...obj };
    
    for (const field of piiFields) {
      if (field in encrypted && typeof encrypted[field] === 'string') {
        encrypted[field] = await this.encrypt(encrypted[field], tenantId);
      }
    }
    
    return encrypted;
  }

  /**
   * Decrypt specific PII fields in an object
   */
  async decryptPIIFields<T extends Record<string, any>>(
    obj: T,
    piiFields: string[],
    tenantId: string
  ): Promise<T> {
    const decrypted = { ...obj };
    
    for (const field of piiFields) {
      if (field in decrypted && typeof decrypted[field] === 'string') {
        try {
          decrypted[field] = await this.decrypt(decrypted[field], tenantId);
        } catch (err) {
          // Field might not be encrypted
          console.warn(`Failed to decrypt field ${field}:`, err);
        }
      }
    }
    
    return decrypted;
  }
}