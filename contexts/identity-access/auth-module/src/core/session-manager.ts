import crypto from 'crypto';
import { ulid } from 'ulid';
import { DeviceSession, SessionStore, User } from '../types.js';

export class SessionManager {
  constructor(private store: SessionStore) {}

  /**
   * Calculate device fingerprint from user agent and other factors
   */
  calculateFingerprint(
    userAgent: string,
    ipAddress: string,
    acceptHeaders?: string
  ): string {
    const data = `${userAgent}|${ipAddress}|${acceptHeaders || ''}`;
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Create new device session
   */
  async createDeviceSession(
    userId: string,
    tenantId: string,
    deviceInfo: {
      userAgent: string;
      ipAddress: string;
      deviceName?: string;
    }
  ): Promise<DeviceSession> {
    const deviceId = `dev_${ulid()}`;
    const fingerprint = this.calculateFingerprint(
      deviceInfo.userAgent,
      deviceInfo.ipAddress
    );

    const session: DeviceSession = {
      deviceId,
      deviceFingerprint: fingerprint,
      deviceName: deviceInfo.deviceName,
      lastSeenAt: new Date().toISOString(),
      ipAddress: deviceInfo.ipAddress,
      userAgent: deviceInfo.userAgent,
      isActive: true,
      createdAt: new Date().toISOString()
    };

    // Store session with TTL
    const sessionKey = `session:${tenantId}:${userId}:${deviceId}`;
    await this.store.set(sessionKey, session, 30 * 60); // 30 minutes

    // Store device list for user
    const deviceListKey = `devices:${tenantId}:${userId}`;
    const devices = (await this.store.get(deviceListKey)) || [];
    devices.push(deviceId);
    await this.store.set(deviceListKey, devices);

    return session;
  }

  /**
   * Get active sessions for user
   */
  async getUserSessions(
    userId: string,
    tenantId: string
  ): Promise<DeviceSession[]> {
    const deviceListKey = `devices:${tenantId}:${userId}`;
    const deviceIds = (await this.store.get(deviceListKey)) || [];
    
    const sessions: DeviceSession[] = [];
    for (const deviceId of deviceIds) {
      const sessionKey = `session:${tenantId}:${userId}:${deviceId}`;
      const session = await this.store.get(sessionKey);
      if (session) {
        sessions.push(session);
      }
    }
    
    return sessions;
  }

  /**
   * Revoke device session
   */
  async revokeDevice(
    userId: string,
    tenantId: string,
    deviceId: string
  ): Promise<void> {
    const sessionKey = `session:${tenantId}:${userId}:${deviceId}`;
    await this.store.delete(sessionKey);
    
    // Remove from device list
    const deviceListKey = `devices:${tenantId}:${userId}`;
    const devices = (await this.store.get(deviceListKey)) || [];
    const updatedDevices = devices.filter((id: string) => id !== deviceId);
    await this.store.set(deviceListKey, updatedDevices);
    
    // Add to revoked list
    const revokedKey = `revoked:${tenantId}:${deviceId}`;
    await this.store.set(revokedKey, true, 7 * 24 * 60 * 60); // 7 days
  }

  /**
   * Check if device is revoked
   */
  async isDeviceRevoked(
    tenantId: string,
    deviceId: string
  ): Promise<boolean> {
    const revokedKey = `revoked:${tenantId}:${deviceId}`;
    return await this.store.exists(revokedKey);
  }

  /**
   * Update session activity
   */
  async touchSession(
    userId: string,
    tenantId: string,
    deviceId: string,
    ipAddress: string
  ): Promise<void> {
    const sessionKey = `session:${tenantId}:${userId}:${deviceId}`;
    const session = await this.store.get(sessionKey);
    
    if (session) {
      session.lastSeenAt = new Date().toISOString();
      session.ipAddress = ipAddress;
      await this.store.set(sessionKey, session, 30 * 60); // Reset TTL
    }
  }

  /**
   * Revoke all sessions for user
   */
  async revokeAllSessions(
    userId: string,
    tenantId: string
  ): Promise<void> {
    const sessions = await this.getUserSessions(userId, tenantId);
    
    for (const session of sessions) {
      await this.revokeDevice(userId, tenantId, session.deviceId);
    }
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<void> {
    // This would be implemented based on the specific store
    // For Redis, TTL handles this automatically
  }
}