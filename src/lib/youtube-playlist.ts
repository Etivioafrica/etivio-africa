import "server-only";

// Reads a YouTube playlist through the YouTube Data API (YOUTUBE_API_KEY), for "Import a YouTube playlist" in the
// course editor. Each video becomes a lesson: its title and its link, in playlist order. Private, deleted and
// repeated videos are skipped. The API is free up to a daily quota; a 500-video playlist costs about 20 units.

const API = "https://www.googleapis.com/youtube/v3";
export const MAX_PLAYLIST_VIDEOS = 500;

export type PlaylistVideo = { title: string; url: string; seconds: number | null };
export type Playlist = { title: string; videos: PlaylistVideo[]; skipped: number };

// Accepts a playlist link (…/playlist?list=…, or a video link that carries &list=…) or the bare playlist id.
export function playlistIdOf(input: string): string | null {
  const s = input.trim();
  try {
    const list = new URL(s).searchParams.get("list");
    if (list && /^[\w-]{10,64}$/.test(list)) return list;
  } catch {}
  return /^(PL|UU|LL|FL|OL|RD)[\w-]{8,62}$/.test(s) ? s : null;
}

// "PT1H2M3S" -> 3723.
function isoSeconds(d: string | undefined): number | null {
  const m = d?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : null;
}

type ApiError = { error?: { message?: string; errors?: { reason?: string }[] } };

async function call<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = process.env.YOUTUBE_API_KEY;
  const res = await fetch(`${API}/${path}?${new URLSearchParams({ ...params, key: key ?? "" })}`, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) {
    const reason = json.error?.errors?.[0]?.reason;
    if (reason === "playlistNotFound" || res.status === 404) throw new Error("That playlist wasn't found. Check the link, and make sure the playlist is public or unlisted, not private.");
    if (reason === "quotaExceeded") throw new Error("YouTube's daily limit for imports has been reached. Try again tomorrow.");
    if (res.status === 400 || res.status === 403) throw new Error("The YouTube import isn't set up correctly (the API key was refused). Ask an admin to check YOUTUBE_API_KEY.");
    throw new Error("YouTube didn't respond. Try again in a moment.");
  }
  return json;
}

export async function readPlaylist(input: string): Promise<Playlist> {
  if (!process.env.YOUTUBE_API_KEY) throw new Error("The YouTube import isn't set up yet (YOUTUBE_API_KEY is missing). Ask an admin to add it.");
  const id = playlistIdOf(input);
  if (!id) throw new Error("Paste a YouTube playlist link. It has list= in it, like youtube.com/playlist?list=PL…");

  const meta = await call<{ items?: { snippet?: { title?: string } }[] }>("playlists", { part: "snippet", id });
  if (!meta.items?.length) throw new Error("That playlist wasn't found. Check the link, and make sure the playlist is public or unlisted, not private.");
  const title = meta.items[0].snippet?.title?.trim() || "Imported from YouTube";

  const ids: { id: string; title: string }[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  let pageToken = "";
  do {
    const page = await call<{ nextPageToken?: string; items?: { snippet?: { title?: string; resourceId?: { videoId?: string } }; status?: { privacyStatus?: string } }[] }>("playlistItems", {
      part: "snippet,status",
      playlistId: id,
      maxResults: "50",
      ...(pageToken ? { pageToken } : {}),
    });
    for (const it of page.items ?? []) {
      const vid = it.snippet?.resourceId?.videoId;
      const name = it.snippet?.title?.trim() ?? "";
      if (!vid || it.status?.privacyStatus === "private" || name === "Private video" || name === "Deleted video" || seen.has(vid)) {
        skipped++;
        continue;
      }
      seen.add(vid);
      ids.push({ id: vid, title: name });
    }
    pageToken = page.nextPageToken ?? "";
  } while (pageToken && ids.length < MAX_PLAYLIST_VIDEOS);
  if (!ids.length) throw new Error("That playlist has no public videos to import.");
  const list = ids.slice(0, MAX_PLAYLIST_VIDEOS);

  // Lengths, 50 videos per request.
  const seconds = new Map<string, number | null>();
  for (let i = 0; i < list.length; i += 50) {
    const chunk = list.slice(i, i + 50);
    const res = await call<{ items?: { id: string; contentDetails?: { duration?: string } }[] }>("videos", { part: "contentDetails", id: chunk.map((v) => v.id).join(","), maxResults: "50" });
    for (const v of res.items ?? []) seconds.set(v.id, isoSeconds(v.contentDetails?.duration));
  }

  return {
    title,
    videos: list.map((v) => ({ title: v.title.slice(0, 200), url: `https://youtu.be/${v.id}`, seconds: seconds.get(v.id) ?? null })),
    skipped,
  };
}
