PRAGMA defer_foreign_keys = ON;

ALTER TABLE content_revisions RENAME TO content_revisions_old;
ALTER TABLE content_items RENAME TO content_items_old;

CREATE TABLE content_items (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('blog', 'inspiration')),
  slug TEXT NOT NULL CHECK (length(slug) BETWEEN 1 AND 200),
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  title TEXT NOT NULL DEFAULT '' CHECK (
    (type = 'blog' AND length(title) BETWEEN 1 AND 200)
    OR (type = 'inspiration' AND title = '')
  ),
  summary TEXT NOT NULL DEFAULT '' CHECK (length(summary) <= 500),
  body_markdown TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  UNIQUE (type, slug),
  CHECK (status != 'published' OR published_at IS NOT NULL)
) STRICT;

INSERT INTO content_items (
  id, type, slug, status, title, summary, body_markdown,
  published_at, created_at, updated_at, version
)
SELECT
  id, type, slug, status,
  CASE WHEN type = 'inspiration' THEN '' ELSE title END,
  CASE WHEN type = 'inspiration' THEN '' ELSE summary END,
  body_markdown, published_at, created_at, updated_at, version
FROM content_items_old;

CREATE TABLE content_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 1),
  type TEXT NOT NULL CHECK (type IN ('blog', 'inspiration')),
  slug TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  published_at TEXT,
  editor_email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (content_id) REFERENCES content_items (id) ON DELETE RESTRICT,
  UNIQUE (content_id, version)
) STRICT;

INSERT INTO content_revisions (
  id, content_id, version, type, slug, title, summary, body_markdown,
  status, published_at, editor_email, created_at
)
SELECT
  id, content_id, version, type, slug,
  CASE WHEN type = 'inspiration' THEN '' ELSE title END,
  CASE WHEN type = 'inspiration' THEN '' ELSE summary END,
  body_markdown, status, published_at, editor_email, created_at
FROM content_revisions_old;

DROP TABLE content_revisions_old;
DROP TABLE content_items_old;

CREATE INDEX idx_content_items_public
  ON content_items (type, status, published_at DESC);

CREATE INDEX idx_content_items_admin_updated
  ON content_items (updated_at DESC);

CREATE INDEX idx_content_revisions_item
  ON content_revisions (content_id, version DESC);

CREATE TABLE tags (
  tag_key TEXT PRIMARY KEY NOT NULL CHECK (length(tag_key) BETWEEN 1 AND 64),
  label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 64),
  created_at TEXT NOT NULL
) STRICT, WITHOUT ROWID;

CREATE TABLE content_tags (
  content_id TEXT NOT NULL,
  tag_key TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (content_id, tag_key),
  FOREIGN KEY (content_id) REFERENCES content_items (id) ON DELETE CASCADE,
  FOREIGN KEY (tag_key) REFERENCES tags (tag_key) ON DELETE RESTRICT
) STRICT;

CREATE INDEX idx_content_tags_tag
  ON content_tags (tag_key, content_id);
