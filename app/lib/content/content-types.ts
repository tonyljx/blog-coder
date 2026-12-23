export const CONTENT_TYPES = ["blog", "inspiration"] as const;
export const CONTENT_STATUSES = ["draft", "published", "archived"] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type ContentTag = {
  key: string;
  label: string;
};

export type ContentTagSummary = ContentTag & {
  count: number;
};

export type ContentItem = {
  id: string;
  type: ContentType;
  slug: string;
  status: ContentStatus;
  title: string;
  summary: string;
  bodyMarkdown: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  tags: ContentTag[];
};

export type ContentRevision = {
  id: number;
  contentId: string;
  version: number;
  type: ContentType;
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  status: ContentStatus;
  publishedAt: string | null;
  editorEmail: string;
  createdAt: string;
  tags: ContentTag[];
};

export type ContentWriteInput = {
  type: ContentType;
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  status: ContentStatus;
  tags: ContentTag[];
};

export type ContentUpdateInput = ContentWriteInput & {
  id: string;
  expectedVersion: number;
};

export type AdminContentFilters = {
  query?: string;
  status?: ContentStatus;
  tag?: string;
  type?: ContentType;
};

export type PublishedContentFilters = {
  limit?: number;
  query?: string;
  tag?: string;
};
