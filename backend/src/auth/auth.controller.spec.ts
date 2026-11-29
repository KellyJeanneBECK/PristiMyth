import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './services/auth.service';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedRequest } from './types/authenticated-request.type';
import type { PublicUser } from './types/public-user.type';
import type { AuthTokens } from './types/auth-token.type';
import { LocalAuthGuard } from './guards/local-auth.guard';

describe('AuthController', () => {
  let controller: AuthController;

  const authService = {
    register: jest.fn(),
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
  };

  const registerDto: RegisterDto = {
    pseudo: 'pseudoriginal',
    password: 'password1234',
  };

  const refreshTokenDto: RefreshTokenDto = {
    refreshToken: 'raw-refresh-token',
  };

  const publicUser: PublicUser = {
    id: 'uuid',
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    role: 'USER',
    createdAt: new Date(),
  };

  const tokens: AuthTokens = {
    accessToken: 'signed-access-token',
    refreshToken: 'new-refresh-token',
  };

  const request = { user: publicUser } as AuthenticatedRequest;

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    })
      .overrideGuard(LocalAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('should pass the DTO to AuthService.register and return nothing', async () => {
      authService.register.mockResolvedValue(registerDto);
      const result = await controller.register(registerDto);

      expect(authService.register).toHaveBeenCalledWith(registerDto);
      expect(result).toBeUndefined();
    });

    it('should propagate the error thrown by AuthService.register', async () => {
      authService.register.mockRejectedValue(new ConflictException('refused'));
      await expect(controller.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('login', () => {
    it('should pass the authenticated user to AuthService.login', async () => {
      authService.login.mockResolvedValue(tokens);

      await controller.login(request);

      expect(authService.login).toHaveBeenCalledWith(publicUser);
    });

    it('should return the token given by AuthService.login', async () => {
      authService.login.mockResolvedValue(tokens);

      const result = await controller.login(request);

      expect(result).toBe(tokens);
    });
  });

  describe('refresh', () => {
    it('should pass the refresh token to AuthService.refresh', async () => {
      authService.refresh.mockResolvedValue(tokens);

      await controller.refresh(refreshTokenDto);

      expect(authService.refresh).toHaveBeenCalledWith('raw-refresh-token');
    });

    it('should return the tokens given by AuthService.refresh', async () => {
      authService.refresh.mockResolvedValue(tokens);

      const result = await controller.refresh(refreshTokenDto);

      expect(result).toBe(tokens);
    });

    it('should propagate the error thrown by AuthService.refresh', async () => {
      authService.refresh.mockRejectedValue(
        new UnauthorizedException('refused'),
      );

      await expect(controller.refresh(refreshTokenDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should pass the refresh token to AuthService.logout', async () => {
      authService.logout.mockResolvedValue(undefined);

      await controller.logout(refreshTokenDto);

      expect(authService.logout).toHaveBeenCalledWith('raw-refresh-token');
    });

    it('should return nothing', async () => {
      authService.logout.mockResolvedValue(undefined);

      await expect(controller.logout(refreshTokenDto)).resolves.toBeUndefined();
    });
  });

  describe('me', () => {
    it('should return the authenticated user', () => {
      const result = controller.me(request);
      expect(result).toBe(publicUser);
    });
  });
});
