import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { refreshTokens, users } from "../../db/schema.js";
import { hashPassword, verifyPassword } from "../../lib/auth/password.js";
import { createRefreshToken, sha256, signAccessToken } from "../../lib/auth/tokens.js";
import { httpError } from "../../lib/errors.js";
import type { LoginInput, PublicUser, RegisterInput } from "./auth.schemas.js";

type UserRow = typeof users.$inferSelect;

const toPublicUser = (u: UserRow): PublicUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
  createdAt: u.createdAt.toISOString(),
});

/** Mint an access token + a fresh persisted refresh token for a user. */
async function issueSession(user: UserRow) {
  const accessToken = await signAccessToken(user);
  const refresh = createRefreshToken();
  db.insert(refreshTokens)
    .values({ userId: user.id, tokenHash: refresh.tokenHash, expiresAt: refresh.expiresAt })
    .run();
  return {
    user: toPublicUser(user),
    accessToken,
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
  };
}

export async function registerUser(input: RegisterInput) {
  const existing = db.select().from(users).where(eq(users.email, input.email)).get();
  if (existing) throw httpError(409, "EMAIL_TAKEN", "An account with that email already exists");
  const passwordHash = await hashPassword(input.password);
  const user = db
    .insert(users)
    .values({ name: input.name, email: input.email, passwordHash })
    .returning()
    .get();
  return issueSession(user);
}

export async function loginUser(input: LoginInput) {
  const user = db.select().from(users).where(eq(users.email, input.email)).get();
  // Verify even on missing user is ideal to avoid timing leaks; kept simple here.
  if (!user || !(await verifyPassword(user.passwordHash, input.password))) {
    throw httpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  return issueSession(user);
}

/** Validate the refresh cookie, rotate it (delete + reissue), and mint a new session. */
export async function rotateRefreshToken(rawToken: string | undefined) {
  if (!rawToken) throw httpError(401, "NO_REFRESH_TOKEN", "Missing refresh token");
  const stored = db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, sha256(rawToken)))
    .get();
  if (!stored || stored.expiresAt.getTime() < Date.now()) {
    if (stored) db.delete(refreshTokens).where(eq(refreshTokens.id, stored.id)).run();
    throw httpError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired");
  }
  db.delete(refreshTokens).where(eq(refreshTokens.id, stored.id)).run(); // rotation
  const user = db.select().from(users).where(eq(users.id, stored.userId)).get();
  if (!user) throw httpError(401, "INVALID_REFRESH_TOKEN", "Account no longer exists");
  return issueSession(user);
}

export function revokeRefreshToken(rawToken: string | undefined) {
  if (rawToken) {
    db.delete(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(rawToken)))
      .run();
  }
}

export function getUserById(id: string): PublicUser {
  const user = db.select().from(users).where(eq(users.id, id)).get();
  if (!user) throw httpError(404, "USER_NOT_FOUND", "User not found");
  return toPublicUser(user);
}
