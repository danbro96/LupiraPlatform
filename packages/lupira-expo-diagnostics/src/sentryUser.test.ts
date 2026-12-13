import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Sentry from '@sentry/react-native';
import * as Crypto from 'expo-crypto';
import { setSentryUser } from './sentryUser.ts';

vi.mock('@sentry/react-native', () => ({ setUser: vi.fn() }));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(Sentry.setUser).mockClear();
  vi.mocked(Crypto.digestStringAsync).mockReset();
});

describe('setSentryUser', () => {
  it('sets the SHA-256 of the subject as the user id', async () => {
    vi.mocked(Crypto.digestStringAsync).mockResolvedValue('hashed');
    await setSentryUser('user@example.com');
    expect(Crypto.digestStringAsync).toHaveBeenCalledWith('SHA-256', 'user@example.com');
    expect(Sentry.setUser).toHaveBeenCalledWith({ id: 'hashed' });
  });

  it('clears the user for null', async () => {
    await setSentryUser(null);
    expect(Sentry.setUser).toHaveBeenCalledWith(null);
    expect(Crypto.digestStringAsync).not.toHaveBeenCalled();
  });

  it('leaves the user unset when hashing fails', async () => {
    vi.mocked(Crypto.digestStringAsync).mockRejectedValue(new Error('no crypto'));
    await setSentryUser('user@example.com');
    expect(Sentry.setUser).not.toHaveBeenCalled();
  });
});
