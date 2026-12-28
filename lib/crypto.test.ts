import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { encryptSecret, decryptSecret } from '@/lib/crypto';

describe('lib/crypto (LinkedIn cookie encryption)', () => {
  const originalKey = process.env.ENCRYPTION_KEY;
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env.ENCRYPTION_KEY = originalKey;
    (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
  });

  it('encrypts a secret with enc:v1 prefix and decrypts back to original', () => {
    const cookie = 'AQEDAUSxiWACcNc8-example-li-at-token';
    const encrypted = encryptSecret(cookie);

    expect(encrypted).not.toBe(cookie);
    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(decryptSecret(encrypted)).toBe(cookie);
  });

  it('uses a unique random IV for each encryption call', () => {
    const a = encryptSecret('same-secret');
    const b = encryptSecret('same-secret');
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe('same-secret');
    expect(decryptSecret(b)).toBe('same-secret');
  });

  it('passes through legacy plaintext values unchanged on decrypt', () => {
    const legacy = 'AQEDAUSxiWACcNc8-unencrypted-legacy';
    expect(decryptSecret(legacy)).toBe(legacy);
  });

  it('throws on tampered ciphertext or auth tag', () => {
    const encrypted = encryptSecret('sensitive-cookie');
    const parts = encrypted.split(':');
    parts[4] = '00'.repeat(parts[4].length / 2);
    expect(() => decryptSecret(parts.join(':'))).toThrow();
  });

  it('throws in production when ENCRYPTION_KEY is missing', () => {
    delete process.env.ENCRYPTION_KEY;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(() => encryptSecret('cookie')).toThrow(/ENCRYPTION_KEY/);
  });
});
