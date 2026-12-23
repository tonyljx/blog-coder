const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

/**
 * YYYY-MM-DD in China. Fixed to one offset so the server (UTC) and the reader's
 * browser always render the same day.
 */
export function formatPostDate(value: string) {
  return new Date(Date.parse(value) + SHANGHAI_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}
