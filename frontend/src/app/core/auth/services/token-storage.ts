import { Service } from '@angular/core';
import type { AuthTokens } from '../models/auth-tokens';

const ACCESS_TOKEN_KEY = 'pristimyth.accessToken';
const REFRESH_TOKEN_KEY = 'pristimyth.refreshToken';

@Service()
export class TokenStorage {
  getAccessToken(): string | null {
    return this.read(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return this.read(REFRESH_TOKEN_KEY);
  }

  saveTokens(token: AuthTokens): void {
    this.write(REFRESH_TOKEN_KEY, token.refreshToken);
    this.write(ACCESS_TOKEN_KEY, token.accessToken);
  }

  clearTokens(): void {
    this.remove(ACCESS_TOKEN_KEY);
    this.remove(REFRESH_TOKEN_KEY);
  }

  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore when localStorage is inaccessible
    }
  }

  private remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore when localStorage is inaccessible
    }
  }
}
