import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password.js";

describe("password", () => {
  it("hashes a password to something other than the plaintext", async () => {
    const hash = await hashPassword("secret123");
    expect(hash).not.toBe("secret123");
    expect(hash.length).toBeGreaterThan(20);
  });

  it("verifies a correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("secret123");
    expect(await verifyPassword(hash, "secret123")).toBe(true);
    expect(await verifyPassword(hash, "not-the-password")).toBe(false);
  });
});
