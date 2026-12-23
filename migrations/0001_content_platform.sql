PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('blog', 'inspiration')),
  slug TEXT NOT NULL CHECK (length(slug) BETWEEN 1 AND 200),
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 500),
  body_markdown TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  UNIQUE (type, slug),
  CHECK (status != 'published' OR published_at IS NOT NULL)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_content_items_public
  ON content_items (type, status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_items_admin_updated
  ON content_items (updated_at DESC);

CREATE TABLE IF NOT EXISTS content_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  type TEXT NOT NULL CHECK (type IN ('blog', 'inspiration')),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  published_at TEXT,
  editor_email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (content_id) REFERENCES content_items (id) ON DELETE RESTRICT,
  UNIQUE (content_id, version)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_content_revisions_item
  ON content_revisions (content_id, version DESC);
