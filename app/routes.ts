import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("tweets", "routes/tweets.tsx"),
  route("inspiration", "routes/inspiration.tsx"),
  route("blog", "routes/blog.tsx"),
  route("blog/:slug", "routes/blog-detail.tsx"),
  // Flashcards is hidden for now. To bring it back, restore these two routes
  // and add it to `links` in components/navbar.tsx:
  //   route("flashcards", "routes/flashcards.tsx"),
  //   route("flashcards/:projectId", "routes/flashcards-review.tsx"),
  route("admin", "routes/admin-layout.tsx", [
    index("routes/admin-index.tsx"),
    route("content/new", "routes/admin-content-new.tsx"),
    route("content/:id/edit", "routes/admin-content-edit.tsx"),
  ]),
] satisfies RouteConfig;
