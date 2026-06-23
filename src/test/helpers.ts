import { createApp } from "../app.js";

/** A single app instance per test file, backed by the file's in-memory DB. */
export const app = createApp();

export const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Read a JSON body with a caller-supplied shape (fetch types `json()` as `unknown`). */
export const readJson = async <T = unknown>(res: Response | Promise<Response>): Promise<T> =>
  (await (await res).json()) as T;

const jsonHeaders = { "content-type": "application/json" } as const;

/** Register a fresh user (unique email per call) and return its session + cookie. */
export async function registerUser(
  overrides: Partial<{ name: string; email: string; password: string }> = {},
) {
  const body = {
    name: "Test User",
    // Vary by call index-free randomness: a counter would need shared state, so
    // a per-call suffix keeps emails unique even within one test.
    email: `user-${cryptoSuffix()}@example.com`,
    password: "password123",
    ...overrides,
  };
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as {
    user: { id: string; email: string; name: string };
    accessToken: string;
  };
  return {
    res,
    data,
    token: data.accessToken,
    user: data.user,
    refreshCookie: res.headers.get("set-cookie") ?? "",
    email: body.email,
    password: body.password,
  };
}

/** Create a project as the given user. */
export async function createProject(
  token: string,
  body: Record<string, unknown>,
): Promise<{ res: Response; data: { id: string; name: string; status: string } }> {
  const res = await app.request("/api/projects", {
    method: "POST",
    headers: { ...authHeader(token), ...jsonHeaders },
    body: JSON.stringify(body),
  });
  return { res, data: (await res.json()) as { id: string; name: string; status: string } };
}

let n = 0;
/** Cheap unique suffix without Math.random (kept deterministic-ish across a run). */
function cryptoSuffix() {
  n += 1;
  return `${n}-${process.hrtime.bigint().toString(36)}`;
}
