import { createHash } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenService } from './refresh-token.service';
import { PrismaService } from '../../prisma.service';
import type { RefreshToken } from '../../generated/prisma/client';

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;
  const createMock = jest.fn();
  const findUniqueMock = jest.fn();
  const updateManyMock = jest.fn();

  const ttlSeconds = 604800;

  const rawToken = 'abc';
  const rawTokenHash =
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const sha256Pattern = /^[0-9a-f]{64}$/;
  const base64UrlTokenPattern = /^[A-Za-z0-9_-]{43}$/;

  function buildRefreshToken(
    overrides: Partial<RefreshToken> = {},
  ): RefreshToken {
    return {
      id: 'token-id',
      userId: 'user-id',
      familyId: 'family-1',
      tokenHash: rawTokenHash,
      expiresAt: new Date(Date.now() + 60000),
      usedAt: null,
      revokedAt: null,
      createdAt: new Date(),
      ...overrides,
    };
  }

  const refreshTokenDelegate = {
    create: createMock,
    findUnique: findUniqueMock,
    updateMany: updateManyMock,
  };
  const prismaMock = {
    refreshToken: refreshTokenDelegate,
    $transaction: (callback: (tx: unknown) => unknown) =>
      callback({ refreshToken: refreshTokenDelegate }),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshTokenService,
        { provide: PrismaService, useValue: prismaMock },
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => String(ttlSeconds) },
        },
      ],
    }).compile();

    service = module.get<RefreshTokenService>(RefreshTokenService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createSession', () => {
    it('should create the token for the user in a new family', async () => {
      createMock.mockResolvedValue(buildRefreshToken());

      await service.createSession('user-id');

      expect(createMock).toHaveBeenCalledWith({
        data: {
          userId: 'user-id',
          familyId: expect.stringMatching(uuidPattern),
          tokenHash: expect.stringMatching(sha256Pattern),
          expiresAt: expect.any(Date),
        },
      });
    });

    it('should store the hash of the returned token, never the token itself', async () => {
      createMock.mockResolvedValue(buildRefreshToken());

      const result = await service.createSession('user-id');

      const [firstCall] = createMock.mock.calls as [
        [{ data: { tokenHash: string } }],
      ];
      const storedHash = firstCall[0].data.tokenHash;
      expect(storedHash).toBe(
        createHash('sha256').update(result).digest('hex'),
      );
      expect(storedHash).not.toBe(result);
    });

    it('should return a 43-character base64url token', async () => {
      createMock.mockResolvedValue(buildRefreshToken());

      const result = await service.createSession('user-id');

      expect(result).toMatch(base64UrlTokenPattern);
    });

    it('should set the expiry date from the configured duration', async () => {
      createMock.mockResolvedValue(buildRefreshToken());

      const before = Date.now();
      await service.createSession('user-id');
      const after = Date.now();

      const [firstCall] = createMock.mock.calls as [
        [{ data: { expiresAt: Date } }],
      ];
      const expiresAt = firstCall[0].data.expiresAt.getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before + ttlSeconds * 1000);
      expect(expiresAt).toBeLessThanOrEqual(after + ttlSeconds * 1000);
    });
  });

  describe('revokeFamilyByToken', () => {
    it('should revoke the family of a known token', async () => {
      findUniqueMock.mockResolvedValue(buildRefreshToken());
      updateManyMock.mockResolvedValue({ count: 2 });

      await service.revokeFamilyByToken(rawToken);

      expect(findUniqueMock).toHaveBeenCalledWith({
        where: { tokenHash: rawTokenHash },
      });
      expect(updateManyMock).toHaveBeenCalledWith({
        where: { familyId: 'family-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('should do nothing and not fail for an unknown token', async () => {
      findUniqueMock.mockResolvedValue(null);

      await expect(
        service.revokeFamilyByToken('unknown'),
      ).resolves.toBeUndefined();
      expect(updateManyMock).not.toHaveBeenCalled();
    });
  });

  describe('rotate', () => {
    it('should look the token up by its hash', async () => {
      findUniqueMock.mockResolvedValue(null);

      await expect(service.rotate(rawToken)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(findUniqueMock).toHaveBeenCalledWith({
        where: { tokenHash: rawTokenHash },
      });
    });

    it('should refuse an unknown token', async () => {
      findUniqueMock.mockResolvedValue(null);

      await expect(service.rotate(rawToken)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(updateManyMock).not.toHaveBeenCalled();
    });

    it.each([
      { label: 'already used', overrides: { usedAt: new Date() } },
      { label: 'revoked', overrides: { revokedAt: new Date() } },
    ])(
      'should refuse and revoke the whole family when the token is $label',
      async ({ overrides }) => {
        findUniqueMock.mockResolvedValue(buildRefreshToken(overrides));
        updateManyMock.mockResolvedValue({ count: 2 });

        await expect(service.rotate(rawToken)).rejects.toThrow(
          UnauthorizedException,
        );

        expect(updateManyMock).toHaveBeenCalledWith({
          where: { familyId: 'family-1', revokedAt: null },
          data: { revokedAt: expect.any(Date) },
        });
        expect(createMock).not.toHaveBeenCalled();
      },
    );

    it('should refuse an expired token without creating a new one', async () => {
      findUniqueMock.mockResolvedValue(
        buildRefreshToken({ expiresAt: new Date(Date.now() - 1000) }),
      );

      await expect(service.rotate(rawToken)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(updateManyMock).not.toHaveBeenCalled();
      expect(createMock).not.toHaveBeenCalled();
    });

    describe('with a valid token', () => {
      beforeEach(() => {
        findUniqueMock.mockResolvedValue(buildRefreshToken());
        updateManyMock.mockResolvedValue({ count: 1 });
        createMock.mockResolvedValue(buildRefreshToken());
      });

      it('should mark the token as used only if nobody else did', async () => {
        await service.rotate(rawToken);

        expect(updateManyMock).toHaveBeenCalledWith({
          where: { id: 'token-id', usedAt: null, revokedAt: null },
          data: { usedAt: expect.any(Date) },
        });
      });

      it('should create the new token in the same family', async () => {
        await service.rotate(rawToken);

        expect(createMock).toHaveBeenCalledWith({
          data: {
            userId: 'user-id',
            familyId: 'family-1',
            tokenHash: expect.stringMatching(sha256Pattern),
            expiresAt: expect.any(Date),
          },
        });
      });

      it('should return the user id and a new raw token', async () => {
        const result = await service.rotate(rawToken);

        expect(result.userId).toBe('user-id');
        expect(result.refreshToken).toMatch(base64UrlTokenPattern);
        expect(result.refreshToken).not.toBe(rawToken);
      });
    });

    it('should refuse and revoke the family when another request used the token first', async () => {
      findUniqueMock.mockResolvedValue(buildRefreshToken());
      updateManyMock
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 3 });

      await expect(service.rotate(rawToken)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(createMock).not.toHaveBeenCalled();
      expect(updateManyMock).toHaveBeenLastCalledWith({
        where: { familyId: 'family-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
