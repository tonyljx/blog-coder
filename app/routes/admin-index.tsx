import {
  IconArchive,
  IconArticle,
  IconBulb,
  IconEyeOff,
  IconFilePencil,
  IconHash,
  IconNote,
  IconPencil,
  IconRestore,
  IconTrash,
  IconWorld,
} from "@tabler/icons-react";
import { data, Form, Link, redirect } from "react-router";
import type { Route } from "./+types/admin-index";
import {
  adminNoStoreHeaders,
  requireAdmin,
  requireSameOrigin,
} from "~/lib/auth/admin-auth.server";
import {
  ContentConflictError,
  getContentRepository,
} from "~/lib/content/content-repository.server";
import { formatAdminDate } from "~/lib/format-admin-date";
import { normalizeTagKey } from "~/lib/content/content-tags";
import {
  CONTENT_STATUSES,
  CONTENT_TYPES,
  type ContentStatus,
  type ContentType,
} from "~/lib/content/content-types";

export const headers = () => adminNoStoreHeaders;

function isContentType(value: string): value is ContentType {
  return CONTENT_TYPES.includes(value as ContentType);
}

function isContentStatus(value: string): value is ContentStatus {
  return CONTENT_STATUSES.includes(value as ContentStatus);
}

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context.cloudflare.env);
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "";
  const status = url.searchParams.get("status") ?? "";
  const query = url.searchParams.get("query") ?? "";
  const tag = normalizeTagKey(url.searchParams.get("tag") ?? "");
  const repository = getContentRepository(context);
  const [items, tags] = await Promise.all([
    repository.listAdmin({
      query: query || undefined,
      status: isContentStatus(status) ? status : undefined,
      tag: tag || undefined,
      type: isContentType(type) ? type : undefined,
    }),
    repository.listTags({ type: isContentType(type) ? type : undefined }),
  ]);

  return { filters: { query, status, tag, type }, items, tags };
}

export async function action({ context, request }: Route.ActionArgs) {
  const identity = await requireAdmin(request, context.cloudflare.env);
  requireSameOrigin(request);
  const formData = await request.formData();
  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  const expectedVersion = Number(formData.get("expectedVersion"));

  if (!id || !Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return data(
      { formError: "This content action is invalid. Reload and try again." },
      { status: 400 },
    );
  }

  const repository = getContentRepository(context);
  const current = await repository.getAdminById(id);
  if (!current) {
    return data({ formError: "This content no longer exists." }, { status: 404 });
  }

  try {
    if (intent === "delete") {
      await repository.delete(id, expectedVersion);
    } else if (intent === "unpublish" || intent === "restore") {
      await repository.update(
        {
          bodyMarkdown: current.bodyMarkdown,
          expectedVersion,
          id,
          slug: current.slug,
          status: "draft",
          summary: current.summary,
          tags: current.tags,
          title: current.title,
          type: current.type,
        },
        identity.email,
      );
    } else {
      return data({ formError: "This content action is not supported." }, { status: 400 });
    }
  } catch (error) {
    if (error instanceof ContentConflictError) {
      return data({ formError: error.message }, { status: 409 });
    }
    throw error;
  }

  const url = new URL(request.url);
  return redirect(`${url.pathname}${url.search}`);
}

function statusClassName(status: ContentStatus) {
  if (status === "published") {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
  if (status === "archived") return "bg-foreground/5 text-foreground/45";
  return "bg-amber-500/10 text-amber-700 dark:text-amber-300";
}

function StatusBadge({ status }: { status: ContentStatus }) {
  const Icon =
    status === "published"
      ? IconWorld
      : status === "archived"
        ? IconArchive
        : IconFilePencil;

  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 font-mono text-[10px] tracking-wide uppercase ${statusClassName(status)}`}
    >
      <Icon aria-hidden className="size-3" stroke={1.8} />
      {status}
    </span>
  );
}

function inspirationPreview(markdown: string) {
  const plainText = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~`-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return Array.from(plainText).slice(0, 96).join("") || "Empty inspiration";
}

const contentGridClassName =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 lg:grid-cols-[minmax(18rem,1fr)_8rem_7.5rem_9rem_10.5rem]";

export default function AdminIndex({ actionData, loaderData }: Route.ComponentProps) {
  const published = loaderData.items.filter((item) => item.status === "published").length;
  const drafts = loaderData.items.filter((item) => item.status === "draft").length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-foreground/40 font-mono text-xs tracking-wide uppercase">
            Content
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight">Publishing desk</h1>
          <p className="text-foreground/55 mt-2 text-sm">
            {published} published · {drafts} drafts · {loaderData.items.length} results
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/content/new?type=blog"
            viewTransition
            className="border-border bg-background hover:bg-muted inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium transition"
          >
            <IconArticle aria-hidden className="size-4" stroke={1.8} />
            New blog
          </Link>
          <Link
            to="/admin/content/new?type=inspiration"
            viewTransition
            className="bg-primary text-primary-foreground inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium"
          >
            <IconBulb aria-hidden className="size-4" stroke={1.8} />
            Quick inspiration
          </Link>
        </div>
      </div>

      {actionData?.formError ? (
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-4 py-3 text-sm">
          {actionData.formError}
        </div>
      ) : null}

      <Form
        method="get"
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_9rem_10rem_auto]"
      >
        <input
          name="query"
          defaultValue={loaderData.filters.query}
          placeholder="Search content or #tag"
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        />
        <select
          name="type"
          defaultValue={loaderData.filters.type}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All types</option>
          <option value="blog">Blog</option>
          <option value="inspiration">Inspiration</option>
        </select>
        <select
          name="tag"
          defaultValue={loaderData.filters.tag}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All tags</option>
          {loaderData.tags.map((tag) => (
            <option key={tag.key} value={tag.key}>
              #{tag.label} ({tag.count})
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={loaderData.filters.status}
          className="border-input bg-background rounded-md border px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        <button className="border-border bg-background hover:bg-muted rounded-md border px-4 py-2 text-sm">
          Filter
        </button>
      </Form>

      <div className="border-border bg-background overflow-hidden rounded-md border">
        {loaderData.items.length ? (
          <>
            <div
              className={`${contentGridClassName} bg-muted/30 text-foreground/40 hidden px-5 py-2.5 font-mono text-[10px] tracking-wide uppercase lg:grid`}
            >
              <span>Content</span>
              <span>Type</span>
              <span>Status</span>
              <span className="text-right">Updated</span>
              <span className="text-right">Actions</span>
            </div>
            <ul className="divide-border divide-y">
              {loaderData.items.map((item) => {
                const TypeIcon = item.type === "blog" ? IconArticle : IconBulb;
                const itemLabel =
                  item.type === "inspiration"
                    ? inspirationPreview(item.bodyMarkdown)
                    : item.title;
                return (
                  <li
                    key={item.id}
                    className={`${contentGridClassName} hover:bg-muted/30 min-h-[5rem] px-5 py-4 transition-colors`}
                  >
                    <Link
                      to={`/admin/content/${item.id}/edit`}
                      viewTransition
                      className="group col-span-2 min-w-0 lg:col-span-1"
                    >
                      <p className="group-hover:text-foreground/70 truncate font-medium transition-colors">
                        {itemLabel}
                      </p>
                      {item.type === "inspiration" ? (
                        <p className="text-foreground/40 mt-1 flex min-w-0 items-center gap-1.5 truncate text-xs">
                          <IconHash
                            aria-hidden
                            className="size-3 shrink-0"
                            stroke={1.8}
                          />
                          {item.tags.length
                            ? item.tags.map((tag) => tag.label).join(" · ")
                            : "No tags"}
                        </p>
                      ) : (
                        <p className="text-foreground/45 mt-0.5 truncate font-mono text-xs">
                          /{item.type}/{item.slug}
                          {item.tags.map((tag) => ` #${tag.label}`)}
                        </p>
                      )}
                    </Link>
                    <span className="text-foreground/55 inline-flex min-w-0 items-center gap-1.5 text-sm capitalize">
                      <TypeIcon aria-hidden className="size-3.5" stroke={1.8} />
                      {item.type}
                    </span>
                    <StatusBadge status={item.status} />
                    <span className="text-foreground/45 font-mono text-xs lg:text-right">
                      {formatAdminDate(item.updatedAt)}
                    </span>
                    <div className="flex w-42 items-center justify-end gap-1 justify-self-end">
                      <Link
                        to={`/admin/content/${item.id}/edit`}
                        viewTransition
                        aria-label={`Edit ${itemLabel}`}
                        title="Edit"
                        className="text-foreground/45 hover:bg-muted hover:text-foreground focus-visible:ring-foreground/20 inline-flex size-9 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2"
                      >
                        <IconPencil aria-hidden className="size-4" stroke={1.8} />
                      </Link>
                      <Link
                        to={`/admin/content/${item.id}/notes`}
                        viewTransition
                        aria-label={`复制为锤子便签：${itemLabel}`}
                        title="复制为锤子便签"
                        className="text-foreground/45 hover:bg-muted hover:text-foreground focus-visible:ring-foreground/20 inline-flex size-9 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2"
                      >
                        <IconNote aria-hidden className="size-4" stroke={1.8} />
                      </Link>
                      {item.status === "published" ? (
                        <Form method="post">
                          <input type="hidden" name="id" value={item.id} />
                          <input
                            type="hidden"
                            name="expectedVersion"
                            value={item.version}
                          />
                          <button
                            type="submit"
                            name="intent"
                            value="unpublish"
                            aria-label={`Unpublish ${itemLabel}`}
                            title="Unpublish"
                            className="text-foreground/45 hover:bg-muted hover:text-foreground focus-visible:ring-foreground/20 inline-flex size-9 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2"
                          >
                            <IconEyeOff
                              aria-hidden
                              className="size-4"
                              stroke={1.8}
                            />
                          </button>
                        </Form>
                      ) : null}
                      {item.status === "archived" ? (
                        <Form method="post">
                          <input type="hidden" name="id" value={item.id} />
                          <input
                            type="hidden"
                            name="expectedVersion"
                            value={item.version}
                          />
                          <button
                            type="submit"
                            name="intent"
                            value="restore"
                            aria-label={`Restore ${itemLabel} as a draft`}
                            title="Restore as draft"
                            className="text-foreground/45 hover:bg-muted hover:text-foreground focus-visible:ring-foreground/20 inline-flex size-9 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2"
                          >
                            <IconRestore
                              aria-hidden
                              className="size-4"
                              stroke={1.8}
                            />
                          </button>
                        </Form>
                      ) : item.status === "draft" ? (
                        <span aria-hidden className="size-9" />
                      ) : null}
                      <Form method="post">
                        <input type="hidden" name="id" value={item.id} />
                        <input
                          type="hidden"
                          name="expectedVersion"
                          value={item.version}
                        />
                        <button
                          type="submit"
                          name="intent"
                          value="delete"
                          aria-label={`Permanently delete ${itemLabel}`}
                          title="Delete permanently"
                          onClick={(event) => {
                            if (
                              !window.confirm(
                                `Permanently delete “${itemLabel}” and its revision history?`,
                              )
                            ) {
                              event.preventDefault();
                            }
                          }}
                          className="text-foreground/35 hover:bg-destructive/5 hover:text-destructive focus-visible:ring-destructive/20 inline-flex size-9 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2"
                        >
                          <IconTrash aria-hidden className="size-4" stroke={1.8} />
                        </button>
                      </Form>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="px-4 py-12 text-center">
            <p className="text-foreground/50 text-sm">No content matches these filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
