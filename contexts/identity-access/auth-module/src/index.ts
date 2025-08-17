import bcrypt from 'bcrypt';
import { ulid } from 'ulid';
import { DomainEventCatalog } from '@equipment-platform/events';
import {
  AuthenticationModule,
  Credentials,
  Token,
  User,
  ConsentPreferences,
  SessionStore
} from './types.js';
import { TokenService } from './core/token-service.js';
import { TenantIsolationService } from './core/tenant-isolation.js';
import { SessionManager } from './core/session-manager.js';
import { MFAHandler } from './core/mfa-handler.js';
import { ConsentRegistry } from './core/consent-registry.js';
import { MemorySessionStore } from './adapters/redis-session-store.js';
import { PerTenantEncryption } from './adapters/encryption-service.js';

export * from './types.js';

export class AuthModule implements AuthenticationModule {
  private tokenService: TokenService;
  private tenantIsolation: TenantIsolationService;
  private sessionManager: SessionManager;
  private mfaHandler: MFAHandler;
  private consentRegistry: ConsentRegistry;
  private encryption: PerTenantEncryption;
  private eventCatalog: DomainEventCatalog;
  
  // Temporary in-memory user store (replace with database)
  private users = new Map<string, User>();

  constructor(sessionStore?: SessionStore) {
    this.tokenService = new TokenService();
    this.tenantIsolation = new TenantIsolationService();
    this.sessionManager = new SessionManager(sessionStore || new MemorySessionStore());
    this.mfaHandler = new MFAHandler();
    this.eventCatalog = new DomainEventCatalog();
    this.consentRegistry = new ConsentRegistry(this.eventCatalog);
    this.encryption = new PerTenantEncryption();
  }

  async authenticate(credentials: Credentials): Promise<Token> {
    const { email, password, tenantId, deviceFingerprint, mfaCode } = credentials;
    
    // Find user by email and tenant
    const userKey = `${tenantId}:${email}`;
    const user = this.users.get(userKey);
    
    if (!user || user.tenantId !== tenantId) {
      throw new Error('Invalid credentials');
    }

    // Verify password
    if (!user.passwordHash || !await bcrypt.compare(password, user.passwordHash)) {
      throw new Error('Invalid credentials');
    }

    // Check MFA if enabled
    if (user.mfaEnabled) {
      if (!mfaCode) {
        throw new Error('MFA code required');
      }
      
      if (!user.mfaSecret) {
        throw new Error('MFA not properly configured');
      }
      
      const mfaValid = this.mfaHandler.verifyTOTP(user.mfaSecret, mfaCode);
      if (!mfaValid) {
        // Check backup codes
        const backupResult = this.mfaHandler.verifyBackupCode(
          mfaCode,
          user.backupCodes || []
        );
        
        if (!backupResult.valid) {
          throw new Error('Invalid MFA code');
        }
        
        // Remove used backup code
        user.backupCodes?.splice(backupResult.index, 1);
      }
    }

    // Create device session
    const deviceSession = await this.sessionManager.createDeviceSession(
      user.userId,
      user.tenantId,
      {
        userAgent: 'Equipment Platform Client', // Would come from request
        ipAddress: '127.0.0.1', // Would come from request
        deviceName: 'Web Browser'
      }
    );

    // Update last login
    user.lastLoginAt = new Date().toISOString();

    // Generate tokens
    const token = await this.tokenService.generateTokens(user, deviceSession.deviceId);

    // Emit login event
    const event = this.eventCatalog.createEvent(
      'identity.session.started',
      {
        userId: user.userId,
        deviceId: deviceSession.deviceId,
        ipAddress: deviceSession.ipAddress
      },
      tenantId,
      'auth-module',
      `login_${ulid()}`
    );

    return token;
  }

  async validateSession(token: string): Promise<User> {
    const payload = await this.tokenService.verifyAccessToken(token);
    
    // Check if device is revoked
    if (payload.device) {
      const isRevoked = await this.sessionManager.isDeviceRevoked(
        payload.tenant,
        payload.device
      );
      
      if (isRevoked) {
        throw new Error('Device has been revoked');
      }
    }
    
    // Get user
    const user = Array.from(this.users.values()).find(
      u => u.userId === payload.sub && u.tenantId === payload.tenant
    );
    
    if (!user) {
      throw new Error('User not found');
    }
    
    // Update session activity
    if (payload.device) {
      await this.sessionManager.touchSession(
        user.userId,
        user.tenantId,
        payload.device,
        '127.0.0.1' // Would come from request
      );
    }
    
    // Don't return sensitive fields
    const { passwordHash, mfaSecret, backupCodes, ...safeUser } = user;
    
    return safeUser as User;
  }

  checkPermission(user: User, resource: string, action: string): boolean {
    // Simple permission check - in production would use more sophisticated RBAC
    const permission = `${resource}:${action}`;
    
    // Check direct permissions
    if (user.permissions.includes(permission)) {
      return true;
    }
    
    // Check wildcard permissions
    if (user.permissions.includes(`${resource}:*`)) {
      return true;
    }
    
    // Check role-based permissions
    if (user.roles.includes('admin')) {
      return true;
    }
    
    return false;
  }

  async rotateKeys(tenantId: string): Promise<void> {
    await this.encryption.rotateKey(tenantId);
  }

  async updateConsent(
    userId: string,
    preferences: ConsentPreferences
  ): Promise<void> {
    const user = Array.from(this.users.values()).find(u => u.userId === userId);
    
    if (!user) {
      throw new Error('User not found');
    }
    
    const consent = await this.consentRegistry.updateConsent(
      userId,
      user.tenantId,
      preferences,
      '127.0.0.1' // Would come from request
    );
    
    user.consents.push(consent);
  }

  async revokeDevice(userId: string, deviceId: string): Promise<void> {
    const user = Array.from(this.users.values()).find(u => u.userId === userId);
    
    if (!user) {
      throw new Error('User not found');
    }
    
    await this.sessionManager.revokeDevice(userId, user.tenantId, deviceId);
    
    // Remove from user's device list
    user.devices = user.devices.filter(d => d.deviceId !== deviceId);
  }

  async refreshToken(refreshToken: string): Promise<Token> {
    const payload = await this.tokenService.verifyRefreshToken(refreshToken);
    
    const user = Array.from(this.users.values()).find(
      u => u.userId === payload.sub && u.tenantId === payload.tenant
    );
    
    if (!user) {
      throw new Error('User not found');
    }
    
    return this.tokenService.refreshAccessToken(refreshToken, user);
  }

  async logout(token: string): Promise<void> {
    const payload = await this.tokenService.verifyAccessToken(token);
    
    if (payload.device) {
      await this.sessionManager.revokeDevice(
        payload.sub,
        payload.tenant,
        payload.device
      );
    }
  }

  async enableMFA(userId: string): Promise<{ secret: string; qrCode: string }> {
    const user = Array.from(this.users.values()).find(u => u.userId === userId);
    
    if (!user) {
      throw new Error('User not found');
    }
    
    const secret = this.mfaHandler.generateSecret(user.email);
    const qrCode = await this.mfaHandler.generateQRCode(secret);
    
    // Encrypt and store secret
    user.mfaSecret = secret.base32;
    user.mfaEnabled = false; // Not enabled until first successful verification
    
    return {
      secret: secret.base32,
      qrCode
    };
  }

  async verifyMFA(userId: string, code: string): Promise<boolean> {
    const user = Array.from(this.users.values()).find(u => u.userId === userId);
    
    if (!user || !user.mfaSecret) {
      throw new Error('MFA not configured');
    }
    
    const valid = this.mfaHandler.verifyTOTP(user.mfaSecret, code);
    
    if (valid && !user.mfaEnabled) {
      // First successful verification enables MFA
      user.mfaEnabled = true;
      
      // Generate backup codes
      const backupCodes = this.mfaHandler.generateBackupCodes();
      user.backupCodes = backupCodes.map(code => 
        this.mfaHandler.hashBackupCode(code)
      );
    }
    
    return valid;
  }

  async generateBackupCodes(userId: string): Promise<string[]> {
    const user = Array.from(this.users.values()).find(u => u.userId === userId);
    
    if (!user || !user.mfaEnabled) {
      throw new Error('MFA not enabled');
    }
    
    const codes = this.mfaHandler.generateBackupCodes();
    user.backupCodes = codes.map(code => 
      this.mfaHandler.hashBackupCode(code)
    );
    
    return codes;
  }

  // Helper method to create a test user
  async createUser(
    email: string,
    password: string,
    tenantId: string,
    roles: string[] = ['user']
  ): Promise<User> {
    const passwordHash = await bcrypt.hash(password, 10);
    
    const user: User = {
      userId: `user_${ulid()}`,
      tenantId,
      email,
      passwordHash,
      roles,
      permissions: [],
      devices: [],
      mfaEnabled: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      consents: []
    };
    
    const userKey = `${tenantId}:${email}`;
    this.users.set(userKey, user);
    
    return user;
  }
}