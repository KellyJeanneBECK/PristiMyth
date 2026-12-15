import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';
import { IS_PUBLIC_KEY } from '../decorator/public.decorator';
import type { PublicUser } from '../types/public-user.type';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  const reflector = {
    getAllAndOverride: jest.fn(),
  };

  const handler = () => undefined;
  class TestController {}
  const context = {
    getHandler: () => handler,
    getClass: () => TestController,
  } as unknown as ExecutionContext;

  const user: PublicUser = {
    id: 'user-uuid',
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    role: 'USER',
    createdAt: new Date(),
  };

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new JwtAuthGuard(reflector as unknown as Reflector);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should read the @Public() metadata on the handler and the controller', () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    guard.handleRequest(null, false, undefined, context);

    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, [
      handler,
      TestController,
    ]);
  });

  describe.each([
    ['without @Public() metadata', undefined],
    ['with @Public() set to false', false],
  ])('on a protected route (%s)', (_case, isPublic) => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(isPublic);
    });

    it('should return the authenticated user', () => {
      expect(guard.handleRequest(null, user, undefined, context)).toBe(user);
    });

    it('should throw UnauthorizedException when there is no user', () => {
      expect(() =>
        guard.handleRequest(null, false, undefined, context),
      ).toThrow(UnauthorizedException);
    });

    it('should throw the authentication error when there is one', () => {
      const error = new UnauthorizedException('jwt expired');

      expect(() =>
        guard.handleRequest(error, false, undefined, context),
      ).toThrow(error);
    });

    it('should throw the authentication error even if a user is present', () => {
      const error = new Error('unexpected');

      expect(() =>
        guard.handleRequest(error, user, undefined, context),
      ).toThrow(error);
    });
  });

  describe('on a public route', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(true);
    });

    it('should return the authenticated user when the token is valid', () => {
      expect(guard.handleRequest(null, user, undefined, context)).toBe(user);
    });

    it('should let an anonymous visitor through without a user', () => {
      expect(
        guard.handleRequest(null, false, undefined, context),
      ).toBeUndefined();
    });

    it('should let the request through as anonymous when the token is invalid or expired', () => {
      const error = new UnauthorizedException('jwt expired');

      expect(
        guard.handleRequest(error, false, undefined, context),
      ).toBeUndefined();
    });
  });
});
