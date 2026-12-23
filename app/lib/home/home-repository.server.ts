import { ContentConflictError } from "~/lib/content/content-repository.server";
import {
  DEFAULT_HOME_CONTENT,
  homeContentSchema,
  type HomeContent,
} from "~/lib/home/home-content";

type HomeRow = {
  version: number;
  content_json: string;
  editor_email: string;
  created_at: string;
};

export type HomeVersion = {
  version: number;
  editorEmail: string;
  createdAt: string;
};

export class D1HomeRepository {
  constructor(private readonly db: D1Database) {}

  /** Version 0 means nothing has been saved yet. */
  async getCurrent(): Promise<{ content: HomeContent; version: number }> {
    const row = await this.db
      .prepare(
        `SELECT version, content_json FROM home_page_versions
         ORDER BY version DESC LIMIT 1`,
      )
      .first<Pick<HomeRow, "content_json" | "version">>();

    if (!row) return { content: DEFAULT_HOME_CONTENT, version: 0 };
    return {
      content: homeContentSchema.parse(JSON.parse(row.content_json)),
      version: row.version,
    };
  }

  async getVersion(version: number): Promise<HomeContent | null> {
    if (version === 0) return DEFAULT_HOME_CONTENT;
    const row = await this.db
      .prepare("SELECT content_json FROM home_page_versions WHERE version = ?1")
      .bind(version)
      .first<Pick<HomeRow, "content_json">>();

    return row ? homeContentSchema.parse(JSON.parse(row.content_json)) : null;
  }

  async listVersions(limit = 20): Promise<HomeVersion[]> {
    const result = await this.db
      .prepare(
        `SELECT version, editor_email, created_at FROM home_page_versions
         ORDER BY version DESC LIMIT ?1`,
      )
      .bind(limit)
      .all<Omit<HomeRow, "content_json">>();

    return result.results.map((row) => ({
      createdAt: row.created_at,
      editorEmail: row.editor_email,
      version: row.version,
    }));
  }

  async save(
    content: HomeContent,
    expectedVersion: number,
    editorEmail: string,
  ) {
    const result = await this.db
      .prepare(
        `INSERT INTO home_page_versions
           (version, content_json, editor_email, created_at)
         SELECT ?1 + 1, ?2, ?3, ?4
         WHERE (SELECT COALESCE(MAX(version), 0) FROM home_page_versions) = ?1`,
      )
      .bind(
        expectedVersion,
        JSON.stringify(content),
        editorEmail,
        new Date().toISOString(),
      )
      .run();

    if ((result.meta.changes ?? 0) === 0) {
      throw new ContentConflictError(
        "The home page changed in another session. Reload before saving again.",
      );
    }
  }
}

export function getHomeRepository(context: {
  cloudflare: { env: Cloudflare.Env };
}) {
  return new D1HomeRepository(context.cloudflare.env.BLOG_DB);
}
