import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("merges conditional classes", () => {
    expect(cn("px-2", false && "hidden", "text-sm")).toBe("px-2 text-sm");
  });

  it("resolves conflicting tailwind utilities with the later value", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
