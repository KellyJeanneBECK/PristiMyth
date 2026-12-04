import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128, {
    message: 'Le refresh token ne peut pas faire plus de 128 caractères',
  })
  refreshToken: string;
}
