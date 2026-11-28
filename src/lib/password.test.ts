import { describe, expect, it } from "vitest";
import {
  DUMMY_HASH,
  generateResetCode,
  hashPassword,
  hashResetCode,
  normalizeResetCode,
  resetCodeMatches,
  verifyPassword,
} from "./password";

describe("passwords", () => {
  it("hashes and verifies", async () => {
    const h = await hashPassword("correct horse battery");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("wrong password", h)).toBe(false);
  });
  it("uses a random salt", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
  it("rejects missing or malformed hashes", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
    expect(await verifyPassword("x", DUMMY_HASH)).toBe(false);
  });
});

describe("reset codes", () => {
  it("has the XXXX-XXXX shape without confusing characters", () => {
    for (let i = 0; i < 50; i++) {
      const c = generateResetCode();
      expect(c).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    }
  });
  it("matches regardless of case, spaces and dashes", () => {
    const h = hashResetCode("K7QM-9XDA");
    expect(resetCodeMatches("k7qm 9xda", h)).toBe(true);
    expect(resetCodeMatches("K7QM9XDA", h)).toBe(true);
    expect(resetCodeMatches("K7QM-9XDB", h)).toBe(false);
    expect(resetCodeMatches("K7QM-9XDA", null)).toBe(false);
    expect(normalizeResetCode(" ab-cd ")).toBe("ABCD");
  });
});
