import { hash, verify } from "@node-rs/argon2";

// argon2id via @node-rs/argon2 — prebuilt native binaries (no node-gyp), modern
// memory-hard hashing. Defaults are sensible; tune cost params for your hardware.
export const hashPassword = (password: string): Promise<string> => hash(password);

export const verifyPassword = (passwordHash: string, password: string): Promise<boolean> =>
  verify(passwordHash, password);
