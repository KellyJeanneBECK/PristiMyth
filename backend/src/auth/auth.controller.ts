import {
  Controller,
  Body,
  Post,
  Get,
  HttpCode,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Throttle, minutes } from '@nestjs/throttler';
import { Public } from './decorator/public.decorator';
import { AuthService } from './services/auth.service';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import type { AuthenticatedRequest } from './types/authenticated-request.type';
import type { PublicUser } from './types/public-user.type';
import type { AuthTokens } from './types/auth-token.type';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 5, ttl: minutes(60) } })
  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto): Promise<void> {
    await this.authService.register(dto);
  }

  @Throttle({ default: { limit: 10, ttl: minutes(15) } })
  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @HttpCode(200)
  login(@Req() req: AuthenticatedRequest): Promise<AuthTokens> {
    return this.authService.login(req.user);
  }

  @Throttle({ default: { limit: 30, ttl: minutes(15) } })
  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshTokenDto): Promise<AuthTokens> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Body() dto: RefreshTokenDto): Promise<void> {
    return this.authService.logout(dto.refreshToken);
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest): PublicUser {
    return req.user;
  }
}
