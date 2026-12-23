import { Link } from "react-router";
import type { PostSummary } from "~/lib/content/post-summary";
import { PostDate } from "./post-date";
import { Row } from "./row";
import { TagList } from "./tags";

export const BlogList = ({
  posts,
  tagPath,
}: {
  posts: PostSummary[];
  /** Adds each post's summary and tags. */
  tagPath?: (tag: string) => string;
}) => {
  return (
    <ul className={tagPath ? "flex flex-col gap-9" : "flex flex-col gap-4"}>
      {posts.map((post) => (
        <Row key={post.slug} label={<PostDate value={post.publishedAt} />}>
          <Link to={`/blog/${post.slug}`} viewTransition className="group block">
            <span className="group-hover:text-link block font-medium text-pretty transition-colors">
              {post.title}
            </span>
            {tagPath && post.summary ? (
              <span className="text-muted-foreground mt-1 block text-[0.9375rem] leading-6 text-pretty">
                {post.summary}
              </span>
            ) : null}
          </Link>
          {tagPath ? (
            <TagList className="mt-2.5" tagPath={tagPath} tags={post.tags} />
          ) : null}
        </Row>
      ))}
    </ul>
  );
};
