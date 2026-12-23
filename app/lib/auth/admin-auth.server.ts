import { createRemoteJWKSet, decodeJwt, jwtVerify } from "jose";

type AdminEnvironment = Cloudflare.Env & {
  ADMIN_DEV_BYPASS?: string;
  ADMIN_EMAIL?: string;
  CF_ACCESS_AUD?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
};

export type AdminIdentity = {
  email: string;
  isLocalBypass: boolean;
};

const jwksByTeamDomain = new Map<
  string,
  ReturnType<typeof createRemoteJWKSet>
>();

function isLocalHostname(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

function normalizeTeamDomain(value: string) {
  const candidate = value.includes("://") ? value : `https://${value}`;
  return new URL(candidate).origin;
}

function forbidden(message: string, status = 403): never {
  throw new Response(message, {
    status,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
  });
}

function audienceMatches(value: unknown, expected: string) {
  if (typeof value === "string") return value === expected;
  return Array.isArray(value) && value.includes(expected);
}

function logInvalidAccessToken(
  error: unknown,
  token: string,
  expected: { audience: string; email: string; issuer: string },
) {
  let claims: ReturnType<typeof decodeJwt> | undefined;
  try {
    claims = decodeJwt(token);
  } catch {
    // The diagnostic below is intentionally limited to booleans and error codes.
  }

  console.warn(
    JSON.stringify({
      event: "admin_auth_rejected",
      reason: "invalid_access_token",
      errorCode:
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "unknown",
      audienceMatches: audienceMatches(claims?.aud, expected.audience),
      emailMatches:
        typeof claims?.email === "string" &&
        claims.email.trim().toLocaleLowerCase("en-US") === expected.email,
      emailPresent: typeof claims?.email === "string",
      issuerMatches: claims?.iss === expected.issuer,
    }),
  );
}

export async function requireAdmin(
  request: Request,
  rawEnv: Cloudflare.Env,
): Promise<AdminIdentity> {
  const env = rawEnv as AdminEnvironment;
  const url = new URL(request.url);

  if (env.ADMIN_DEV_BYPASS === "true" && isLocalHostname(url.hostname)) {
    return {
      email: env.ADMIN_EMAIL?.trim().toLocaleLowerCase("en-US") || "local-admin",
      isLocalBypass: true,
    };
  }

  const configuredEmail = env.ADMIN_EMAIL?.trim().toLocaleLowerCase("en-US");
  const audience = env.CF_ACCESS_AUD?.trim();
  const teamDomainValue = env.CF_ACCESS_TEAM_DOMAIN?.trim();

  if (!configuredEmail || !audience || !teamDomainValue) {
    forbidden("Admin authentication is not configured.", 503);
  }

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) forbidden("Cloudflare Access token is required.");

  let teamDomain: string;
  try {
    teamDomain = normalizeTeamDomain(teamDomainValue);
  } catch {
    forbidden("Cloudflare Access team domain is invalid.", 503);
  }

  let jwks = jwksByTeamDomain.get(teamDomain);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    jwksByTeamDomain.set(teamDomain, jwks);
  }

  try {
    const { payload } = await jwtVerify(token, jwks, {
      audience,
      issuer: teamDomain,
    });
    const email =
      typeof payload.email === "string"
        ? payload.email.trim().toLocaleLowerCase("en-US")
        : "";

    if (!email || email !== configuredEmail) {
      console.warn(
        JSON.stringify({
          event: "admin_auth_rejected",
          reason: "email_mismatch",
          emailPresent: Boolean(email),
        }),
      );
      forbidden("This identity is not allowed to administer the site.");
    }

    return { email, isLocalBypass: false };
  } catch (error) {
    if (error instanceof Response) throw error;
    logInvalidAccessToken(error, token, {
      audience,
      email: configuredEmail,
      issuer: teamDomain,
    });
    forbidden("Cloudflare Access token is invalid.");
  }
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) {
    forbidden("Cross-origin admin mutation rejected.");
  }
}

export const adminNoStoreHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};
