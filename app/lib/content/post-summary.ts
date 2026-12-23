import type { ContentItem, ContentTag } from "./content-types";

/** What a list needs to show a post, without sending its whole body along. */
export type PostSummary = {
  publishedAt: string;
  slug: string;
  summary: string;
  tags: ContentTag[];
  title: string;
};

export function summarizePost(post: ContentItem): PostSummary {
  return {
    publishedAt: post.publishedAt ?? post.updatedAt,
    slug: post.slug,
    summary: post.summary,
    tags: post.tags,
    title: post.title,
  };
}
