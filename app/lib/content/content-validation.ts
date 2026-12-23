import { z } from "zod";
import {
  CONTENT_STATUSES,
  CONTENT_TYPES,
  type ContentStatus,
  type ContentWriteInput,
} from "~/lib/content/content-types";
import {
  MAX_TAGS_PER_ITEM,
  parseContentTags,
} from "~/lib/content/content-tags";
import type { ContentTag } from "~/lib/content/content-types";

const slugPattern = /^[\p{Letter}\p{Number}]+(?:-[\p{Letter}\p{Number}]+)*$/u;

const contentWriteSchema = z.object({
  type: z.enum(CONTENT_TYPES),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required.")
    .max(200, "Slug must be 200 characters or fewer.")
    .regex(slugPattern, "Slug may only contain letters, numbers, and hyphens."),
  title: z
    .string()
    .trim()
    .max(200, "Title must be 200 characters or fewer."),
  summary: z
    .string()
    .trim()
    .max(500, "Summary must be 500 characters or fewer."),
  bodyMarkdown: z
    .string()
    .max(250_000, "Content must be 250,000 characters or fewer."),
  status: z.enum(CONTENT_STATUSES),
});

export type ContentFieldErrors = Partial<
  Record<keyof ContentWriteInput | "form", string>
>;

export function normalizeSlug(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export function createInspirationSlug(
  now = new Date(),
  suffix = crypto.randomUUID().slice(0, 6),
) {
  const timestamp = now.toISOString().slice(0, 19).replace(/\D/g, "");
  return `inspiration-${timestamp}-${normalizeSlug(suffix) || "note"}`;
}

export function parseContentWrite(
  values: Record<
    string,
    ContentTag[] | FormDataEntryValue | string | null | undefined
  >,
  status: ContentStatus,
) {
  const type = String(values.type ?? "");
  const bodyMarkdown = String(values.bodyMarkdown ?? "");
  const tags = Array.isArray(values.tags)
    ? parseContentTags(values.tags.map((tag) => tag.label))
    : [];
  const result = contentWriteSchema.safeParse({
    type,
    slug: normalizeSlug(String(values.slug ?? "")),
    title: type === "inspiration" ? "" : String(values.title ?? ""),
    summary: type === "inspiration" ? "" : String(values.summary ?? ""),
    bodyMarkdown,
    status,
  });

  if (!result.success) {
    const errors: ContentFieldErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !errors[field as keyof ContentFieldErrors]) {
        errors[field as keyof ContentFieldErrors] = issue.message;
      }
    }
    return { errors, value: null } as const;
  }

  const errors: ContentFieldErrors = {};
  if (result.data.type === "blog" && !result.data.title) {
    errors.title = "Title is required.";
  }
  if (status === "published") {
    if (!result.data.bodyMarkdown.trim()) {
      errors.bodyMarkdown = "Published content cannot be empty.";
    }
    if (result.data.type === "blog" && !result.data.summary) {
      errors.summary = "A Blog summary is required before publishing.";
    }
  }

  if (tags.length > MAX_TAGS_PER_ITEM) {
    errors.tags = `Use no more than ${MAX_TAGS_PER_ITEM} tags.`;
  }

  if (Object.keys(errors).length > 0) {
    return { errors, value: null } as const;
  }

  return { errors: null, value: { ...result.data, tags } } as const;
}
