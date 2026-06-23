import { createHash, randomBytes } from "node:crypto";
import { sign, verify } from "hono/jwt";
import { env } from "../../env.js";

const ACCESS_TTL_SECONDS = 15 * 60; // short-lived access token
export const REFRESH_TTL_DAYS = 7; // long-lived rotating refresh token

export interface AccessPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

/** Sign a short-lived access JWT for the given user. */
export async function signAccessToken(user: { id: string; email: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    { sub: user.id, email: user.email, iat: now, exp: now + ACCESS_TTL_SECONDS },
    env.JWT_SECRET,
    "HS256",
  );
}

export async function verifyAccessToken(token: string): Promise<AccessPayload> {
  return (await verify(token, env.JWT_SECRET, "HS256")) as unknown as AccessPayload;
}

/** A fresh opaque refresh token. We persist only its SHA-256 hash. */
export function createRefreshToken() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + REFRESH_TTL_DAYS * 86_400_000),
  };
}

export const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex");
