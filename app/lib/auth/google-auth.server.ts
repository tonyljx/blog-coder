import { betterAuth } from "better-auth/minimal";
import { loginPath, safeAdminPath } from "~/lib/auth/admin-paths";

type GoogleAuthEnvironment = {
  ADMIN_EMAIL?: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
};

type GoogleAuthConfig = {
  adminEmail: string;
  clientId: string;
  clientSecret: string;
  secret: string;
};

/** Same length the previous Cloudflare Access session had. */
const SESSION_SECONDS = 60 * 60 * 24 * 30;

/** Shown on `/login` when the Google account is not the owner's. */
export const NOT_OWNER_ERROR = "not_owner";

export function normalizeEmail(value: string | undefined) {
  return value?.trim().toLocaleLowerCase("en-US") ?? "";
}

function readConfig(rawEnv: Cloudflare.Env): GoogleAuthConfig | null {
  const env = rawEnv as unknown as GoogleAuthEnvironment;
  const config = {
    adminEmail: normalizeEmail(env.ADMIN_EMAIL),
    clientId: env.GOOGLE_CLIENT_ID?.trim() ?? "",
    clientSecret: env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
    secret: env.BETTER_AUTH_SECRET?.trim() ?? "",
  };
  return Object.values(config).every(Boolean) ? config : null;
}

export function isGoogleAuthConfigured(env: Cloudflare.Env) {
  return readConfig(env) !== null;
}

/**
 * Better Auth without a database: there is one administrator, so the whole
 * session lives in an encrypted, HTTP-only cookie and no user table is needed.
 * Changing BETTER_AUTH_SECRET signs every browser out.
 */
function createGoogleAuth(request: Request, config: GoogleAuthConfig) {
  return betterAuth({
    baseURL: new URL(request.url).origin,
    secret: config.secret,
    socialProviders: {
      google: {
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        // The OAuth client is shared with other projects. Ask for the email
        // only, not for whatever those projects were granted before.
        includeGrantedScopes: false,
        prompt: "select_account",
      },
    },
    user: {
      // Runs before a session is created, so other accounts never get a cookie.
      validateUserInfo: ({ user }) => {
        if (user.emailVerified && normalizeEmail(user.email) === config.adminEmail) {
          return;
        }
        console.warn(
          JSON.stringify({
            event: "admin_auth_rejected",
            reason: "google_account_not_owner",
          }),
        );
        return { error: NOT_OWNER_ERROR };
      },
    },
    session: {
      expiresIn: SESSION_SECONDS,
      cookieCache: {
        enabled: true,
        maxAge: SESSION_SECONDS,
        refreshCache: false,
        strategy: "jwe",
      },
    },
    // Google's tokens are only needed during the callback.
    account: { storeAccountCookie: false },
    advanced: {
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    onAPIError: { errorURL: "/login" },
  });
}

/** The signed-in owner's email, or null when there is no valid session. */
export async function getGoogleAdminEmail(
  request: Request,
  env: Cloudflare.Env,
) {
  const config = readConfig(env);
  if (!config || !request.headers.has("Cookie")) return null;

  const session = await createGoogleAuth(request, config).api.getSession({
    headers: request.headers,
  });
  // Checked again on every request, so changing ADMIN_EMAIL takes effect now.
  if (!session?.user.emailVerified) return null;
  const email = normalizeEmail(session.user.email);
  return email === config.adminEmail ? email : null;
}

function requireConfig(env: Cloudflare.Env) {
  const config = readConfig(env);
  if (!config) {
    throw new Response("Google sign-in is not configured.", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
    });
  }
  return config;
}

/** Starts the OAuth flow. Returns Google's URL and the state cookie to set. */
export async function startGoogleSignIn(
  request: Request,
  env: Cloudflare.Env,
  next: string,
) {
  const auth = createGoogleAuth(request, requireConfig(env));
  const { headers, response } = await auth.api.signInSocial({
    body: {
      callbackURL: safeAdminPath(next),
      errorCallbackURL: loginPath(next),
      provider: "google",
    },
    headers: request.headers,
    returnHeaders: true,
  });
  if (!response.url) throw new Error("Better Auth returned no Google URL.");
  return { cookies: headers.getSetCookie(), url: response.url };
}

export function handleGoogleCallback(request: Request, env: Cloudflare.Env) {
  return createGoogleAuth(request, requireConfig(env)).handler(request);
}

/** Cookies that end the current session. */
export async function endGoogleSession(request: Request, env: Cloudflare.Env) {
  const config = readConfig(env);
  if (!config) return [];
  const { headers } = await createGoogleAuth(request, config).api.signOut({
    headers: request.headers,
    returnHeaders: true,
  });
  return headers.getSetCookie();
}
