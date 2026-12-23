import { data, Form, redirect } from "react-router";
import type { Route } from "./+types/admin-home";
import { HomeEditorForm } from "~/components/admin/home-editor-form";
import {
  adminNoStoreHeaders,
  requireAdmin,
  requireSameOrigin,
} from "~/lib/auth/admin-auth.server";
import { ContentConflictError } from "~/lib/content/content-repository.server";
import { formatAdminDate } from "~/lib/format-admin-date";
import { parseHomeContent } from "~/lib/home/home-content";
import { getHomeRepository } from "~/lib/home/home-repository.server";

export const meta: Route.MetaFunction = () => [{ title: "Home page – Admin" }];
export const headers = () => adminNoStoreHeaders;

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context.cloudflare.env);
  const repository = getHomeRepository(context);
  const [current, versions] = await Promise.all([
    repository.getCurrent(),
    repository.listVersions(),
  ]);

  return {
    ...current,
    saved: new URL(request.url).searchParams.has("saved"),
    versions,
  };
}

export async function action({ context, request }: Route.ActionArgs) {
  const identity = await requireAdmin(request, context.cloudflare.env);
  requireSameOrigin(request);
  const repository = getHomeRepository(context);
  const formData = await request.formData();
  const expectedVersion = Number(formData.get("expectedVersion") ?? "");

  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
    return data(
      {
        formError: "The editor version is invalid. Reload this page.",
        hasInvalidFields: false,
      },
      { status: 400 },
    );
  }

  let content;
  if (formData.get("intent") === "restore") {
    content = await repository.getVersion(Number(formData.get("restoreVersion")));
    if (!content) {
      return data(
        {
          formError: "That version no longer exists.",
          hasInvalidFields: false,
        },
        { status: 404 },
      );
    }
  } else {
    const parsed = parseHomeContent(String(formData.get("content") ?? ""));
    if (!parsed.value) {
      return data(
        { formError: parsed.errors.form, hasInvalidFields: true },
        { status: 400 },
      );
    }
    content = parsed.value;
  }

  try {
    await repository.save(content, expectedVersion, identity.email);
  } catch (error) {
    if (error instanceof ContentConflictError) {
      return data(
        { formError: error.message, hasInvalidFields: false },
        { status: 409 },
      );
    }
    throw error;
  }
  return redirect("/admin/home?saved=1");
}

export default function AdminHome({
  actionData,
  loaderData,
}: Route.ComponentProps) {
  const { content, saved, version, versions } = loaderData;
  const earlierVersions = [
    ...versions.slice(1).map((entry) => ({
      label: `Saved ${formatAdminDate(entry.createdAt)}`,
      version: entry.version,
    })),
    { label: "Original text, before the first save", version: 0 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Home page</h1>
        <p className="text-foreground/60 mt-2 text-sm">
          Saving changes the live site right away. The list of posts updates by
          itself.
        </p>
      </div>

      <HomeEditorForm
        key={version}
        content={content}
        formError={actionData?.formError}
        hasInvalidFields={actionData?.hasInvalidFields ?? false}
        isSaved={saved}
        version={version}
      />

      {version > 0 ? (
        <details className="border-border border-t pt-5">
          <summary className="text-foreground/60 hover:text-foreground cursor-pointer text-sm transition-colors">
            Earlier versions
          </summary>
          <ul className="divide-border border-border mt-4 divide-y border-y">
            {earlierVersions.map((entry) => (
              <li
                key={entry.version}
                className="flex flex-wrap items-center gap-4 py-3"
              >
                <p className="min-w-0 flex-1 text-sm">{entry.label}</p>
                <Form method="post" preventScrollReset>
                  <input type="hidden" name="expectedVersion" value={version} />
                  <input
                    type="hidden"
                    name="restoreVersion"
                    value={entry.version}
                  />
                  <button
                    name="intent"
                    value="restore"
                    className="border-border hover:bg-muted cursor-pointer rounded-md border px-3 py-1.5 text-xs"
                  >
                    Restore
                  </button>
                </Form>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
