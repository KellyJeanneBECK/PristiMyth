import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RefreshTokenDto } from './refresh-token.dto';

async function refreshTokenErrors(refreshToken: unknown) {
  const errors = await validate(
    plainToInstance(RefreshTokenDto, { refreshToken }),
  );
  return errors.filter((error) => error.property === 'refreshToken');
}

describe('RefreshTokenDto', () => {
  it.each([
    { label: 'a 43-character token', value: 'a'.repeat(43) },
    { label: 'a 128-character token', value: 'a'.repeat(128) },
  ])('should accept $label', async ({ value }) => {
    expect(await refreshTokenErrors(value)).toHaveLength(0);
  });

  it.each([
    { label: 'empty', value: '' },
    { label: 'missing', value: undefined },
    { label: 'a number', value: 123 },
    { label: '129 characters long', value: 'a'.repeat(129) },
  ])('should refuse a refresh token that is $label', async ({ value }) => {
    expect(await refreshTokenErrors(value)).toHaveLength(1);
  });
});
