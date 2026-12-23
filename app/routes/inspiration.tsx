import { IconSearch } from "@tabler/icons-react";
import { Form, Link } from "react-router";
import Container from "~/components/container";
import { MarkdownContent } from "~/components/markdown-content";
import { PageTitle } from "~/components/page-title";
import { PostDate } from "~/components/post-date";
import { Row } from "~/components/row";
import { TagFilter, TagList } from "~/components/tags";
import { getContentRepository } from "~/lib/content/content-repository.server";
import { normalizeTagKey, tagFilterPath } from "~/lib/content/content-tags";
import type { Route } from "./+types/inspiration";

export const meta: Route.MetaFunction = () => [
  { title: "Inspiration – Tony Liang" },
];

export async function loader({ context, request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  const tag = normalizeTagKey(url.searchParams.get("tag") ?? "");
  const repository = getContentRepository(context);
  const [items, tags] = await Promise.all([
    repository.listPublished("inspiration", {
      query: query || undefined,
      tag: tag || undefined,
    }),
    repository.listTags({ publishedOnly: true, type: "inspiration" }),
  ]);
  return { filters: { query, tag }, items, tags };
}

export default function Inspiration({ loaderData }: Route.ComponentProps) {
  const { filters, items, tags } = loaderData;
  const tagPath = (tag?: string) =>
    tagFilterPath("/inspiration", { query: filters.query, tag });

  return (
    <Container>
      <div className="flex items-end justify-between gap-6">
        <PageTitle>Inspiration</PageTitle>
        <Form method="get" role="search" className="relative w-44 sm:w-52">
          <label htmlFor="inspiration-search" className="sr-only">
            Search inspirations
          </label>
          <IconSearch
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-0 size-4 -translate-y-1/2"
            stroke={1.8}
          />
          <input
            key={filters.query}
            id="inspiration-search"
            name="q"
            type="search"
            defaultValue={filters.query}
            placeholder="Search"
            className="border-border placeholder:text-muted-foreground focus:border-link w-full border-b bg-transparent py-1 pl-6 text-base outline-none transition-colors sm:text-sm"
          />
          {filters.tag ? (
            <input type="hidden" name="tag" value={filters.tag} />
          ) : null}
        </Form>
      </div>

      <TagFilter
        activeTag={filters.tag}
        className="mt-4"
        label="Filter inspirations by tag"
        tagPath={tagPath}
        tags={tags}
      />

      {items.length ? (
        <ol className="mt-10 flex flex-col gap-10">
          {items.map((item) => (
            <Row
              key={item.id}
              label={<PostDate value={item.publishedAt ?? item.updatedAt} />}
            >
              <article>
                <MarkdownContent markdown={item.bodyMarkdown} />
                <TagList className="mt-3" tagPath={tagPath} tags={item.tags} />
              </article>
            </Row>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground mt-10">
          Nothing matches.{" "}
          <Link
            to="/inspiration"
            className="text-link decoration-link/30 hover:decoration-link underline underline-offset-4"
          >
            Show every thought
          </Link>
        </p>
      )}
    </Container>
  );
}
