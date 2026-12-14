import { afterEach, describe, expect, it, vi } from "vitest";
import { playlistIdOf, readPlaylist } from "@/lib/youtube-playlist";

describe("playlistIdOf", () => {
  it("reads playlist links, video links with a list, and bare ids", () => {
    expect(playlistIdOf("https://www.youtube.com/playlist?list=PLHpY4zqrTG3sAbCdEf")).toBe("PLHpY4zqrTG3sAbCdEf");
    expect(playlistIdOf("https://youtu.be/abcdefghijk?list=PLZ9KEqLdrPwMxyz12")).toBe("PLZ9KEqLdrPwMxyz12");
    expect(playlistIdOf("PLZ9KEqLdrPwMxyz12")).toBe("PLZ9KEqLdrPwMxyz12");
    expect(playlistIdOf("https://www.youtube.com/watch?v=abcdefghijk")).toBeNull();
    expect(playlistIdOf("hello")).toBeNull();
  });
});

describe("readPlaylist", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("turns the playlist into lessons in order, skipping private, deleted and repeated videos", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "k");
    const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    const fetchMock = vi.fn((url: string) => {
      if (url.includes("/playlists?")) return json({ items: [{ snippet: { title: "Canva tutorial" } }] });
      if (url.includes("/playlistItems?") && !url.includes("pageToken"))
        return json({
          nextPageToken: "p2",
          items: [
            { snippet: { title: "PART 1", resourceId: { videoId: "aaaaaaaaaaa" } }, status: { privacyStatus: "public" } },
            { snippet: { title: "Private video", resourceId: { videoId: "bbbbbbbbbbb" } }, status: { privacyStatus: "private" } },
          ],
        });
      if (url.includes("/playlistItems?"))
        return json({
          items: [
            { snippet: { title: "PART 2", resourceId: { videoId: "ccccccccccc" } }, status: { privacyStatus: "unlisted" } },
            { snippet: { title: "PART 1 again", resourceId: { videoId: "aaaaaaaaaaa" } }, status: { privacyStatus: "public" } },
          ],
        });
      return json({ items: [{ id: "aaaaaaaaaaa", contentDetails: { duration: "PT1H2M3S" } }, { id: "ccccccccccc", contentDetails: { duration: "PT45S" } }] });
    });
    vi.stubGlobal("fetch", fetchMock);
    const p = await readPlaylist("https://www.youtube.com/playlist?list=PLHpY4zqrTG3sAbCdEf");
    expect(p).toEqual({
      title: "Canva tutorial",
      skipped: 2,
      videos: [
        { title: "PART 1", url: "https://youtu.be/aaaaaaaaaaa", seconds: 3723 },
        { title: "PART 2", url: "https://youtu.be/ccccccccccc", seconds: 45 },
      ],
    });
  });

  it("explains a missing key and a private or wrong playlist", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "");
    await expect(readPlaylist("PLHpY4zqrTG3sAbCdEf")).rejects.toThrow(/YOUTUBE_API_KEY is missing/);
    vi.stubEnv("YOUTUBE_API_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({ items: [] }), { status: 200 }))));
    await expect(readPlaylist("PLHpY4zqrTG3sAbCdEf")).rejects.toThrow(/wasn't found/);
  });
});
