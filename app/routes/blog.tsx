import { Link } from "react-router";
import { BlogList } from "~/components/blog-list";
import Container from "~/components/container";
import { PageTitle } from "~/components/page-title";
import { TagFilter } from "~/components/tags";
import { getContentRepository } from "~/lib/content/content-repository.server";
import { normalizeTagKey, tagFilterPath } from "~/lib/content/content-tags";
import { summarizePost } from "~/lib/content/post-summary";
import type { Route } from "./+types/blog";

export const meta: Route.MetaFunction = () => [{ title: "Blog – Tony Liang" }];

export async function loader({ context, request }: Route.LoaderArgs) {
  const activeTag = normalizeTagKey(
    new URL(request.url).searchParams.get("tag") ?? "",
  );
  const repository = getContentRepository(context);
  const [posts, tags] = await Promise.all([
    repository.listPublished("blog", { tag: activeTag || undefined }),
    repository.listTags({ publishedOnly: true, type: "blog" }),
  ]);
  return { activeTag, posts: posts.map(summarizePost), tags };
}

const tagPath = (tag?: string) => tagFilterPath("/blog", { tag });

export default function Blog({ loaderData }: Route.ComponentProps) {
  const { activeTag, posts, tags } = loaderData;

  return (
    <Container>
      <PageTitle>Writing</PageTitle>
      <TagFilter
        activeTag={activeTag}
        className="mt-4"
        label="Filter posts by tag"
        tagPath={tagPath}
        tags={tags}
      />
      {posts.length ? (
        <div className="mt-10">
          <BlogList posts={posts} tagPath={tagPath} />
        </div>
      ) : (
        <p className="text-muted-foreground mt-10">
          No posts with this tag.{" "}
          <Link
            to="/blog"
            className="text-link decoration-link/30 hover:decoration-link underline underline-offset-4"
          >
            Show all posts
          </Link>
        </p>
      )}
    </Container>
  );
}
