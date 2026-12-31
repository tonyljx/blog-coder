import { data, Form, Link, redirect } from "react-router";
import type { Route } from "./+types/admin-content-edit";
import { ContentEditorForm } from "~/components/admin/content-editor-form";
import {
  adminNoStoreHeaders,
  requireAdmin,
  requireSameOrigin,
} from "~/lib/auth/admin-auth.server";
import {
  ContentConflictError,
  getContentRepository,
} from "~/lib/content/content-repository.server";
import { parseContentWrite } from "~/lib/content/content-validation";
import type { ContentStatus } from "~/lib/content/content-types";
import { formatAdminDate } from "~/lib/format-admin-date";
import { parseContentTags } from "~/lib/content/content-tags";

export const meta: Route.MetaFunction = ({ data: loaderData }) => [
  {
    title: loaderData
      ? loaderData.item.type === "inspiration"
        ? "Edit inspiration – Admin"
        : `Edit ${loaderData.item.title} – Admin`
      : "Edit content – Admin",
  },
];
export const headers = () => adminNoStoreHeaders;

export async function loader({ context, params, request }: Route.LoaderArgs) {
  await requireAdmin(request, context.cloudflare.env);
  const repository = getContentRepository(context);
  const item = await repository.getAdminById(params.id);
  if (!item) throw new Response("Content not found.", { status: 404 });

  return {
    availableTags: await repository.listTags(),
    item,
    revisions: await repository.listRevisions(item.id),
    saved: new URL(request.url).searchParams.get("saved"),
  };
}

function nextStatus(intent: string, current: ContentStatus): ContentStatus {
  if (intent === "publish") return "published";
  if (intent === "unpublish") return "draft";
  if (intent === "archive") return "archived";
  return current;
}

export async function action({ context, params, request }: Route.ActionArgs) {
  const identity = await requireAdmin(request, context.cloudflare.env);
  requireSameOrigin(request);
  const repository = getContentRepository(context);
  const current = await repository.getAdminById(params.id);
  if (!current) throw new Response("Content not found.", { status: 404 });

  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "save");
  const expectedVersion = Number(formData.get("expectedVersion"));
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return data(
      { errors: { form: "The editor version is invalid. Reload this page." }, values: {} },
      { status: 400 },
    );
  }

  const bodyMarkdown = String(formData.get("bodyMarkdown") ?? "");
  const submittedSlug = String(formData.get("slug") ?? "");
  let values = {
    bodyMarkdown,
    slug:
      current.type === "inspiration"
        ? submittedSlug || current.slug
        : submittedSlug,
    summary:
      current.type === "inspiration"
        ? ""
        : String(formData.get("summary") ?? ""),
    tags: parseContentTags(formData.getAll("tags").map(String)),
    title:
      current.type === "inspiration"
        ? ""
        : String(formData.get("title") ?? ""),
    type: current.type,
  };
  let status = nextStatus(intent, current.status);

  if (intent === "restore") {
    const revisionVersion = Number(formData.get("revisionVersion"));
    const revision = Number.isInteger(revisionVersion)
      ? await repository.getRevision(current.id, revisionVersion)
      : null;
    if (!revision) {
      return data(
        { errors: { form: "The selected revision no longer exists." }, values },
        { status: 404 },
      );
    }
    values = {
      bodyMarkdown: revision.bodyMarkdown,
      slug: current.slug,
      summary: revision.summary,
      tags: revision.tags,
      title: current.type === "inspiration" ? "" : revision.title,
      type: current.type,
    };
    status = current.status;
  }

  const parsed = parseContentWrite(values, status);
  if (!parsed.value) {
    return data({ errors: parsed.errors, values }, { status: 400 });
  }

  try {
    await repository.update(
      {
        ...parsed.value,
        expectedVersion,
        id: current.id,
      },
      identity.email,
    );
    return redirect(`/admin/content/${current.id}/edit?saved=${intent}`);
  } catch (error) {
    if (error instanceof ContentConflictError) {
      return data(
        { errors: { form: error.message }, values },
        { status: 409 },
      );
    }
    throw error;
  }
}

export default function AdminContentEdit({ actionData, loaderData }: Route.ComponentProps) {
  const { item, revisions, saved } = loaderData;
  const publicPath = item.type === "blog" ? `/blog/${item.slug}` : "/inspiration";
  const revisionList = (
    <ul className="border-border mt-4 divide-border divide-y border-y">
      {revisions.map((revision) => (
        <li key={revision.id} className="flex flex-wrap items-center gap-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              Version {revision.version} · {revision.status}
            </p>
            <p className="text-foreground/45 mt-0.5 font-mono text-xs">
              {formatAdminDate(revision.createdAt)} · {revision.editorEmail}
            </p>
          </div>
          {revision.version !== item.version ? (
            <Form method="post">
              <input type="hidden" name="expectedVersion" value={item.version} />
              <input type="hidden" name="revisionVersion" value={revision.version} />
              <button
                name="intent"
                value="restore"
                className="border-border hover:bg-muted rounded-md border px-3 py-1.5 text-xs"
              >
                Restore content
              </button>
            </Form>
          ) : (
            <span className="text-foreground/35 font-mono text-xs">Current</span>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-foreground/40 font-mono text-xs tracking-wide uppercase">
            {item.type} · {item.status} · v{item.version}
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight">
            {item.type === "inspiration" ? "Edit inspiration" : "Edit content"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {/* A new tab, so edits that are not saved yet stay here. */}
          <Link
            to={`/admin/content/${item.id}/notes`}
            target="_blank"
            className="text-foreground/55 hover:text-foreground"
          >
            复制为锤子便签 ↗
          </Link>
          {item.status === "published" ? (
            <Link
              to={publicPath}
              target="_blank"
              className="text-foreground/55 hover:text-foreground"
            >
              View published page ↗
            </Link>
          ) : null}
        </div>
      </div>

      {saved ? (
        <div className="border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300 rounded-md border px-4 py-3 text-sm">
          Content saved successfully.
        </div>
      ) : null}

      <ContentEditorForm
        availableTags={loaderData.availableTags}
        key={`${item.id}:${item.version}`}
        item={item}
        errors={actionData?.errors}
        values={actionData?.values}
      />

      {item.type === "inspiration" ? (
        <details className="border-border border-t pt-5">
          <summary className="text-foreground/45 hover:text-foreground cursor-pointer text-sm transition-colors">
            Revision history · {revisions.length}
          </summary>
          {revisionList}
        </details>
      ) : (
        <section className="border-border border-t pt-8">
          <div>
            <p className="text-foreground/40 font-mono text-xs tracking-wide uppercase">
              Revisions
            </p>
            <h2 className="mt-1 text-lg font-medium">Recent saved versions</h2>
          </div>
          {revisionList}
        </section>
      )}
    </div>
  );
}
