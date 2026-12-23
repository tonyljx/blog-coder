import { Link } from "react-router";
import { mapSize } from "~/lib/content/post-map";
import type { PostSummary } from "~/lib/content/post-summary";
import { PostDate } from "./post-date";
import { PostMap } from "./post-map";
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
  const longest = Math.max(1, ...posts.map((post) => mapSize(post.segments)));

  return (
    <ul className={tagPath ? "flex flex-col gap-9" : "flex flex-col gap-5"}>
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
            <PostMap
              className={tagPath ? "mt-3" : "mt-1.5"}
              scale={mapSize(post.segments) / longest}
              segments={post.segments}
            />
          </Link>
          {tagPath ? (
            <TagList className="mt-2" tagPath={tagPath} tags={post.tags} />
          ) : null}
        </Row>
      ))}
    </ul>
  );
};
