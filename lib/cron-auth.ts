import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Validates the CRON_SECRET from the Authorization header using constant-time comparison.
 * Fails closed in production if CRON_SECRET is not configured.
 */
export function isValidCronRequest(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return process.env.NODE_ENV !== 'production';
  }

  const auth = request.headers.get('authorization');
  if (!auth) return false;

  const expected = `Bearer ${secret}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

/** Returns a standardized 401 response for unauthorized cron calls */
export function cronUnauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
