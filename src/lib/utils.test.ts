import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration } from "./utils";

describe("utils", () => {
  it("formats byte sizes consistently", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KiB");
    expect(formatBytes(1.5 * 1024 ** 2)).toBe("1.5 MiB");
  });

  it("formats audio durations in mm:ss", () => {
    expect(formatDuration(-2)).toBe("0:00");
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65.8)).toBe("1:05");
    expect(formatDuration(600)).toBe("10:00");
  });
});
