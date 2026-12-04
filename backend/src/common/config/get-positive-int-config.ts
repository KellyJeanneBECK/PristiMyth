import type { ConfigService } from '@nestjs/config';

export function getPositiveIntegerConfig(
  configService: ConfigService,
  key: string,
): number {
  const value = Number(configService.getOrThrow<string>(key));
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${key} must be a positive integer`);
  }
  return value;
}
