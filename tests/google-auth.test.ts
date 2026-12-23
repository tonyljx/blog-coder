import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requireAdmin } from "../app/lib/auth/admin-auth.server";
import { loginPath, safeAdminPath } from "../app/lib/auth/admin-paths";
import {
  endGoogleSession,
  handleGoogleCallback,
  startGoogleSignIn,
} from "../app/lib/auth/google-auth.server";

const origin = "https://blog.example.com";
const env = {
  ADMIN_EMAIL: "Owner@Example.com",
  BETTER_AUTH_SECRET: "test-secret-that-is-long-enough-for-better-auth",
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
} as unknown as Cloudflare.Env;

let googleUser = { email: "owner@example.com", email_verified: true };

function cookieHeader(cookies: string[]) {
  return cookies
    .map((cookie) => cookie.split(";")[0])
    .filter((pair) => !pair.endsWith("="))
    .join("; ");
}

function adminRequest(cookies: string[], path = "/admin") {
  return new Request(`${origin}${path}`, {
    headers: { Cookie: cookieHeader(cookies) },
  });
}

async function signIn(next = "/admin") {
  const start = await startGoogleSignIn(
    new Request(`${origin}/login`, { method: "POST" }),
    env,
    next,
  );
  const state = new URL(start.url).searchParams.get("state");
  const response = await handleGoogleCallback(
    new Request(
      `${origin}/api/auth/callback/google?code=test-code&state=${state}`,
      { headers: { Cookie: cookieHeader(start.cookies) } },
    ),
    env,
  );
  return { response, start };
}

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(Response);
    return error as Response;
  }
  throw new Error("Expected request to be rejected.");
}

beforeEach(() => {
  googleUser = { email: "owner@example.com", email_verified: true };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url !== "https://oauth2.googleapis.com/token") {
        throw new Error(`Unexpected request to ${url}`);
      }
      const idToken = await new SignJWT({ ...googleUser, name: "Test" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("google-user-1")
        .setIssuer("https://accounts.google.com")
        .setAudience("client-id")
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(new TextEncoder().encode("only-decoded-never-verified-here"));
      return Response.json({
        access_token: "google-access-token",
        expires_in: 3600,
        id_token: idToken,
        scope: "openid email profile",
        token_type: "Bearer",
      });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Google sign-in", () => {
  it("sends the browser to Google with this site's callback", async () => {
    const { start } = await signIn();
    const url = new URL(start.url);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("redirect_uri")).toBe(
      `${origin}/api/auth/callback/google`,
    );
  });

  it("asks Google for the identity only", async () => {
    const { searchParams } = new URL((await signIn()).start.url);
    expect(searchParams.get("scope")).toBe("email profile openid");
    expect(searchParams.has("include_granted_scopes")).toBe(false);
  });

  it("lets the owner in and returns to the requested page", async () => {
    const { response } = await signIn("/admin/content/new?type=blog");
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(
      "/admin/content/new?type=blog",
    );

    const cookies = response.headers.getSetCookie();
    for (const cookie of cookies) {
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("Secure");
      expect(cookie).toContain("SameSite=Lax");
    }
    await expect(requireAdmin(adminRequest(cookies), env)).resolves.toEqual({
      email: "owner@example.com",
      method: "google",
    });
  });

  it("gives another Google account no session", async () => {
    googleUser = { email: "someone@example.com", email_verified: true };
    const { response } = await signIn("/admin/home");
    const location = new URL(response.headers.get("Location")!, origin);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("error")).toBe("not_owner");
    expect(location.searchParams.get("next")).toBe("/admin/home");

    const cookies = response.headers.getSetCookie();
    expect(cookies.join()).not.toContain("session_token");
    const denied = await rejection(requireAdmin(adminRequest(cookies), env));
    expect(denied.headers.get("Location")).toBe("/login");
  });

  it("rejects the owner's address when Google has not verified it", async () => {
    googleUser = { email: "owner@example.com", email_verified: false };
    const { response } = await signIn();
    expect(response.headers.get("Location")).toContain("error=not_owner");
  });

  it("rejects a callback this browser did not start", async () => {
    const { start } = await signIn();
    const state = new URL(start.url).searchParams.get("state");
    const response = await handleGoogleCallback(
      new Request(
        `${origin}/api/auth/callback/google?code=test-code&state=${state}`,
      ),
      env,
    );
    expect(response.headers.get("Location")).toMatch(/^\/login\?.*error=/);
    expect(response.headers.getSetCookie().join()).not.toContain(
      "session_token",
    );
  });

  it("stops accepting a session after ADMIN_EMAIL or the secret changes", async () => {
    const cookies = (await signIn()).response.headers.getSetCookie();
    for (const change of [
      { ADMIN_EMAIL: "new-owner@example.com" },
      { BETTER_AUTH_SECRET: "another-secret-that-is-long-enough-to-use" },
    ]) {
      const denied = await rejection(
        requireAdmin(adminRequest(cookies), { ...env, ...change }),
      );
      expect(denied.status).toBe(302);
    }
  });

  it("keeps the session for 30 days", async () => {
    const cookies = (await signIn()).response.headers.getSetCookie();
    const day = 24 * 60 * 60 * 1000;
    vi.useFakeTimers({ now: Date.now() + 29 * day, toFake: ["Date"] });
    await expect(
      requireAdmin(adminRequest(cookies), env),
    ).resolves.toMatchObject({ method: "google" });

    vi.setSystemTime(Date.now() + 2 * day);
    await rejection(requireAdmin(adminRequest(cookies), env));
  });

  it("clears the session cookies on sign-out", async () => {
    const cookies = (await signIn()).response.headers.getSetCookie();
    const cleared = await endGoogleSession(adminRequest(cookies), env);
    expect(cleared.some((c) => /session_token=;.*Max-Age=0/i.test(c))).toBe(true);
    expect(cleared.some((c) => /session_data=;.*Max-Age=0/i.test(c))).toBe(true);
  });

  it("sends signed-out visitors to the login page", async () => {
    const denied = await rejection(
      requireAdmin(new Request(`${origin}/admin/home`), env),
    );
    expect(denied.status).toBe(302);
    expect(denied.headers.get("Location")).toBe("/login?next=%2Fadmin%2Fhome");
  });
});

describe("login redirects", () => {
  it("only returns to pages under /admin", () => {
    expect(safeAdminPath("/admin/home?saved=1")).toBe("/admin/home?saved=1");
    for (const value of [
      null,
      "",
      "/",
      "/administrator",
      "/admin/../blog",
      "//evil.example/admin",
      "/\\evil.example/admin",
      "https://evil.example/admin",
      "javascript:alert(1)",
    ]) {
      expect(safeAdminPath(value)).toBe("/admin");
    }
  });

  it("leaves the default destination out of the login address", () => {
    expect(loginPath("/admin")).toBe("/login");
  });
});
