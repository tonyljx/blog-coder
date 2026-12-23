import { data, redirect } from "react-router";
import type { Route } from "./+types/admin-content-new";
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
import {
  createInspirationSlug,
  parseContentWrite,
} from "~/lib/content/content-validation";
import type { ContentType } from "~/lib/content/content-types";
import { parseContentTags } from "~/lib/content/content-tags";

export const meta: Route.MetaFunction = () => [{ title: "New content – Admin" }];
export const headers = () => adminNoStoreHeaders;

export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context.cloudflare.env);
  const requestedType = new URL(request.url).searchParams.get("type");
  const initialType: ContentType =
    requestedType === "inspiration" ? "inspiration" : "blog";
  const availableTags = await getContentRepository(context).listTags();
  return { availableTags, initialType };
}

export async function action({ context, request }: Route.ActionArgs) {
  const identity = await requireAdmin(request, context.cloudflare.env);
  requireSameOrigin(request);
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "save");
  const status = intent === "publish" ? "published" : "draft";
  const type = String(formData.get("type") ?? "blog") as ContentType;
  const bodyMarkdown = String(formData.get("bodyMarkdown") ?? "");
  const submittedSlug = String(formData.get("slug") ?? "");
  const values = {
    bodyMarkdown,
    slug:
      type === "inspiration"
        ? submittedSlug || createInspirationSlug()
        : submittedSlug,
    summary: type === "inspiration" ? "" : String(formData.get("summary") ?? ""),
    tags: parseContentTags(formData.getAll("tags").map(String)),
    title: type === "inspiration" ? "" : String(formData.get("title") ?? ""),
    type,
  };
  const parsed = parseContentWrite(values, status);

  if (!parsed.value) {
    return data({ errors: parsed.errors, values }, { status: 400 });
  }

  try {
    const item = await getContentRepository(context).create(
      parsed.value,
      identity.email,
    );
    return redirect(`/admin/content/${item.id}/edit?saved=created`);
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

export default function AdminContentNew({ actionData, loaderData }: Route.ComponentProps) {
  const selectedType = actionData?.values?.type ?? loaderData.initialType;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-foreground/40 font-mono text-xs tracking-wide uppercase">
          New entry
        </p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight">
          {selectedType === "inspiration" ? "Capture a thought" : "Start with a draft"}
        </h1>
        {selectedType === "inspiration" ? (
          <p className="text-foreground/50 mt-2 text-sm">
            Just write. Add related topics in the separate tag field below.
          </p>
        ) : null}
      </div>
      <ContentEditorForm
        availableTags={loaderData.availableTags}
        errors={actionData?.errors}
        values={actionData?.values ?? { type: loaderData.initialType }}
      />
    </div>
  );
}
