import { describe, expect, it } from "vitest";
import { looksPasted } from "./integrity";

describe("looksPasted", () => {
  it("ignores small edits", () => {
    expect(looksPasted(150, 0.5)).toBe(false);
  });
  it("flags a big block appearing within seconds", () => {
    expect(looksPasted(400, 2)).toBe(true);
  });
  it("still flags a big block after a long idle pause (idle time is capped)", () => {
    expect(looksPasted(400, 300)).toBe(true);
    expect(looksPasted(400, 3600)).toBe(true);
  });
  it("allows realistic continuous typing", () => {
    expect(looksPasted(250, 60)).toBe(false); // ~4 chars/s for a full minute
    expect(looksPasted(220, 45)).toBe(false);
  });
});
