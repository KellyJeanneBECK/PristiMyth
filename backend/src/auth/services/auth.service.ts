import { Injectable } from '@nestjs/common';
import { PasswordHashService } from './password-hash.service';
import { RegisterDto } from '../dto/register.dto';
import { UsersService } from '../../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { RefreshTokenService } from './refresh-token.service';
import { type PublicUser } from '../types/public-user.type';
import { type AuthTokens } from '../types/auth-token.type';
import { toPublicUser } from '../mappers/to-public-user';

@Injectable()
export class AuthService {
  constructor(
    private readonly passwordHashService: PasswordHashService,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly refreshTokenService: RefreshTokenService,
  ) {}

  async register(dto: RegisterDto) {
    const hashedPassword = await this.passwordHashService.hashPassword(
      dto.password,
    );
    const user = await this.usersService.createUser({
      pseudo: dto.pseudo,
      email: dto.email,
      passwordHash: hashedPassword,
    });

    return user;
  }

  async login(user: PublicUser): Promise<AuthTokens> {
    return {
      accessToken: this.signAccessToken(user.id),
      refreshToken: await this.refreshTokenService.createSession(user.id),
    };
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokens> {
    const { userId, refreshToken } =
      await this.refreshTokenService.rotate(rawRefreshToken);

    return {
      accessToken: this.signAccessToken(userId),
      refreshToken,
    };
  }

  async logout(rawRefreshToken: string): Promise<void> {
    await this.refreshTokenService.revokeFamilyByToken(rawRefreshToken);
  }

  async validateUser(
    identifier: string,
    password: string,
  ): Promise<PublicUser | null> {
    const user = await this.usersService.findByIdentifierForLogin(identifier);
    if (!user) {
      return null;
    }

    const verifiedPassword = await this.passwordHashService.verifyPassword(
      user.passwordHash,
      password,
    );
    if (!verifiedPassword) {
      return null;
    }

    return toPublicUser(user);
  }

  private signAccessToken(userId: string): string {
    return this.jwtService.sign({ sub: userId });
  }
}
