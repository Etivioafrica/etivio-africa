import { describe, expect, it } from "vitest";
import { parseVideo } from "@/lib/video-link";

describe("parseVideo", () => {
  it("embeds YouTube and Vimeo links", () => {
    expect(parseVideo("https://www.youtube.com/watch?v=abcdefghijk")).toMatchObject({ kind: "embed", site: "YouTube" });
    expect(parseVideo("https://vimeo.com/123456789")).toMatchObject({ kind: "embed", site: "Vimeo" });
  });
  it("accepts a direct video file", () => {
    expect(parseVideo("https://cdn.test/replay.mp4")).toMatchObject({ kind: "file" });
  });
  it("refuses anything else", () => {
    expect(parseVideo("https://example.com/page")).toBeNull();
    expect(parseVideo("javascript:alert(1)")).toBeNull();
    expect(parseVideo("")).toBeNull();
    expect(parseVideo(null)).toBeNull();
  });
});
