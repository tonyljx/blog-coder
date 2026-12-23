import type { Route } from "./+types/google-callback";
import { handleGoogleCallback } from "~/lib/auth/google-auth.server";

/** Google sends the owner back here. The path is Better Auth's default. */
export function loader({ context, request }: Route.LoaderArgs) {
  return handleGoogleCallback(request, context.cloudflare.env);
}
