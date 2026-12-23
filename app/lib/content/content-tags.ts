import type { ContentTag } from "~/lib/content/content-types";

export const MAX_TAGS_PER_ITEM = 20;
export const MAX_TAG_LENGTH = 32;

export function normalizeTagKey(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/^#+/, "")
    .replace(/[^\p{Letter}\p{Number}_-]+/gu, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .toLocaleLowerCase("en-US");
}

export function parseContentTags(values: Iterable<string>): ContentTag[] {
  const tags = new Map<string, ContentTag>();

  for (const value of values) {
    const rawLabel = value
      .normalize("NFKC")
      .trim()
      .replace(/^#+/, "")
      .replace(/\s+/g, " ");
    const label = Array.from(rawLabel).slice(0, MAX_TAG_LENGTH).join("");
    const key = normalizeTagKey(label);
    if (key && !tags.has(key)) tags.set(key, { key, label });
  }

  return [...tags.values()];
}

export function tagFilterPath(
  basePath: string,
  { query, tag }: { query?: string; tag?: string },
) {
  const search = new URLSearchParams();
  if (tag) search.set("tag", tag);
  if (query) search.set("q", query);
  const suffix = search.toString();
  return suffix ? `${basePath}?${suffix}` : basePath;
}
