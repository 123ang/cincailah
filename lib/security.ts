import crypto from 'crypto';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return replacements[character];
  });
}

export function timingSafeSecretEqual(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  if (!provided || !expected) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

/**
 * Where to go after logging in. Only paths on this site count: anything that would
 * lead elsewhere (`//evil.com`, `/\evil.com`, a tab hidden in between) gives ''.
 */
export function sameSitePath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return '';
  try {
    const here = 'http://this.site';
    const url = new URL(value, here);
    return url.origin === here ? url.pathname + url.search + url.hash : '';
  } catch {
    return '';
  }
}
