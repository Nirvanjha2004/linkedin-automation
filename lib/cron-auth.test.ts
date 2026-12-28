import { describe, it, expect, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { isValidCronRequest } from '@/lib/cron-auth';

function makeReq(authHeader?: string) {
  const headers = new Headers();
  if (authHeader) headers.set('authorization', authHeader);
  return new NextRequest('http://localhost:3000/api/worker', { headers });
}

describe('lib/cron-auth', () => {
  const originalSecret = process.env.CRON_SECRET;
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
    (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
  });

  it('accepts a matching Bearer token', () => {
    process.env.CRON_SECRET = 'super-secret-cron-key';
    expect(isValidCronRequest(makeReq('Bearer super-secret-cron-key'))).toBe(true);
  });

  it('rejects missing or mismatched Authorization header when CRON_SECRET is set', () => {
    process.env.CRON_SECRET = 'super-secret-cron-key';
    expect(isValidCronRequest(makeReq())).toBe(false);
    expect(isValidCronRequest(makeReq('Bearer wrong-key'))).toBe(false);
    expect(isValidCronRequest(makeReq('Basic super-secret-cron-key'))).toBe(false);
  });

  it('fails closed in production when CRON_SECRET is unset', () => {
    delete process.env.CRON_SECRET;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(isValidCronRequest(makeReq())).toBe(false);
  });

  it('allows requests in development when CRON_SECRET is unset', () => {
    delete process.env.CRON_SECRET;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
    expect(isValidCronRequest(makeReq())).toBe(true);
  });
});
