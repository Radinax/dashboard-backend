import { describe, expect, it } from "vitest";
import { createRefreshToken, signAccessToken, verifyAccessToken } from "./tokens.js";

describe("tokens", () => {
  it("signs and verifies an access token round-trip", async () => {
    const token = await signAccessToken({ id: "u1", email: "a@b.com" });
    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe("u1");
    expect(payload.email).toBe("a@b.com");
    expect(payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("rejects a malformed/tampered token", async () => {
    await expect(verifyAccessToken("not.a.jwt")).rejects.toBeTruthy();
  });

  it("creates a refresh token with a hash and a future expiry", () => {
    const r = createRefreshToken();
    expect(r.token).toHaveLength(43); // 32 random bytes, base64url
    expect(r.tokenHash).toMatch(/^[a-f0-9]{64}$/); // sha-256 hex
    expect(r.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});
