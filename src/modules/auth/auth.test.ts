import { describe, expect, it } from "vitest";
import { app, authHeader, readJson, registerUser } from "../../test/helpers.js";

const json = (body: object) => ({
  method: "POST" as const,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("auth routes", () => {
  it("registers a user → 201 with a session and an httpOnly refresh cookie", async () => {
    const { res, data, refreshCookie } = await registerUser();
    expect(res.status).toBe(201);
    expect(data.user.email).toContain("@");
    expect(typeof data.accessToken).toBe("string");
    expect(refreshCookie).toContain("refresh_token=");
    expect(refreshCookie).toContain("HttpOnly");
  });

  it("rejects a duplicate email → 409 EMAIL_TAKEN", async () => {
    const { email } = await registerUser();
    const res = await app.request(
      "/api/auth/register",
      json({ name: "Dup", email, password: "password123" }),
    );
    expect(res.status).toBe(409);
    expect((await readJson<{ code: string }>(res)).code).toBe("EMAIL_TAKEN");
  });

  it("rejects an invalid registration body → 400", async () => {
    const res = await app.request(
      "/api/auth/register",
      json({ name: "", email: "not-an-email", password: "short" }),
    );
    expect(res.status).toBe(400);
  });

  it("logs in with correct credentials → 200 with a fresh token", async () => {
    const { email, password } = await registerUser();
    const res = await app.request("/api/auth/login", json({ email, password }));
    expect(res.status).toBe(200);
    expect(typeof (await readJson<{ accessToken: string }>(res)).accessToken).toBe("string");
  });

  it("rejects a wrong password → 401 INVALID_CREDENTIALS", async () => {
    const { email } = await registerUser();
    const res = await app.request("/api/auth/login", json({ email, password: "wrong-password" }));
    expect(res.status).toBe(401);
    expect((await readJson<{ code: string }>(res)).code).toBe("INVALID_CREDENTIALS");
  });

  it("returns the current user from /me with a Bearer token", async () => {
    const { token, user } = await registerUser();
    const res = await app.request("/api/auth/me", { headers: authHeader(token) });
    expect(res.status).toBe(200);
    expect((await readJson<{ user: { id: string } }>(res)).user.id).toBe(user.id);
  });

  it("rejects /me without a token → 401 UNAUTHENTICATED", async () => {
    const res = await app.request("/api/auth/me");
    expect(res.status).toBe(401);
    expect((await readJson<{ code: string }>(res)).code).toBe("UNAUTHENTICATED");
  });

  it("rejects /me with a garbage token → 401 UNAUTHENTICATED", async () => {
    const res = await app.request("/api/auth/me", { headers: authHeader("not.a.jwt") });
    expect(res.status).toBe(401);
    expect((await readJson<{ code: string }>(res)).code).toBe("UNAUTHENTICATED");
  });

  it("rotates the refresh cookie → 200 with a new token", async () => {
    const { refreshCookie } = await registerUser();
    const cookie = refreshCookie.split(";")[0]; // "refresh_token=<value>"
    const res = await app.request("/api/auth/refresh", { method: "POST", headers: { cookie } });
    expect(res.status).toBe(200);
    expect(typeof (await readJson<{ accessToken: string }>(res)).accessToken).toBe("string");
  });

  it("invalidates the old refresh token after rotation (reuse → 401)", async () => {
    const { refreshCookie } = await registerUser();
    const cookie = refreshCookie.split(";")[0];
    const first = await app.request("/api/auth/refresh", { method: "POST", headers: { cookie } });
    expect(first.status).toBe(200);
    // Re-using the now-rotated cookie must fail.
    const reuse = await app.request("/api/auth/refresh", { method: "POST", headers: { cookie } });
    expect(reuse.status).toBe(401);
  });

  it("rejects refresh with no cookie → 401", async () => {
    const res = await app.request("/api/auth/refresh", { method: "POST" });
    expect(res.status).toBe(401);
  });

  it("logout revokes the refresh token so it can't rotate again", async () => {
    const { refreshCookie } = await registerUser();
    const cookie = refreshCookie.split(";")[0];
    const out = await app.request("/api/auth/logout", { method: "POST", headers: { cookie } });
    expect(out.status).toBe(200);
    const after = await app.request("/api/auth/refresh", { method: "POST", headers: { cookie } });
    expect(after.status).toBe(401);
  });
});
