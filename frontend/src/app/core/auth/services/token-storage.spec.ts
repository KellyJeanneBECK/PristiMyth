import { TokenStorage } from './token-storage';
import type { AuthTokens } from '../models/auth-tokens';
import { createFakeStorage } from '../testing/fake-storage';

describe('TokenStorage', () => {
  let service: TokenStorage;
  let storage: ReturnType<typeof createFakeStorage>;

  const tokens: AuthTokens = {
    accessToken: 'access-123',
    refreshToken: 'refresh-456',
  };

  beforeEach(() => {
    storage = createFakeStorage();
    vi.stubGlobal('localStorage', storage);
    service = new TokenStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('saveToken and getters', () => {
    it('should return the saved tokens', () => {
      service.saveTokens(tokens);

      expect(service.getAccessToken()).toBe('access-123');
      expect(service.getRefreshToken()).toBe('refresh-456');
    });

    it('should return null when nothing is stored', () => {
      expect(service.getAccessToken()).toBeNull();
      expect(service.getRefreshToken()).toBeNull();
    });

    it('should write the refresh token before the access token', () => {
      const setItemSpy = vi.spyOn(storage, 'setItem');

      service.saveTokens(tokens);

      expect(setItemSpy).toHaveBeenNthCalledWith(1, 'pristimyth.refreshToken', 'refresh-456');
      expect(setItemSpy).toHaveBeenNthCalledWith(2, 'pristimyth.accessToken', 'access-123');
    });

    it('should overwrite previously saved tokens', () => {
      service.saveTokens(tokens);
      service.saveTokens({
        accessToken: 'access-789',
        refreshToken: 'refresh-012',
      });

      expect(service.getAccessToken()).toBe('access-789');
      expect(service.getRefreshToken()).toBe('refresh-012');
    });
  });

  describe('clearTokens', () => {
    it('should remove both tokens', () => {
      service.saveTokens(tokens);

      service.clearTokens();

      expect(service.getAccessToken()).toBeNull();
      expect(service.getRefreshToken()).toBeNull();
    });
  });

  describe('when localStorage throws', () => {
    it('should return null from the getters when reading fails', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('storage unavailable');
      });

      expect(service.getAccessToken()).toBeNull();
      expect(service.getRefreshToken()).toBeNull();
    });

    it('should not throw from saveTokens when writing fails', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota exceeded');
      });

      expect(() => service.saveTokens(tokens)).not.toThrow();
    });

    it('should not throw from clear when removing fails', () => {
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error('storage unavailable');
      });

      expect(() => service.clearTokens()).not.toThrow();
    });
  });
});
