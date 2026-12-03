import { describe, it, expect } from "vitest";
import thinkingLottie from "../thinking-lottie.json";
import { orchestraApi } from "../api";

describe("ORCHESTRA Studio Frontend Assets", () => {
  it("embeds the valid Lottie thinking animation JSON", () => {
    expect(thinkingLottie.v).toBe("5.12.1");
    expect(thinkingLottie.layers.length).toBeGreaterThan(0);
  });

  it("generates valid ZIP export URLs", () => {
    expect(orchestraApi.exportZipUrl("proj-123")).toContain("/api/projects/proj-123/export");
  });
});
