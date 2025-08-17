import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import crypto from 'crypto';
import { ulid } from 'ulid';

export class MFAHandler {
  private readonly appName = 'Equipment Platform';
  
  /**
   * Generate TOTP secret
   */
  generateSecret(userEmail: string): speakeasy.GeneratedSecret {
    return speakeasy.generateSecret({
      name: `${this.appName} (${userEmail})`,
      length: 32
    });
  }

  /**
   * Generate QR code for authenticator apps
   */
  async generateQRCode(secret: speakeasy.GeneratedSecret): Promise<string> {
    if (!secret.otpauth_url) {
      throw new Error('No OTP URL in secret');
    }
    
    return qrcode.toDataURL(secret.otpauth_url);
  }

  /**
   * Verify TOTP code
   */
  verifyTOTP(secret: string, token: string): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 2 // Allow 2 intervals before/after for clock drift
    });
  }

  /**
   * Generate backup codes
   */
  generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    
    for (let i = 0; i < count; i++) {
      // Generate 8-character alphanumeric code
      const code = crypto
        .randomBytes(6)
        .toString('base64')
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 8)
        .toUpperCase();
      
      codes.push(code);
    }
    
    return codes;
  }

  /**
   * Hash backup code for storage
   */
  hashBackupCode(code: string): string {
    return crypto
      .createHash('sha256')
      .update(code.toUpperCase())
      .digest('hex');
  }

  /**
   * Verify backup code
   */
  verifyBackupCode(
    code: string,
    hashedCodes: string[]
  ): { valid: boolean; index: number } {
    const hashedInput = this.hashBackupCode(code);
    
    const index = hashedCodes.findIndex(hash => hash === hashedInput);
    
    return {
      valid: index !== -1,
      index
    };
  }

  /**
   * Generate challenge for additional verification
   */
  generateChallenge(): { challenge: string; expiresAt: string } {
    const challenge = ulid();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes
    
    return { challenge, expiresAt };
  }

  /**
   * Generate recovery token for account recovery
   */
  generateRecoveryToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}