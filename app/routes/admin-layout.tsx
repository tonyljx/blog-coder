import { Link, Outlet } from "react-router";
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

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  return (
    <div className="bg-muted/20 min-h-screen">
      <header className="border-border bg-background border-b">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4">
          <div className="flex items-baseline gap-4">
            <Link to="/admin" viewTransition className="text-foreground font-medium">
              Tony's publishing desk
            </Link>
            <span className="text-foreground/40 hidden font-mono text-xs sm:inline">
              {loaderData.identity.email}
            </span>
          </div>
          <Link
            to="/"
            viewTransition
            className="text-foreground/50 hover:text-foreground text-sm"
          >
            View site ↗
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
