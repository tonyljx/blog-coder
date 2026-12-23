import { Link } from "react-router";
import { BlogList } from "~/components/blog-list";
import Container from "~/components/container";
import { HomeIntro, HomeSections } from "~/components/home-content";
import { Section } from "~/components/row";
import { getContentRepository } from "~/lib/content/content-repository.server";
import { summarizePost } from "~/lib/content/post-summary";
import { getHomeRepository } from "~/lib/home/home-repository.server";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: "Tony Liang" },
  ...(loaderData?.home.description
    ? [{ name: "description", content: loaderData.home.description }]
    : []),
];

export async function loader({ context }: Route.LoaderArgs) {
  const [posts, { content: home }] = await Promise.all([
    getContentRepository(context).listPublished("blog", { limit: 5 }),
    getHomeRepository(context).getCurrent(),
  ]);
  return { home, posts: posts.map(summarizePost) };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { home, posts } = loaderData;

  return (
    <Container>
      <HomeIntro headline={home.headline} intro={home.intro} />
      <div className="mt-16 flex flex-col gap-16">
        <Section title="Writing">
          <BlogList posts={posts} />
          <div className="mt-6">
            <Link
              to="/blog"
              viewTransition
              className="text-link decoration-link/30 hover:decoration-link underline underline-offset-4 transition-colors"
            >
              All posts
            </Link>
          </div>
        </Section>
        <HomeSections sections={home.sections} />
      </div>
    </Container>
  );
}
