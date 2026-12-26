import { z } from 'zod'

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

/**
 * Returns a safe, absolute URL string for a user-provided link, or null when the
 * value is not a valid http(s) / mailto URL. Use for anchor hrefs so that
 * javascript: and data: URLs never become clickable.
 */
export function safeUrl(value: string | undefined | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) return null
    return url.toString()
  } catch {
    return null
  }
}

/**
 * Normalizes a user-typed link into an absolute http(s) URL string.
 * Adds https:// to bare domains. Returns undefined for empty or invalid input.
 */
export function normalizeHttpUrl(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return undefined
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    if (!url.hostname || !url.hostname.includes('.')) return undefined
    return url.toString()
  } catch {
    return undefined
  }
}

/** Optional form field: empty text is allowed, otherwise it must be a valid http(s) link. */
export const httpUrlField = z
  .string()
  .trim()
  .max(500, 'Link is too long.')
  .refine((value) => value === '' || normalizeHttpUrl(value) !== undefined, {
    message: 'Enter a valid link, for example https://example.com.',
  })
