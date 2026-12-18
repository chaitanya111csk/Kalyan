/**
 * Extracts a clean, human-readable error message from standard Errors
 * as well as JSON-wrapped FirestoreErrorInfo payloads.
 */
export function formatAppError(err: unknown, fallback = 'Operation failed'): string {
  if (!err) return fallback;
  const raw = err instanceof Error ? err.message : String(err);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed.error) {
      return parsed.error;
    }
  } catch {
    // non-JSON
  }
  return raw;
}
