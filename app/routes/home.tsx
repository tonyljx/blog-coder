import { Link } from "react-router";
import { BlogList } from "~/components/blog-list";
import { Companies } from "~/components/companies";
import Container from "~/components/container";
import { Header } from "~/components/header";
import { Section } from "~/components/row";
import { Work } from "~/components/work";
import { WorkWithMe } from "~/components/work-with-me";
import { getContentRepository } from "~/lib/content/content-repository.server";
import { summarizePost } from "~/lib/content/post-summary";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: "Tony Liang" },
  {
    name: "description",
    content:
      "Engineer, backend developer who enjoys writing frontend and building interesting tools.",
  },
];

export async function loader({ context }: Route.LoaderArgs) {
  const posts = await getContentRepository(context).listPublished("blog", {
    limit: 5,
  });
  return { posts: posts.map(summarizePost) };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <Container>
      <Header />
      <div className="mt-16 flex flex-col gap-16">
        <Section title="Writing">
          <BlogList posts={loaderData.posts} />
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
        <Work />
        <Companies />
        <WorkWithMe />
      </div>
    </Container>
  );
}
