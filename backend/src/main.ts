import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);

  const trustProxyHops = Number(
    configService.get<string>('TRUST_PROXY_HOPS') ?? '0',
  );
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
  }

  app.enableShutdownHooks();
  app.useSecurityHeaders();
  app.setGlobalPrefix('api', { exclude: ['healthz'] }); // healthz => HealthCheck Render
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableCors({
    origin: configService.getOrThrow<string>('FRONT_URL'),
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
  });
  app.enableCsrfProtection({
    trustedOrigins: [configService.getOrThrow<string>('FRONT_URL')],
  });
  app.set('trust proxy', trustProxyHops);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
