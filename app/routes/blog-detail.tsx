import { IconArrowLeft } from "@tabler/icons-react";
import { Link } from "react-router";
import type { Route } from "./+types/blog-detail";
import Container from "~/components/container";
import { MarkdownContent } from "~/components/markdown-content";
import { PostDate } from "~/components/post-date";
import { PostMap } from "~/components/post-map";
import { TableOfContents } from "~/components/table-of-contents";
import { TagList } from "~/components/tags";
import { getContentRepository } from "~/lib/content/content-repository.server";
import { tagFilterPath } from "~/lib/content/content-tags";
import { mapPost } from "~/lib/content/post-map";

export async function loader({ context, params }: Route.LoaderArgs) {
  const post = await getContentRepository(context).getPublishedBySlug(
    "blog",
    params.slug,
  );
  if (!post) {
    throw new Response("Not Found", { status: 404 });
  }
  return { post };
}

export function meta({ data }: Route.MetaArgs) {
  if (!data) return [{ title: "Post not found" }];
  return [
    { title: `${data.post.title} – Tony Liang` },
    { name: "description", content: data.post.summary },
  ];
}

export default function BlogDetail({ loaderData }: Route.ComponentProps) {
  const { post } = loaderData;

  return (
    <Container>
      <Link
        to="/blog"
        viewTransition
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm transition-colors"
      >
        <IconArrowLeft aria-hidden className="size-4" stroke={1.8} />
        Writing
      </Link>
      <h1 className="mt-5 text-[1.75rem] leading-tight font-semibold tracking-tight text-balance sm:text-4xl sm:leading-tight">
        {post.title}
      </h1>
      {post.summary ? (
        <p className="text-muted-foreground mt-4 text-lg leading-7 text-pretty">
          {post.summary}
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
        <PostDate value={post.publishedAt ?? post.updatedAt} />
        <TagList
          tagPath={(tag) => tagFilterPath("/blog", { tag })}
          tags={post.tags}
        />
      </div>
      <PostMap className="mt-4 mb-10" segments={mapPost(post.bodyMarkdown)} />
      <MarkdownContent markdown={post.bodyMarkdown} />
      {/* The outline floats in the margin so it never pushes the text aside. */}
      <TableOfContents
        key={post.slug}
        className="fixed top-1/2 right-1 z-20 hidden -translate-y-1/2 min-[44rem]:block xl:right-auto xl:left-[calc(50%+21.75rem)] print:hidden"
      />
    </Container>
  );
}
