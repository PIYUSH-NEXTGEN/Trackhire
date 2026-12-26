/** Helpers to turn browser storage failures into clear messages. */

export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const candidate = error as { name?: string; message?: string; inner?: { name?: string } }
  const name = candidate.name ?? candidate.inner?.name
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return true
  return typeof candidate.message === 'string' && /quota/i.test(candidate.message)
}

/**
 * Returns a quota message when the error means browser storage is full;
 * otherwise returns the provided fallback message.
 */
export function storageErrorMessage(error: unknown, fallback: string): string {
  if (isQuotaExceededError(error)) {
    return 'Browser storage is full, so nothing was changed. Free some site storage or keep a copy of your data, then try again.'
  }
  return fallback
}
