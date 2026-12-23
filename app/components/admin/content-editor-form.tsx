import { useState } from "react";
import {
  IconArchive,
  IconArticle,
  IconBulb,
  IconDeviceFloppy,
  IconEye,
  IconEyeOff,
  IconSend,
} from "@tabler/icons-react";
import { Form, Link, useNavigation } from "react-router";
import { TagField } from "~/components/admin/tag-field";
import { MarkdownContent } from "~/components/markdown-content";
import type { ContentFieldErrors } from "~/lib/content/content-validation";
import type {
  ContentItem,
  ContentTag,
  ContentTagSummary,
  ContentType,
} from "~/lib/content/content-types";

type EditorValues = {
  bodyMarkdown: string;
  slug: string;
  summary: string;
  title: string;
  tags: ContentTag[];
  type: ContentType;
};

const inputClassName =
  "border-input bg-background text-foreground focus:border-foreground/40 focus:ring-foreground/10 w-full rounded-md border px-3 py-2 text-sm outline-none transition focus:ring-2";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-destructive mt-1 text-xs">{message}</p>;
}

export function ContentEditorForm({
  availableTags = [],
  errors,
  item,
  values: submittedValues,
}: {
  availableTags?: ContentTagSummary[];
  errors?: ContentFieldErrors | null;
  item?: ContentItem;
  values?: Partial<EditorValues>;
}) {
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const initialValues: EditorValues = {
    bodyMarkdown: submittedValues?.bodyMarkdown ?? item?.bodyMarkdown ?? "",
    slug: submittedValues?.slug ?? item?.slug ?? "",
    summary: submittedValues?.summary ?? item?.summary ?? "",
    tags: submittedValues?.tags ?? item?.tags ?? [],
    title: submittedValues?.title ?? item?.title ?? "",
    type: submittedValues?.type ?? item?.type ?? "blog",
  };
  const [bodyMarkdown, setBodyMarkdown] = useState(initialValues.bodyMarkdown);
  const [contentType, setContentType] = useState(initialValues.type);
  const [slug, setSlug] = useState(initialValues.slug);
  const [summary, setSummary] = useState(initialValues.summary);
  const [title, setTitle] = useState(initialValues.title);
  const [tags, setTags] = useState(initialValues.tags);
  const isInspiration = contentType === "inspiration";

  return (
    <Form method="post" className="space-y-8">
      {item ? <input type="hidden" name="expectedVersion" value={item.version} /> : null}

      {errors?.form ? (
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-4 py-3 text-sm">
          {errors.form}
        </div>
      ) : null}

      {item ? (
        <input type="hidden" name="type" value={contentType} />
      ) : (
        <fieldset>
          <legend className="text-foreground/45 mb-2 font-mono text-xs tracking-wide uppercase">
            Format
          </legend>
          <div className="border-border inline-flex rounded-md border p-1">
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-sm px-3 py-1.5 text-sm transition-colors ${
                contentType === "blog"
                  ? "bg-foreground text-background"
                  : "text-foreground/55 hover:text-foreground"
              }`}
            >
              <input
                type="radio"
                name="type"
                value="blog"
                checked={contentType === "blog"}
                onChange={() => setContentType("blog")}
                className="sr-only"
              />
              <IconArticle aria-hidden className="size-4" stroke={1.8} />
              Blog
            </label>
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-sm px-3 py-1.5 text-sm transition-colors ${
                contentType === "inspiration"
                  ? "bg-foreground text-background"
                  : "text-foreground/55 hover:text-foreground"
              }`}
            >
              <input
                type="radio"
                name="type"
                value="inspiration"
                checked={contentType === "inspiration"}
                onChange={() => setContentType("inspiration")}
                className="sr-only"
              />
              <IconBulb aria-hidden className="size-4" stroke={1.8} />
              Inspiration
            </label>
          </div>
          <FieldError message={errors?.type} />
        </fieldset>
      )}

      {isInspiration ? (
        <>
          <input type="hidden" name="title" value="" />
          <input type="hidden" name="summary" value="" />
          <input type="hidden" name="slug" value={slug} />

          <div className="grid items-start gap-4 xl:grid-cols-2">
            <section className="min-w-0 rounded-xl bg-[oklch(0.965_0.006_250)] p-4 sm:p-5 dark:bg-[oklch(0.19_0.008_250)]">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="inspiration-body"
                  className="text-foreground/55 inline-flex items-center gap-2 font-mono text-xs tracking-wide uppercase"
                >
                  <IconBulb aria-hidden className="size-4" stroke={1.7} />
                  Markdown
                </label>
                <span className="text-foreground/35 font-mono text-xs tabular-nums">
                  {bodyMarkdown.length.toLocaleString()} chars
                </span>
              </div>
              <textarea
                id="inspiration-body"
                autoFocus={!item}
                name="bodyMarkdown"
                value={bodyMarkdown}
                onChange={(event) => setBodyMarkdown(event.currentTarget.value)}
                rows={22}
                spellCheck
                placeholder="What are you thinking?"
                className="bg-background placeholder:text-foreground/25 focus-visible:ring-foreground/15 mt-4 min-h-[34rem] w-full resize-y rounded-lg px-4 py-4 font-mono text-[0.9375rem] leading-7 shadow-sm outline-none focus-visible:ring-2"
              />
              <FieldError message={errors?.bodyMarkdown} />

              <div className="mt-5">
                <TagField
                  availableTags={availableTags}
                  boxClassName="rounded-lg shadow-sm"
                  error={errors?.tags}
                  onChange={setTags}
                  tags={tags}
                />
              </div>
            </section>

            <section className="min-w-0 rounded-xl bg-[oklch(0.965_0.006_250)] p-4 sm:p-5 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto dark:bg-[oklch(0.19_0.008_250)]">
              <div className="flex items-center justify-between gap-4">
                <p className="text-foreground/55 inline-flex items-center gap-2 font-mono text-xs tracking-wide uppercase">
                  <IconEye aria-hidden className="size-4" stroke={1.7} />
                  Live preview
                </p>
                <span className="text-foreground/30 font-mono text-[11px]">
                  Rendered Markdown
                </span>
              </div>
              <div className="bg-background mt-4 min-h-[34rem] rounded-lg p-5 shadow-sm sm:p-6">
                {bodyMarkdown.trim() ? (
                  <div className="[&_[data-mdx-content]]:mt-0">
                    <MarkdownContent markdown={bodyMarkdown} />
                  </div>
                ) : (
                  <div className="flex min-h-[28rem] items-center justify-center">
                    <p className="text-foreground/35 text-sm">
                      Your rendered thought appears here.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="text-foreground/60 mb-1.5 block font-mono text-xs tracking-wide uppercase">
                Title
              </span>
              <input
                name="title"
                value={title}
                onChange={(event) => setTitle(event.currentTarget.value)}
                placeholder="A clear title"
                className={inputClassName}
              />
              <FieldError message={errors?.title} />
            </label>
            <label className="block">
              <span className="text-foreground/60 mb-1.5 block font-mono text-xs tracking-wide uppercase">
                Slug
              </span>
              <input
                name="slug"
                value={slug}
                onChange={(event) => setSlug(event.currentTarget.value)}
                placeholder="my-new-post"
                className={inputClassName}
              />
              <FieldError message={errors?.slug} />
            </label>
          </div>

          <label className="block">
            <span className="text-foreground/60 mb-1.5 block font-mono text-xs tracking-wide uppercase">
              Summary
            </span>
            <textarea
              name="summary"
              value={summary}
              onChange={(event) => setSummary(event.currentTarget.value)}
              rows={3}
              placeholder="Required before publishing."
              className={inputClassName}
            />
            <FieldError message={errors?.summary} />
          </label>

          <TagField
            availableTags={availableTags}
            boxClassName="border-input rounded-md border"
            error={errors?.tags}
            onChange={setTags}
            tags={tags}
          />

          <div className="grid items-start gap-6 xl:grid-cols-2">
            <label className="block min-w-0">
              <span className="text-foreground/60 mb-1.5 block font-mono text-xs tracking-wide uppercase">
                Markdown
              </span>
              <textarea
                name="bodyMarkdown"
                value={bodyMarkdown}
                onChange={(event) => setBodyMarkdown(event.currentTarget.value)}
                rows={28}
                spellCheck
                placeholder="Write in Markdown…"
                className={`${inputClassName} min-h-[38rem] resize-y font-mono leading-6`}
              />
              <FieldError message={errors?.bodyMarkdown} />
            </label>

            <section className="border-border bg-background min-w-0 rounded-md border p-5 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto">
              <p className="text-foreground/40 font-mono text-xs tracking-wide uppercase">
                Preview
              </p>
              {bodyMarkdown.trim() ? (
                <div className="mt-6">
                  <MarkdownContent markdown={bodyMarkdown} />
                </div>
              ) : (
                <p className="text-foreground/40 mt-6 text-sm">Preview appears here.</p>
              )}
            </section>
          </div>
        </>
      )}

      <div className="border-border flex flex-wrap items-center gap-3 border-t pt-5">
        {item?.status === "published" ? (
          <button
            type="submit"
            name="intent"
            value="save"
            disabled={isSubmitting}
            className="bg-primary text-primary-foreground inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            <IconDeviceFloppy aria-hidden className="size-4" stroke={1.8} />
            {isInspiration ? "Save thought" : "Save changes"}
          </button>
        ) : (
          <button
            type="submit"
            name="intent"
            value="save"
            disabled={isSubmitting}
            className="border-border hover:bg-muted inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            <IconDeviceFloppy aria-hidden className="size-4" stroke={1.8} />
            Save draft
          </button>
        )}

        {item?.status !== "published" ? (
          <button
            type="submit"
            name="intent"
            value="publish"
            disabled={isSubmitting}
            className="bg-primary text-primary-foreground inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            <IconSend aria-hidden className="size-4" stroke={1.8} />
            {isInspiration ? "Publish thought" : "Publish"}
          </button>
        ) : null}

        {item?.status === "published" ? (
          <button
            type="submit"
            name="intent"
            value="unpublish"
            disabled={isSubmitting}
            className="border-border hover:bg-muted inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm disabled:opacity-50"
          >
            <IconEyeOff aria-hidden className="size-4" stroke={1.8} />
            Unpublish
          </button>
        ) : null}

        {item && item.status !== "archived" ? (
          <button
            type="submit"
            name="intent"
            value="archive"
            disabled={isSubmitting}
            onClick={(event) => {
              if (!window.confirm("Archive this content? It will disappear from public pages.")) {
                event.preventDefault();
              }
            }}
            className="text-destructive hover:bg-destructive/5 ml-auto inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm disabled:opacity-50"
          >
            <IconArchive aria-hidden className="size-4" stroke={1.8} />
            Archive
          </button>
        ) : null}

        <Link
          to="/admin"
          viewTransition
          className="text-foreground/50 hover:text-foreground px-2 py-2 text-sm"
        >
          Cancel
        </Link>

        {isSubmitting ? (
          <span className="text-foreground/40 font-mono text-xs">Saving…</span>
        ) : null}
      </div>
    </Form>
  );
}
