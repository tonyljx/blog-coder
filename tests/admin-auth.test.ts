import {
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
} from "jose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  requireAdmin,
  requireSameOrigin,
} from "../app/lib/auth/admin-auth.server";

const audience = "test-access-audience";
const teamDomain = "https://test-team.cloudflareaccess.com";
let privateKey: CryptoKey;

async function tokenFor(email: string) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "RS256", kid: "test-key" })
    .setIssuer(teamDomain)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
}

async function expectResponseStatus(promise: Promise<unknown>, status: number) {
  try {
    await promise;
    throw new Error("Expected request to be rejected.");
  } catch (error) {
    expect(error).toBeInstanceOf(Response);
    expect((error as Response).status).toBe(status);
  }
}

beforeAll(async () => {
  const keys = await generateKeyPair("RS256");
  privateKey = keys.privateKey;
  const publicJwk = await exportJWK(keys.publicKey);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        keys: [{ ...publicJwk, alg: "RS256", kid: "test-key", use: "sig" }],
      }),
    ),
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("admin authentication", () => {
  it("allows an explicit bypass only on a local hostname", async () => {
    const identity = await requireAdmin(
      new Request("http://127.0.0.1:5173/admin"),
      {
        ADMIN_DEV_BYPASS: "true",
        ADMIN_EMAIL: "Owner@Example.com",
      } as unknown as Cloudflare.Env,
    );

    expect(identity).toEqual({
      email: "owner@example.com",
      isLocalBypass: true,
    });
  });

  it("does not honor the local bypass on a production hostname", async () => {
    await expectResponseStatus(
      requireAdmin(
        new Request("https://blog.example.com/admin"),
        {
          ADMIN_DEV_BYPASS: "true",
          ADMIN_EMAIL: "owner@example.com",
        } as unknown as Cloudflare.Env,
      ),
      503,
    );
  });

  it("accepts a signed Access JWT for the exact administrator email", async () => {
    const token = await tokenFor("owner@example.com");
    const identity = await requireAdmin(
      new Request("https://blog.example.com/admin", {
        headers: { "Cf-Access-Jwt-Assertion": token },
      }),
      {
        ADMIN_EMAIL: "owner@example.com",
        CF_ACCESS_AUD: audience,
        CF_ACCESS_TEAM_DOMAIN: teamDomain,
      } as unknown as Cloudflare.Env,
    );

    expect(identity).toEqual({
      email: "owner@example.com",
      isLocalBypass: false,
    });
  });

  it("rejects a valid Access JWT for another email", async () => {
    const token = await tokenFor("someone-else@example.com");
    await expectResponseStatus(
      requireAdmin(
        new Request("https://blog.example.com/admin", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        {
          ADMIN_EMAIL: "owner@example.com",
          CF_ACCESS_AUD: audience,
          CF_ACCESS_TEAM_DOMAIN: teamDomain,
        } as unknown as Cloudflare.Env,
      ),
      403,
    );
  });

  it("rejects cross-origin mutations", () => {
    expect(() =>
      requireSameOrigin(
        new Request("https://blog.example.com/admin/content/new", {
          headers: { Origin: "https://attacker.example" },
          method: "POST",
        }),
      ),
    ).toThrow(Response);
  });
});
