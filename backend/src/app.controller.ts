import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/decorator/public.decorator';
import { SkipThrottle } from '@nestjs/throttler';

@Controller()
export class AppController {
  // HealthCheck Render
  @SkipThrottle()
  @Public()
  @Get('healthz')
  healthCheck() {
    return { status: 'ok' };
  }
}
