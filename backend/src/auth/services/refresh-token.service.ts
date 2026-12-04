import { randomBytes, createHash, randomUUIDv7 } from 'crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma.service';
import { ConfigService } from '@nestjs/config';
import { getPositiveIntegerConfig } from '../../common/config/get-positive-int-config';

const INVALID_TOKEN_MESSAGE = 'Refresh token invalide';

@Injectable()
export class RefreshTokenService {
  private readonly jwtRefreshTtl: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.jwtRefreshTtl = getPositiveIntegerConfig(
      config,
      'JWT_REFRESH_TTL_SECONDS',
    );
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private generateToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private async createToken(
    client: Prisma.TransactionClient,
    userId: string,
    familyId: string,
  ): Promise<string> {
    const rawToken = this.generateToken();

    await client.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + this.jwtRefreshTtl * 1000),
      },
    });
    return rawToken;
  }

  createSession(userId: string): Promise<string> {
    return this.createToken(this.prisma, userId, randomUUIDv7());
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeFamilyByToken(rawToken: string): Promise<void> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hashToken(rawToken) },
    });
    if (stored) {
      await this.revokeFamily(stored.familyId);
    }
  }

  async rotate(
    rawToken: string,
  ): Promise<{ userId: string; refreshToken: string }> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hashToken(rawToken) },
    });
    if (!stored) {
      throw new UnauthorizedException(INVALID_TOKEN_MESSAGE);
    }

    if (stored.usedAt !== null || stored.revokedAt !== null) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException(INVALID_TOKEN_MESSAGE);
    }

    if (stored.expiresAt <= new Date()) {
      throw new UnauthorizedException(INVALID_TOKEN_MESSAGE);
    }

    const refreshToken = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.refreshToken.updateMany({
        where: { id: stored.id, usedAt: null, revokedAt: null },
        data: { usedAt: new Date() },
      });
      if (count !== 1) {
        return null;
      }
      return this.createToken(tx, stored.userId, stored.familyId);
    });

    if (refreshToken === null) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException(INVALID_TOKEN_MESSAGE);
    }

    return { userId: stored.userId, refreshToken };
  }
}
