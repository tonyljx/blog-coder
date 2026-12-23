import { Form, Link, redirect } from "react-router";
import type { Route } from "./+types/login";
import {
  adminNoStoreHeaders,
  requireAdmin,
  requireSameOrigin,
} from "~/lib/auth/admin-auth.server";
import { safeAdminPath } from "~/lib/auth/admin-paths";
import {
  isGoogleAuthConfigured,
  NOT_OWNER_ERROR,
  startGoogleSignIn,
} from "~/lib/auth/google-auth.server";

export const meta: Route.MetaFunction = () => [
  { title: "Sign in – Tony Liang" },
  { name: "robots", content: "noindex,nofollow" },
];

export const headers = () => adminNoStoreHeaders;

function errorMessage(code: string | null) {
  if (!code) return null;
  if (code === NOT_OWNER_ERROR) {
    return "That Google account can't manage this site. Sign in with the owner's account.";
  }
  if (code === "access_denied") return "Google sign-in was cancelled.";
  return "Google sign-in didn't finish. Try again.";
}

async function isSignedIn(request: Request, env: Cloudflare.Env) {
  try {
    await requireAdmin(request, env);
    return true;
  } catch (error) {
    if (error instanceof Response) return false;
    throw error;
  }
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.cloudflare;
  const params = new URL(request.url).searchParams;
  const next = safeAdminPath(params.get("next"));
  if (await isSignedIn(request, env)) throw redirect(next);

  return {
    error: errorMessage(params.get("error")),
    isConfigured: isGoogleAuthConfigured(env),
    next,
  };
}

export async function action({ context, request }: Route.ActionArgs) {
  requireSameOrigin(request);
  const formData = await request.formData();
  const { cookies, url } = await startGoogleSignIn(
    request,
    context.cloudflare.env,
    String(formData.get("next") ?? ""),
  );
  const headers = new Headers(adminNoStoreHeaders);
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return redirect(url, { headers });
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

export default function Login({ loaderData }: Route.ComponentProps) {
  const { error, isConfigured, next } = loaderData;

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <img src="/favicon.svg" alt="" width={48} height={48} className="size-12" />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-muted-foreground mt-2">
          Only Tony can write and edit here.
        </p>

        {error ? (
          <p
            role="alert"
            className="border-destructive/30 bg-destructive/5 text-destructive mt-6 rounded-md border px-4 py-3 text-sm"
          >
            {error}
          </p>
        ) : null}

        {isConfigured ? (
          // A full page load, so the browser follows the redirect to Google.
          <Form method="post" action="/login" reloadDocument className="mt-6">
            <input type="hidden" name="next" value={next} />
            <button
              type="submit"
              className="border-input bg-background hover:bg-muted focus-visible:ring-foreground/20 flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-md border font-medium outline-none transition-colors focus-visible:ring-2"
            >
              <GoogleMark />
              Sign in with Google
            </button>
          </Form>
        ) : (
          <p className="bg-muted mt-6 rounded-md px-4 py-3 text-sm">
            Google sign-in isn't set up on this server yet.
          </p>
        )}

        <Link
          to="/"
          className="text-link decoration-link/30 hover:decoration-link mt-8 inline-block text-sm underline underline-offset-4 transition-colors"
        >
          Back to the site
        </Link>
      </div>
    </div>
  );
}
