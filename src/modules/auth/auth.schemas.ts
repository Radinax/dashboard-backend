import { z } from "zod";

// These are the wire contracts. The frontend template mirrors them in its own
// api-client (separate repos), so keep names/shapes stable across both.
export const registerInput = z.object({
  name: z.string().min(1).max(80),
  email: z.email(),
  password: z.string().min(8).max(200),
});

export const loginInput = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const publicUser = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  createdAt: z.string(),
});

/** Login/register/refresh all resolve to this: who you are + a fresh access token. */
export const session = z.object({
  user: publicUser,
  accessToken: z.string(),
});

export type RegisterInput = z.infer<typeof registerInput>;
export type LoginInput = z.infer<typeof loginInput>;
export type PublicUser = z.infer<typeof publicUser>;
