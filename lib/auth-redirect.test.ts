import { describe, it, expect } from 'vitest';
import { sanitizeRedirectPath } from '@/lib/auth-redirect';

describe('lib/auth-redirect', () => {
  it('allows safe relative paths', () => {
    expect(sanitizeRedirectPath('/dashboard')).toBe('/dashboard');
    expect(sanitizeRedirectPath('/dashboard/campaigns/123?tab=leads')).toBe('/dashboard/campaigns/123?tab=leads');
  });

  it('blocks open redirects (protocol-relative, absolute URLs, backslashes)', () => {
    expect(sanitizeRedirectPath('//evil.com')).toBe('/dashboard');
    expect(sanitizeRedirectPath('https://evil.com/phish')).toBe('/dashboard');
    expect(sanitizeRedirectPath('http://evil.com')).toBe('/dashboard');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/dashboard');
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/dashboard');
    expect(sanitizeRedirectPath(null)).toBe('/dashboard');
    expect(sanitizeRedirectPath('')).toBe('/dashboard');
  });
});
