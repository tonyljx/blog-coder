/** Pictures are drawn on this grid, then exported at `NOTE_SCALE` (1080 × 1440). */
export const NOTE_WIDTH = 540;
export const NOTE_HEIGHT = 720;
export const NOTE_SCALE = 2;

export const NOTE_FONT_SIZES = { small: 18, medium: 21, large: 24 } as const;
export type NoteFontSize = keyof typeof NOTE_FONT_SIZES;

/** Most pictures Xiaohongshu takes in one post. */
export const XIAOHONGSHU_MAX_PICTURES = 18;

/** Chrome refuses to share more files than this at once. */
const SHARE_BATCH_SIZE = 10;

export function shareBatches<T>(items: T[]) {
  const batches: { first: number; items: T[] }[] = [];
  for (let start = 0; start < items.length; start += SHARE_BATCH_SIZE) {
    batches.push({
      first: start + 1,
      items: items.slice(start, start + SHARE_BATCH_SIZE),
    });
  }
  return batches;
}

/** Zero-padded so the pictures sort in reading order in any file picker. */
export function noteFileName(slug: string, index: number, total: number) {
  const digits = Math.max(2, String(total).length);
  return `${slug}-${String(index + 1).padStart(digits, "0")}.png`;
}
