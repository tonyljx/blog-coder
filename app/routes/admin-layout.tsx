import { Form, Link, NavLink, Outlet } from "react-router";
import type { Route } from "./+types/admin-layout";
import {
  adminNoStoreHeaders,
  requireAdmin,
} from "~/lib/auth/admin-auth.server";

export const meta: Route.MetaFunction = () => [
  { title: "Admin – Tony Liang" },
  { name: "robots", content: "noindex,nofollow" },
];

export const headers = () => adminNoStoreHeaders;

export async function loader({ context, request }: Route.LoaderArgs) {
  const identity = await requireAdmin(request, context.cloudflare.env);
  return { identity };
}

function navLinkClassName({ isActive }: { isActive: boolean }) {
  return isActive
    ? "text-foreground font-medium"
    : "text-foreground/60 hover:text-foreground";
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const { identity } = loaderData;

  return (
    <div className="bg-muted/20 min-h-screen">
      <header className="border-border bg-background border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <Link to="/admin" viewTransition className="text-foreground font-medium">
              Tony's publishing desk
            </Link>
            <nav aria-label="Admin" className="flex gap-4 text-sm">
              <NavLink to="/admin" end viewTransition className={navLinkClassName}>
                Posts
              </NavLink>
              <NavLink to="/admin/home" viewTransition className={navLinkClassName}>
                Home page
              </NavLink>
            </nav>
          </div>
          <div className="text-foreground/60 flex items-center gap-4 text-sm">
            <span className="text-foreground/40 hidden font-mono text-xs md:inline">
              {identity.email}
            </span>
            <Link to="/" viewTransition className="hover:text-foreground">
              View site ↗
            </Link>
            {identity.method === "google" ? (
              <Form method="post" action="/logout" reloadDocument>
                <button type="submit" className="hover:text-foreground cursor-pointer">
                  Sign out
                </button>
              </Form>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
