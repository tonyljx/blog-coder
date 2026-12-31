import { requireAdmin } from "~/lib/auth/admin-auth.server";
import type { Route } from "./+types/admin-image";

function reject(message: string, status: number): never {
  throw new Response(message, {
    status,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
  });
}

function readSource(request: Request) {
  const value = new URL(request.url).searchParams.get("src") ?? "";
  if (!URL.canParse(value)) reject("The image address is invalid.", 400);

  const source = new URL(value);
  if (source.protocol !== "https:") reject("Only https images are allowed.", 400);
  return source;
}

/**
 * Serves a post image from this origin. The image host sends no CORS headers,
 * and a browser will not let a page export a canvas that contains such an image.
 */
export async function loader({ context, request }: Route.LoaderArgs) {
  await requireAdmin(request, context.cloudflare.env);
  const upstream = await fetch(readSource(request).href, {
    headers: { Accept: "image/*" },
  });
  const contentType = upstream.headers.get("Content-Type") ?? "";
  if (!upstream.ok) reject("The image could not be loaded.", 502);
  if (!contentType.startsWith("image/")) reject("This is not an image.", 415);

  return new Response(upstream.body, {
    headers: {
      "Cache-Control": "private, max-age=3600",
      // An SVG opened directly must not run scripts on the admin's origin.
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
