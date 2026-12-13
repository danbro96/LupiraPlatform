import * as Sentry from '@sentry/react-native';
import * as Crypto from 'expo-crypto';

/** Pseudonymous Sentry identity: SHA-256 of the subject (sendDefaultPii is off). Null clears it. */
export async function setSentryUser(sub: string | null): Promise<void> {
  if (!sub) {
    Sentry.setUser(null);
    return;
  }
  try {
    Sentry.setUser({ id: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, sub) });
  } catch {
    // Leave it unset rather than risk sending the raw subject.
  }
}
