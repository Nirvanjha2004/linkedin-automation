/**
 * Validates a post-auth redirect path to prevent open-redirect vulnerabilities.
 * Only relative paths starting with a single '/' (and no backslashes) are allowed.
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined, fallback = '/dashboard'): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}
