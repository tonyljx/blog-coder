# Personal Content Platform Architecture

## Implementation Status

First deployed to production on 2026-08-03. Google sign-in and the editable home
page followed on 2026-12-23.

Implemented:

- D1 migration, content repository, validation, revisions, and optimistic
  concurrency;
- one-time import of 8 Blog posts and 1 Inspiration entry;
- D1-backed home, Blog list/detail, and Inspiration timeline;
- restricted runtime Markdown, Mermaid, and on-demand Shiki highlighting;
- Google sign-in for the owner's exact email, with a Cloudflare Access JWT for
  the same email as a second accepted identity;
- home page text, work, companies, and contact links edited in `/admin/home` and
  stored as append-only versions in D1;
- same-origin mutation enforcement and local-only admin bypass;
- admin filtering, editing, preview, draft, publish, unpublish, archive,
  related tags, and revision restore flows;
- unit, type, build, D1 integration, and desktop/mobile browser checks.

Production rollout:

- APAC D1 `minimalist-portfolio-content` is bound and migrated;
- existing Blog and Inspiration rows and their revision history are preserved;
- the Worker itself guards `/admin` with Google sign-in;
- the Cloudflare Access application `Minimalist Portfolio Admin` is kept, but its
  policy is `Bypass`, so it no longer asks for an email one-time code. To put the
  code back in front of `/admin`, change that policy to `Allow` for the owner's
  email. The application's AUD stays the same, so no deploy is needed;
- pushing to `main` deploys through Workers Builds. Migrations do not run there:
  apply them with `npm run db:migrate:remote` before pushing.

Still pending: configure an independent scheduled export.

## 1. Goal

Turn the existing personal portfolio into a small, owner-operated publishing
platform without replacing its visual system or public route structure.

The first production-ready slice must provide:

- an authenticated administrator entry;
- online Markdown editing, preview, draft, publish, unpublish, and archive flows;
- two content types: long-form `blog` posts and short-form `inspiration`
  entries;
- runtime content queries without rebuilding or redeploying the Worker;
- revision history and a portable backup path;
- server-rendered public pages that preserve the current UI and SEO behavior.

Media uploads, full-text search, scheduling, and RSS are follow-up capabilities.
The design keeps seams for them without making them prerequisites for the first
release.

## 2. Current State

The application is React Router in framework/SSR mode, built with Vite and
deployed as a Cloudflare Worker.

Today, `app/lib/posts.ts` and `app/lib/inspirations.ts` eagerly import local MDX
files through `import.meta.glob`. This has three consequences:

1. content is compiled into the application build;
2. publishing requires a local file change and a new deployment;
3. content cannot be filtered, searched, or edited through a runtime admin UI.

The existing Markdown primarily uses frontmatter, ordinary Markdown, fenced
code blocks, and Mermaid fences. There are no current articles that need to
execute custom JSX from the article body, so the runtime content format can be
restricted to Markdown safely.

## 3. Decisions

### 3.1 Runtime and deployment

Keep the existing React Router SSR application and Cloudflare Worker. Do not
migrate to Pages or introduce a second backend service.

### 3.2 Content source of truth

Cloudflare D1 is the only runtime source of truth for editable content.

- `body_markdown` is the canonical article body.
- Rendered HTML, search indexes, summaries, and caches are derived data and may
  be regenerated.
- Existing files under `content/` are imported once. They are not permanently
  dual-written with D1.
- A portable Markdown/SQL export is retained outside the primary database as a
  backup, not as a second live source.

This boundary is required to avoid conflicts between an online edit and a later
Git deployment containing an older local file.

### 3.3 Content format

Store restricted Markdown rather than executable MDX.

Allowed content includes ordinary Markdown, GFM tables/task lists, fenced code,
and known fenced extensions such as `mermaid`. Raw HTML and arbitrary JSX or
imports are not executed. The renderer escapes raw HTML by default and maps
known Markdown elements to the existing design-system components.

### 3.4 Authentication

The owner signs in with Google on `/login`. Better Auth runs the OAuth flow
without a database: there is one administrator, so the session is an encrypted,
HTTP-only cookie that lasts 30 days and no user or session table exists.

- `app/lib/auth/google-auth.server.ts` rejects every Google account whose
  verified email is not `ADMIN_EMAIL` before a session is created.
- `requireAdmin` compares the session email with `ADMIN_EMAIL` again on every
  request, so changing that secret takes effect immediately.
- Only three auth routes are public: `/login`, `/logout`, and Better Auth's
  callback `/api/auth/callback/google`. The rest of its HTTP API is not mounted.
- There is no server-side session to delete. Signing out clears the cookies in
  that browser; replacing `BETTER_AUTH_SECRET` signs every browser out.

`requireAdmin` also still accepts a valid Cloudflare Access JWT for the same
email. While an Access application covers `/admin`, Access asks for its own
sign-in first and Google is not needed; a `Bypass` policy, or removing the
application, makes Google the only way in. The Access application must cover
`/admin`, `/admin.data`, and `/admin/*`, because the wildcard alone covers
neither the document route nor its sibling React Router data endpoint.

### 3.5 Mutation boundary

All admin mutations use React Router actions below `/admin`. There is no
anonymous write API. Every loader and action beneath this route family calls
the same server-side `requireAdmin` guard.

Mutation actions also validate the request origin. Origin validation is a CSRF
defense and never substitutes for authorization.

## 4. Architecture

```mermaid
flowchart LR
  Reader[Public reader] --> Worker[React Router SSR Worker]
  Worker --> D1[(D1 content database)]

  Admin[Owner] --> Login[Google sign-in]
  Login --> AdminRoutes[/admin loaders and actions]
  AdminRoutes --> Guard[Session and email guard]
  Guard --> D1

  AdminRoutes -. phase 2 .-> R2[(R2 media)]
  D1 --> Export[Markdown and SQL export]
  Export --> Backup[Independent private backup]
```

Public loaders query only `published` content. Draft preview is rendered only
inside the protected admin route family.

## 5. Data Model

### 5.1 `content_items`

| Column | Purpose |
| --- | --- |
| `id` | Stable UUID primary key |
| `type` | `blog` or `inspiration` |
| `slug` | Stable URL segment, unique within a type |
| `status` | `draft`, `published`, or `archived` |
| `title` | Required Blog headline; always empty for Inspiration |
| `summary` | Required Blog description; always empty for Inspiration |
| `body_markdown` | Canonical Markdown source |
| `published_at` | UTC timestamp; null until first publish |
| `created_at` | UTC creation timestamp |
| `updated_at` | UTC modification timestamp |
| `version` | Monotonic optimistic-concurrency version |

Important constraints:

- unique `(type, slug)`;
- Inspiration is titleless and identified in the UI by its body excerpt;
- Blog requires a non-empty summary before publishing;
- public queries require `status = 'published'` and a non-null
  `published_at`;
- archive remains the reversible removal path; the admin list also exposes an
  explicit, confirmed permanent delete that removes the item and its revisions.

The public query index is `(type, status, published_at DESC)`. The unique
constraint covers type/slug lookup.

### 5.2 `content_revisions`

Each meaningful save records an immutable snapshot containing the content item
ID, resulting version, title, summary, body, status, published timestamp,
editor email, and creation timestamp.

D1 Time Travel remains a database-level disaster recovery mechanism. Revisions
provide the separate article-level undo experience.

### 5.3 `tags` and `content_tags`

Tags are explicit related-topic metadata and are never inferred from Markdown.
`tags` stores a normalized key and display label. `content_tags` preserves the
ordering of tags attached to each Blog or Inspiration and provides an indexed reverse
lookup for filtering. Revision rows store a JSON snapshot so restoring a
version restores its related tags together with the body.

### 5.4 Future tables

- `assets`: R2 key, content type, size, alt text, and ownership metadata.
- an FTS5 virtual table derived from title, summary, and Markdown body.

These remain outside the current publishing slice.

## 6. Server Modules

The application routes depend on a repository interface instead of raw SQL:

```ts
interface ContentRepository {
  listPublished(type: ContentType): Promise<ContentSummary[]>;
  getPublishedBySlug(type: ContentType, slug: string): Promise<ContentItem | null>;
  listAdmin(filters?: AdminContentFilters): Promise<ContentSummary[]>;
  getAdminById(id: string): Promise<ContentItem | null>;
  createDraft(input: CreateContentInput, editorEmail: string): Promise<ContentItem>;
  update(input: UpdateContentInput, editorEmail: string): Promise<ContentItem>;
}
```

`D1ContentRepository` is the production implementation. Route modules receive
the D1 binding through React Router's Cloudflare `AppLoadContext`.

The update operation uses `WHERE id = ? AND version = ?`. A zero-row update is
reported as a conflict rather than silently overwriting another browser tab.
The row update and revision insert run in one D1 batch.

## 7. Routes

### Public

- `/` — introduction, latest published Blog entries, and the owner's sections.
- `/blog` — published Blog list with a tag filter (`?tag=`).
- `/blog/:slug` — published Blog detail.
- `/inspiration` — titleless Inspiration timeline with text and tag filters.
- `/inspiration/:slug` — reserved for a stable permalink in the next slice.

### Admin

- `/admin` — dashboard, content list, status controls, and permanent delete.
- `/admin/home` — edit the home page, with a live preview and earlier versions.
- `/admin/content/new?type=blog` — open the full Blog editor.
- `/admin/content/new?type=inspiration` — open the minimal quick-thought editor.
- `/admin/content/:id/edit` — edit, preview, publish, unpublish, and archive.

The Blog editor keeps explicit title, slug, summary, Markdown, and preview
fields plus the related-tag field shared by both editors. The Inspiration editor
contains only the Markdown body and that tag field; its internal slug is
generated automatically and its title is always empty. Typing `#` is optional
in the tag field, and Enter or comma commits a tag. Both editors use explicit `Save draft` and `Publish` actions.
Autosave is deferred until conflict handling and recovery behavior have proven
stable.

The home page is one JSON document (`app/lib/home/home-content.ts` holds its
schema and the original text). Each save adds a row to `home_page_versions`, and
the highest version is live. A save names the version it started from and is
rejected when a newer one exists. Restoring saves the old text as a new version.
The Writing list on the page is not part of the document.

## 8. Validation and Security

- Validate content type, status, UUID, slug, title, summary, body size, related
  tags, and timestamps on the server.
- Normalize slugs and reject collisions with a `409` response.
- Require a summary when publishing a Blog.
- Require Blog titles while forcing Inspiration titles and summaries to empty.
- Limit each entry to 20 explicit related tags.
- Require non-empty body content before publishing either type.
- Accept only a Google session, or an Access JWT with a valid signature, issuer,
  and audience, for the exact administrator email.
- Accept only `http`, `https`, `mailto`, and same-site links on the home page.
- Return only to paths under `/admin` after signing in.
- Require same-origin mutation requests.
- Never trust a submitted editor email; derive it from the verified identity.
- Do not execute raw HTML, JSX, imports, or scripts from stored content.
- Set admin and preview responses to `Cache-Control: no-store`.
- Keep public readers unable to query draft or archived rows by ID or slug.
- Keep secrets out of Git.

Local admin bypass is allowed only when both conditions hold:

1. `ADMIN_DEV_BYPASS=true` is present in local `.dev.vars`;
2. the request hostname is `localhost`, `127.0.0.1`, or `[::1]`.

The bypass value must never be configured as a production Worker variable.

## 9. Rendering

The runtime Markdown renderer reuses the existing typography and Mermaid
components. `body_markdown` is rendered on the server for public pages and in
the protected edit page for draft preview.

Syntax highlighting is client-loaded and deliberately limited to the language
set used by the current site plus common data/query fences: Bash, C, JSON, SQL,
TypeScript, and TSX. Unsupported language fences remain readable as plain code;
adding a language is an explicit bundle-size decision rather than pulling every
Shiki grammar into the Worker deployment.

The first implementation renders Markdown at request time because the expected
traffic and content volume are small. A `rendered_html` or edge-cache layer is
introduced only after measurement shows a need. This avoids cache invalidation
and renderer-version drift in the first release.

## 10. Migration

1. Create and apply the D1 schema locally.
2. Parse existing frontmatter and Markdown bodies from `content/blog` and
   `content/inspirations`.
3. Upsert them with their existing slugs, summaries, and publication dates.
4. Compare counts, slugs, dates, rendered headings, code fences, and Mermaid
   diagrams against the current pages.
5. Apply the migration to the remote D1 database and run the importer once.
6. Switch public loaders to D1.
7. Keep the local files during the rollout window as recovery input, but do not
   continue editing both sources.
8. After production acceptance, move the old files to a documented archive or
   remove them in a separate release.

## 11. Backup and Recovery

Use three recovery layers:

1. D1 Time Travel for short-term database recovery.
2. `content_revisions` for per-article undo.
3. A scheduled portable export to a private repository or storage account that
   is independent of the primary D1 database.

The export should contain Markdown files plus a manifest, and optionally a D1
SQL dump. A restore rehearsal should import the export into a local D1 database
and verify article counts and slugs.

## 12. Delivery Phases

### Phase 1: Publishing core

- D1 binding and migrations;
- repository and validation layer;
- one-time local-content importer;
- D1-backed public pages;
- Access JWT guard;
- admin list/editor, draft, publish, unpublish, archive, and preview;
- titleless Inspiration editing plus related-tag search and filtering;
- revisions and optimistic concurrency;
- typecheck, build, and local browser acceptance.

### Phase 2: Operational hardening

- remote D1 creation and migration (completed 2026-08-03);
- Cloudflare Access application and exact-email policy (completed 2026-08-03);
- production migration and smoke tests (completed 2026-08-03);
- independent scheduled export;
- production observability and error review.

### Phase 3: Optional publishing features

- R2 media uploads;
- Inspiration permalinks;
- FTS5 search;
- RSS, sitemap updates, and scheduled publishing;
- measured public response caching.

## 13. Acceptance Criteria

- A public visitor cannot load any admin route.
- A Google account or Access token with a non-owner email is rejected by the
  Worker.
- A draft never appears on public lists or public slug routes.
- Publishing becomes visible without rebuilding or deploying the Worker.
- A stale editor version receives a conflict instead of overwriting content.
- Inspiration persists without a title and its related tags can be restored,
  searched, and used as public filters.
- Archived content is removed from public routes without destructive deletion.
- Permanent delete requires confirmation and removes the complete revision
  history without leaving an orphaned item.
- Existing posts retain slug, title, summary, date, Markdown, code, and Mermaid
  behavior after migration.
- A revision can be restored and a portable backup can be imported locally.

## 14. Cloudflare Configuration Checklist

Repository configuration:

- D1 binding: `BLOG_DB`;
- migration directory: `migrations`;
- non-secret variable: `CF_ACCESS_TEAM_DOMAIN`;
- non-secret variable: `CF_ACCESS_AUD`;
- secrets: `ADMIN_EMAIL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `BETTER_AUTH_SECRET`;
- local-only variable: `ADMIN_DEV_BYPASS=true` in `.dev.vars`.

Cloudflare dashboard configuration:

- create the production D1 database and copy its ID into `wrangler.jsonc`;
- apply new D1 migrations before the release that needs them; a push to `main`
  deploys the Worker but does not migrate the database;
- verify both authenticated and unauthenticated behavior before publishing the
  first online edit.

Google Cloud configuration:

- create a Web application OAuth client whose redirect URIs are
  `https://blog.codertony.com/api/auth/callback/google` and
  `http://localhost:5173/api/auth/callback/google`.

References:

- [D1 getting started and bindings](https://developers.cloudflare.com/d1/get-started/)
- [D1 Worker Binding API](https://developers.cloudflare.com/d1/worker-api/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Better Auth stateless sessions](https://www.better-auth.com/docs/concepts/session-management)
- [Better Auth Google provider](https://www.better-auth.com/docs/authentication/google)
- [Cloudflare Access application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)
- [Cloudflare Access session management](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/)
- [Cloudflare Access JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
