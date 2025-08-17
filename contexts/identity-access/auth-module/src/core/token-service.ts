import jwt from 'jsonwebtoken';
import { ulid } from 'ulid';
import crypto from 'crypto';
import { Token, TokenPayload, User } from '../types.js';

export class TokenService {
  private readonly jwtSecret: string;
  private readonly jwtRefreshSecret: string;
  private readonly accessTokenTTL = 15 * 60; // 15 minutes
  private readonly refreshTokenTTL = 7 * 24 * 60 * 60; // 7 days

  constructor() {
    // In production, these would come from secure key management
    this.jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
    this.jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || crypto.randomBytes(32).toString('hex');
  }

  async generateTokens(user: User, deviceId?: string): Promise<Token> {
    const jti = ulid();
    
    const payload: TokenPayload = {
      sub: user.userId,
      tenant: user.tenantId,
      roles: user.roles,
      permissions: user.permissions,
      device: deviceId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + this.accessTokenTTL,
      jti
    };

    const accessToken = jwt.sign(payload, this.jwtSecret, {
      algorithm: 'HS256'
    });

    const refreshPayload = {
      sub: user.userId,
      tenant: user.tenantId,
      device: deviceId,
      jti: ulid(),
      type: 'refresh'
    };

    const refreshToken = jwt.sign(refreshPayload, this.jwtRefreshSecret, {
      algorithm: 'HS256',
      expiresIn: this.refreshTokenTTL
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessTokenTTL,
      tokenType: 'Bearer'
    };
  }

  async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      const payload = jwt.verify(token, this.jwtSecret) as TokenPayload;
      return payload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Token expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid token');
      }
      throw error;
    }
  }

  async verifyRefreshToken(token: string): Promise<any> {
    try {
      const payload = jwt.verify(token, this.jwtRefreshSecret);
      return payload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Refresh token expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid refresh token');
      }
      throw error;
    }
  }

  async refreshAccessToken(refreshToken: string, user: User): Promise<Token> {
    const refreshPayload = await this.verifyRefreshToken(refreshToken);
    
    if (refreshPayload.sub !== user.userId || refreshPayload.tenant !== user.tenantId) {
      throw new Error('Token mismatch');
    }

    return this.generateTokens(user, refreshPayload.device);
  }

  extractTokenFromHeader(authHeader?: string): string | null {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  generateIdempotencyKey(): string {
    return ulid();
  }

  generateSessionId(): string {
    return `sess_${ulid()}`;
  }
}