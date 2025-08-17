import { DomainEvent } from '@equipment-platform/events';

export interface User {
  userId: string;
  tenantId: string;
  email: string;
  passwordHash?: string; // Not returned in most operations
  roles: string[];
  permissions: string[];
  devices: DeviceSession[];
  mfaEnabled: boolean;
  mfaSecret?: string; // Encrypted
  backupCodes?: string[]; // Encrypted
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  ipAllowlist?: string[];
  consents: ConsentRecord[];
}

export interface DeviceSession {
  deviceId: string;
  deviceFingerprint: string;
  deviceName?: string;
  lastSeenAt: string;
  ipAddress: string;
  userAgent: string;
  isActive: boolean;
  createdAt: string;
}

export interface Token {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

export interface TokenPayload {
  sub: string; // userId
  tenant: string; // tenantId
  roles: string[];
  permissions: string[];
  device?: string; // deviceId
  iat: number;
  exp: number;
  jti: string; // JWT ID for revocation
}

export interface Credentials {
  email: string;
  password: string;
  tenantId: string;
  deviceFingerprint?: string;
  mfaCode?: string;
}

export interface ConsentPreferences {
  marketing: boolean;
  analytics: boolean;
  thirdPartySharing: boolean;
  dataRetention: 'minimum' | 'standard' | 'extended';
}

export interface ConsentRecord {
  consentId: string;
  type: 'gdpr' | 'casl' | 'pipeda';
  preferences: ConsentPreferences;
  consentedAt: string;
  ipAddress: string;
  version: string;
}

export interface AuthenticationModule {
  authenticate(credentials: Credentials): Promise<Token>;
  validateSession(token: string): Promise<User>;
  checkPermission(user: User, resource: string, action: string): boolean;
  rotateKeys(tenantId: string): Promise<void>;
  updateConsent(userId: string, preferences: ConsentPreferences): Promise<void>;
  revokeDevice(userId: string, deviceId: string): Promise<void>;
  refreshToken(refreshToken: string): Promise<Token>;
  logout(token: string): Promise<void>;
  enableMFA(userId: string): Promise<{ secret: string; qrCode: string }>;
  verifyMFA(userId: string, code: string): Promise<boolean>;
  generateBackupCodes(userId: string): Promise<string[]>;
}

export interface SessionStore {
  set(key: string, value: any, ttl?: number): Promise<void>;
  get(key: string): Promise<any>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

export interface EncryptionService {
  encrypt(data: string, tenantId: string): Promise<string>;
  decrypt(encryptedData: string, tenantId: string): Promise<string>;
  rotateKey(tenantId: string): Promise<void>;
}

export interface TenantConfig {
  tenantId: string;
  encryptionKey: string; // Encrypted master key
  ipAllowlist?: string[];
  ipDenylist?: string[];
  mfaRequired: boolean;
  sessionTimeout: number; // minutes
  passwordPolicy: {
    minLength: number;
    requireUppercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
    maxAge: number; // days
  };
}