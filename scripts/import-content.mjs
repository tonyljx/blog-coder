#!/usr/bin/env node
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import matter from "gray-matter";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv.includes("--remote") ? "--remote" : "--local";
const force = process.argv.includes("--force");

if (process.argv.includes("--remote") && process.argv.includes("--local")) {
  throw new Error("Choose either --local or --remote, not both.");
}

function sql(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}

function stableUuid(value) {
  const hex = createHash("sha256").update(value).digest("hex").slice(0, 32);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `a${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

function publicationTimestamp(value, filePath) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${filePath} is missing publishedAt frontmatter.`);
  }

  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00.000Z`
    : new Date(value).toISOString();

  if (Number.isNaN(new Date(normalized).getTime())) {
    throw new Error(`${filePath} has an invalid publishedAt value.`);
  }

  return normalized;
}

function parseTags(value) {
  const tags = new Map();
  const values = Array.isArray(value) ? value : [];
  for (const entry of values) {
    const label = Array.from(
      String(entry)
        .normalize("NFKC")
        .trim()
        .replace(/^#+/, "")
        .replace(/\s+/g, " "),
    )
      .slice(0, 32)
      .join("");
    const key = label
      .replace(/[^\p{Letter}\p{Number}_-]+/gu, "-")
      .replace(/^[-_]+|[-_]+$/g, "")
      .toLocaleLowerCase("en-US");
    if (key && !tags.has(key)) tags.set(key, label);
  }

  return [...tags].map(([key, label]) => ({ key, label }));
}

async function readEntries(type, directory) {
  const names = (await readdir(directory))
    .filter((name) => [".md", ".mdx"].includes(extname(name)))
    .sort();

  return Promise.all(
    names.map(async (name) => {
      const filePath = join(directory, name);
      const source = await readFile(filePath, "utf8");
      const parsed = matter(source);
      const slug = String(parsed.data.slug || name.replace(/\.mdx?$/, ""));
      const title =
        type === "inspiration" ? "" : String(parsed.data.title || "").trim();

      if (type === "blog" && !title) {
        throw new Error(`${filePath} is missing title frontmatter.`);
      }

      return {
        id: stableUuid(`legacy-content:${type}:${slug}`),
        type,
        slug,
        title,
        summary: String(parsed.data.summary || "").trim(),
        bodyMarkdown: parsed.content.trim(),
        tags: parseTags(parsed.data.tags),
        publishedAt: publicationTimestamp(parsed.data.publishedAt, filePath),
      };
    }),
  );
}

function insertStatements(entry) {
  const updateClause = force
    ? `DO UPDATE SET
         title = excluded.title,
         summary = excluded.summary,
         body_markdown = excluded.body_markdown,
         status = excluded.status,
         published_at = excluded.published_at,
         updated_at = excluded.updated_at,
         version = content_items.version + 1`
    : "DO NOTHING";

  const tagStatements = entry.tags
    .map(
      (tag, position) => `
INSERT INTO tags (tag_key, label, created_at)
VALUES (${sql(tag.key)}, ${sql(tag.label)}, ${sql(entry.publishedAt)})
ON CONFLICT(tag_key) DO UPDATE SET label = excluded.label;

INSERT INTO content_tags (content_id, tag_key, position)
VALUES (${sql(entry.id)}, ${sql(tag.key)}, ${position});`,
    )
    .join("\n");

  return `
INSERT INTO content_items (
  id, type, slug, status, title, summary, body_markdown,
  published_at, created_at, updated_at, version
) VALUES (
  ${sql(entry.id)}, ${sql(entry.type)}, ${sql(entry.slug)}, 'published',
  ${sql(entry.title)}, ${sql(entry.summary)}, ${sql(entry.bodyMarkdown)},
  ${sql(entry.publishedAt)}, ${sql(entry.publishedAt)}, ${sql(entry.publishedAt)}, 1
)
ON CONFLICT(type, slug) ${updateClause};

INSERT OR IGNORE INTO content_revisions (
  content_id, version, type, slug, title, summary, body_markdown,
  status, published_at, editor_email, created_at, tags_json
)
SELECT id, version, type, slug, title, summary, body_markdown,
       status, published_at, 'legacy-import@local', updated_at,
       ${sql(JSON.stringify(entry.tags))}
FROM content_items
WHERE type = ${sql(entry.type)} AND slug = ${sql(entry.slug)};

DELETE FROM content_tags WHERE content_id = ${sql(entry.id)};
${tagStatements}
`;
}

async function runWrangler(filePath) {
  const child = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["wrangler", "d1", "execute", "BLOG_DB", mode, "--file", filePath],
    { cwd: projectRoot, stdio: "inherit" },
  );

  const exitCode = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", resolve);
  });

  if (exitCode !== 0) {
    throw new Error(`wrangler exited with code ${exitCode}.`);
  }
}

async function main() {
  const entries = [
    ...(await readEntries("blog", join(projectRoot, "content", "blog"))),
    ...(await readEntries(
      "inspiration",
      join(projectRoot, "content", "inspirations"),
    )),
  ];

  const temporaryDirectory = await mkdtemp(join(tmpdir(), "blog-content-import-"));
  const sqlFile = join(temporaryDirectory, "content-import.sql");

  try {
    await writeFile(
      sqlFile,
      `PRAGMA foreign_keys = ON;\n${entries.map(insertStatements).join("\n")}`,
      "utf8",
    );
    await runWrangler(sqlFile);
  } finally {
    await rm(temporaryDirectory, { force: true, recursive: true });
  }

  console.log(
    `Imported ${entries.length} content files into ${mode.slice(2)} D1${
      force ? " (force update enabled)" : ""
    }.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
