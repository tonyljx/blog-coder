-- Every save adds a row; the highest version is what the home page shows.
CREATE TABLE IF NOT EXISTS home_page_versions (
  version INTEGER PRIMARY KEY CHECK (version >= 1),
  content_json TEXT NOT NULL CHECK (json_valid(content_json)),
  editor_email TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
