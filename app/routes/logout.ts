import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import {
  adminNoStoreHeaders,
  requireSameOrigin,
} from "~/lib/auth/admin-auth.server";
import { endGoogleSession } from "~/lib/auth/google-auth.server";

export function loader() {
  return redirect("/login");
}

export async function action({ context, request }: Route.ActionArgs) {
  requireSameOrigin(request);
  const headers = new Headers(adminNoStoreHeaders);
  for (const cookie of await endGoogleSession(request, context.cloudflare.env)) {
    headers.append("Set-Cookie", cookie);
  }
  return redirect("/login", { headers });
}
