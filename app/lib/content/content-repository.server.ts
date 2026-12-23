import type {
  AdminContentFilters,
  ContentItem,
  ContentRevision,
  ContentStatus,
  ContentTag,
  ContentTagSummary,
  ContentType,
  ContentUpdateInput,
  ContentWriteInput,
  PublishedContentFilters,
} from "~/lib/content/content-types";

type ContentRow = {
  id: string;
  type: ContentType;
  slug: string;
  status: ContentStatus;
  title: string;
  summary: string;
  body_markdown: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
};

type RevisionRow = {
  id: number;
  content_id: string;
  version: number;
  type: ContentType;
  slug: string;
  title: string;
  summary: string;
  body_markdown: string;
  status: ContentStatus;
  published_at: string | null;
  editor_email: string;
  created_at: string;
  tags_json: string;
};

type ContentTagRow = {
  content_id: string;
  tag_key: string;
  label: string;
};

type ContentTagSummaryRow = {
  tag_key: string;
  label: string;
  content_count: number;
};

export class ContentConflictError extends Error {}
export class ContentNotFoundError extends Error {}

function mapContent(row: ContentRow): ContentItem {
  return {
    id: row.id,
    type: row.type,
    slug: row.slug,
    status: row.status,
    title: row.title,
    summary: row.summary,
    bodyMarkdown: row.body_markdown,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
    tags: [],
  };
}

function mapRevision(row: RevisionRow): ContentRevision {
  let tags: ContentTag[] = [];
  try {
    const parsed = JSON.parse(row.tags_json) as ContentTag[];
    if (Array.isArray(parsed)) tags = parsed;
  } catch {
    tags = [];
  }

  return {
    id: row.id,
    contentId: row.content_id,
    version: row.version,
    type: row.type,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    bodyMarkdown: row.body_markdown,
    status: row.status,
    publishedAt: row.published_at,
    editorEmail: row.editor_email,
    createdAt: row.created_at,
    tags,
  };
}

function publishedAtForStatus(
  status: ContentStatus,
  current: string | null,
  now: string,
) {
  if (status === "published") return current ?? now;
  return current;
}

export class D1ContentRepository {
  constructor(private readonly db: D1Database) {}

  private async hydrateTags(items: ContentItem[]) {
    if (!items.length) return items;

    const placeholders = items.map((_, index) => `?${index + 1}`).join(", ");
    const result = await this.db
      .prepare(
        `SELECT content_tags.content_id, tags.tag_key, tags.label
         FROM content_tags
         INNER JOIN tags ON tags.tag_key = content_tags.tag_key
         WHERE content_tags.content_id IN (${placeholders})
         ORDER BY content_tags.content_id, content_tags.position`,
      )
      .bind(...items.map((item) => item.id))
      .all<ContentTagRow>();

    const tagsByContent = new Map<string, ContentTag[]>();
    for (const row of result.results) {
      const tags = tagsByContent.get(row.content_id) ?? [];
      tags.push({ key: row.tag_key, label: row.label });
      tagsByContent.set(row.content_id, tags);
    }

    return items.map((item) => ({
      ...item,
      tags: tagsByContent.get(item.id) ?? [],
    }));
  }

  async listPublished(
    type: ContentType,
    filters: PublishedContentFilters = {},
  ): Promise<ContentItem[]> {
    const conditions = [
      "content_items.type = ?1",
      "content_items.status = 'published'",
      "content_items.published_at IS NOT NULL",
    ];
    const bindings: Array<number | string> = [type];

    if (filters.tag) {
      bindings.push(filters.tag);
      conditions.push(
        `EXISTS (
           SELECT 1 FROM content_tags
           WHERE content_tags.content_id = content_items.id
             AND content_tags.tag_key = ?${bindings.length}
         )`,
      );
    }
    if (filters.query?.trim()) {
      const query = `%${filters.query.trim().replace(/^#/, "")}%`;
      bindings.push(query, query, query);
      const start = bindings.length - 2;
      conditions.push(
        `(content_items.title LIKE ?${start}
          OR content_items.summary LIKE ?${start + 1}
          OR content_items.body_markdown LIKE ?${start + 2}
          OR EXISTS (
            SELECT 1 FROM content_tags
            INNER JOIN tags ON tags.tag_key = content_tags.tag_key
            WHERE content_tags.content_id = content_items.id
              AND (tags.tag_key LIKE ?${start} OR tags.label LIKE ?${start + 1})
          ))`,
      );
    }

    bindings.push(filters.limit ?? 100);
    const result = await this.db
      .prepare(
        `SELECT content_items.* FROM content_items
         WHERE ${conditions.join(" AND ")}
         ORDER BY content_items.published_at DESC, content_items.created_at DESC
         LIMIT ?${bindings.length}`,
      )
      .bind(...bindings)
      .all<ContentRow>();

    return this.hydrateTags(result.results.map(mapContent));
  }

  async getPublishedBySlug(type: ContentType, slug: string) {
    const row = await this.db
      .prepare(
        `SELECT * FROM content_items
         WHERE type = ?1 AND slug = ?2 AND status = 'published'
         LIMIT 1`,
      )
      .bind(type, slug)
      .first<ContentRow>();

    if (!row) return null;
    return (await this.hydrateTags([mapContent(row)]))[0] ?? null;
  }

  async listAdmin(filters: AdminContentFilters = {}) {
    const conditions: string[] = [];
    const bindings: string[] = [];

    if (filters.type) {
      bindings.push(filters.type);
      conditions.push(`content_items.type = ?${bindings.length}`);
    }
    if (filters.status) {
      bindings.push(filters.status);
      conditions.push(`content_items.status = ?${bindings.length}`);
    }
    if (filters.tag) {
      bindings.push(filters.tag);
      conditions.push(
        `EXISTS (
           SELECT 1 FROM content_tags
           WHERE content_tags.content_id = content_items.id
             AND content_tags.tag_key = ?${bindings.length}
         )`,
      );
    }
    if (filters.query?.trim()) {
      const query = `%${filters.query.trim()}%`;
      bindings.push(query, query, query);
      const start = bindings.length - 2;
      conditions.push(
        `(content_items.title LIKE ?${start}
          OR content_items.summary LIKE ?${start + 1}
          OR content_items.body_markdown LIKE ?${start + 2}
          OR EXISTS (
            SELECT 1 FROM content_tags
            INNER JOIN tags ON tags.tag_key = content_tags.tag_key
            WHERE content_tags.content_id = content_items.id
              AND (tags.tag_key LIKE ?${start} OR tags.label LIKE ?${start + 1})
          ))`,
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const statement = this.db.prepare(
      `SELECT content_items.* FROM content_items ${where}
       ORDER BY content_items.updated_at DESC, content_items.created_at DESC
       LIMIT 200`,
    );
    const result = await (bindings.length
      ? statement.bind(...bindings)
      : statement
    ).all<ContentRow>();

    return this.hydrateTags(result.results.map(mapContent));
  }

  async getAdminById(id: string) {
    const row = await this.db
      .prepare("SELECT * FROM content_items WHERE id = ?1 LIMIT 1")
      .bind(id)
      .first<ContentRow>();

    if (!row) return null;
    return (await this.hydrateTags([mapContent(row)]))[0] ?? null;
  }

  async listTags({
    publishedOnly = false,
    type,
  }: {
    publishedOnly?: boolean;
    type?: ContentType;
  } = {}): Promise<ContentTagSummary[]> {
    const conditions: string[] = [];
    const bindings: string[] = [];
    if (publishedOnly) conditions.push("content_items.status = 'published'");
    if (type) {
      bindings.push(type);
      conditions.push(`content_items.type = ?${bindings.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const statement = this.db.prepare(
      `SELECT tags.tag_key, tags.label, COUNT(*) AS content_count
       FROM tags
       INNER JOIN content_tags ON content_tags.tag_key = tags.tag_key
       INNER JOIN content_items ON content_items.id = content_tags.content_id
       ${where}
       GROUP BY tags.tag_key, tags.label
       ORDER BY content_count DESC, tags.label COLLATE NOCASE ASC`,
    );
    const result = await (bindings.length
      ? statement.bind(...bindings)
      : statement
    ).all<ContentTagSummaryRow>();

    return result.results.map((row) => ({
      count: Number(row.content_count),
      key: row.tag_key,
      label: row.label,
    }));
  }

  async listRevisions(contentId: string, limit = 20) {
    const result = await this.db
      .prepare(
        `SELECT * FROM content_revisions
         WHERE content_id = ?1
         ORDER BY version DESC
         LIMIT ?2`,
      )
      .bind(contentId, limit)
      .all<RevisionRow>();

    return result.results.map(mapRevision);
  }

  async getRevision(contentId: string, version: number) {
    const row = await this.db
      .prepare(
        `SELECT * FROM content_revisions
         WHERE content_id = ?1 AND version = ?2
         LIMIT 1`,
      )
      .bind(contentId, version)
      .first<RevisionRow>();

    return row ? mapRevision(row) : null;
  }

  async create(input: ContentWriteInput, editorEmail: string) {
    const duplicate = await this.db
      .prepare(
        "SELECT id FROM content_items WHERE type = ?1 AND slug = ?2 LIMIT 1",
      )
      .bind(input.type, input.slug)
      .first<{ id: string }>();

    if (duplicate) {
      throw new ContentConflictError(
        `A ${input.type} entry with this slug already exists.`,
      );
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const publishedAt = publishedAtForStatus(input.status, null, now);
    const { tags } = input;

    await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO content_items (
             id, type, slug, status, title, summary, body_markdown,
             published_at, created_at, updated_at, version
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 1)`,
        )
        .bind(
          id,
          input.type,
          input.slug,
          input.status,
          input.title,
          input.summary,
          input.bodyMarkdown,
          publishedAt,
          now,
          now,
        ),
      ...tags.flatMap((tag, position) => [
        this.db
          .prepare(
            `INSERT INTO tags (tag_key, label, created_at)
             VALUES (?1, ?2, ?3)
             ON CONFLICT(tag_key) DO UPDATE SET label = excluded.label`,
          )
          .bind(tag.key, tag.label, now),
        this.db
          .prepare(
            `INSERT INTO content_tags (content_id, tag_key, position)
             VALUES (?1, ?2, ?3)`,
          )
          .bind(id, tag.key, position),
      ]),
      this.db
        .prepare(
          `INSERT INTO content_revisions (
             content_id, version, type, slug, title, summary, body_markdown,
             status, published_at, editor_email, created_at, tags_json
           )
           SELECT id, version, type, slug, title, summary, body_markdown,
                  status, published_at, ?2, ?3, ?4
           FROM content_items WHERE id = ?1 AND version = 1`,
        )
        .bind(id, editorEmail, now, JSON.stringify(tags)),
    ]);

    const item = await this.getAdminById(id);
    if (!item) throw new ContentNotFoundError("Content was not created.");
    return item;
  }

  async update(input: ContentUpdateInput, editorEmail: string) {
    const current = await this.getAdminById(input.id);
    if (!current) throw new ContentNotFoundError("Content not found.");
    if (current.version !== input.expectedVersion) {
      throw new ContentConflictError(
        "This content changed in another session. Reload before saving again.",
      );
    }

    const duplicate = await this.db
      .prepare(
        `SELECT id FROM content_items
         WHERE type = ?1 AND slug = ?2 AND id != ?3
         LIMIT 1`,
      )
      .bind(input.type, input.slug, input.id)
      .first<{ id: string }>();

    if (duplicate) {
      throw new ContentConflictError(
        `A ${input.type} entry with this slug already exists.`,
      );
    }

    const now = new Date().toISOString();
    const nextVersion = input.expectedVersion + 1;
    const publishedAt = publishedAtForStatus(
      input.status,
      current.publishedAt,
      now,
    );
    const { tags } = input;

    const results = await this.db.batch([
      this.db
        .prepare(
          `UPDATE content_items
           SET type = ?1,
               slug = ?2,
               status = ?3,
               title = ?4,
               summary = ?5,
               body_markdown = ?6,
               published_at = ?7,
               updated_at = ?8,
               version = ?9
           WHERE id = ?10 AND version = ?11`,
        )
        .bind(
          input.type,
          input.slug,
          input.status,
          input.title,
          input.summary,
          input.bodyMarkdown,
          publishedAt,
          now,
          nextVersion,
          input.id,
          input.expectedVersion,
        ),
      this.db
        .prepare(
          `DELETE FROM content_tags
           WHERE content_id = ?1
             AND EXISTS (
               SELECT 1 FROM content_items
               WHERE id = ?1 AND version = ?2
             )`,
        )
        .bind(input.id, nextVersion),
      ...tags.flatMap((tag, position) => [
        this.db
          .prepare(
            `INSERT INTO tags (tag_key, label, created_at)
             SELECT ?1, ?2, ?3
             WHERE EXISTS (
               SELECT 1 FROM content_items
               WHERE id = ?4 AND version = ?5
             )
             ON CONFLICT(tag_key) DO UPDATE SET label = excluded.label`,
          )
          .bind(tag.key, tag.label, now, input.id, nextVersion),
        this.db
          .prepare(
            `INSERT INTO content_tags (content_id, tag_key, position)
             SELECT ?1, ?2, ?3
             WHERE EXISTS (
               SELECT 1 FROM content_items
               WHERE id = ?1 AND version = ?4
             )`,
          )
          .bind(input.id, tag.key, position, nextVersion),
      ]),
      this.db
        .prepare(
          `INSERT INTO content_revisions (
             content_id, version, type, slug, title, summary, body_markdown,
             status, published_at, editor_email, created_at, tags_json
           )
           SELECT id, version, type, slug, title, summary, body_markdown,
                  status, published_at, ?3, ?4, ?5
           FROM content_items WHERE id = ?1 AND version = ?2`,
        )
        .bind(input.id, nextVersion, editorEmail, now, JSON.stringify(tags)),
    ]);

    if ((results[0].meta.changes ?? 0) === 0) {
      throw new ContentConflictError(
        "This content changed in another session. Reload before saving again.",
      );
    }

    const item = await this.getAdminById(input.id);
    if (!item) throw new ContentNotFoundError("Content not found after update.");
    return item;
  }

  async delete(id: string, expectedVersion: number) {
    const current = await this.getAdminById(id);
    if (!current) throw new ContentNotFoundError("Content not found.");
    if (current.version !== expectedVersion) {
      throw new ContentConflictError(
        "This content changed in another session. Reload before deleting it.",
      );
    }

    const results = await this.db.batch([
      this.db
        .prepare(
          `DELETE FROM content_revisions
           WHERE content_id = ?1
             AND EXISTS (
               SELECT 1 FROM content_items
               WHERE id = ?1 AND version = ?2
             )`,
        )
        .bind(id, expectedVersion),
      this.db
        .prepare("DELETE FROM content_items WHERE id = ?1 AND version = ?2")
        .bind(id, expectedVersion),
    ]);

    if ((results[1].meta.changes ?? 0) === 0) {
      throw new ContentConflictError(
        "This content changed in another session. Reload before deleting it.",
      );
    }
  }
}

export function getContentRepository(context: {
  cloudflare: { env: Cloudflare.Env };
}) {
  return new D1ContentRepository(context.cloudflare.env.BLOG_DB);
}
