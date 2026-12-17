import type { PostVideo } from "@/lib/video-link";

// A recording: the site's own player for YouTube, Vimeo, Loom and the like, a plain player for video files. The same
// players Highway uses, with inline styles so it needs no stylesheet from Highway.
export function ReplayPlayer({ video, title }: { video: PostVideo; title: string }) {
  const frame = { position: "relative", aspectRatio: "16 / 9", borderRadius: 16, overflow: "hidden", background: "#000" } as const;
  if (video.kind === "file")
    return (
      <div style={{ borderRadius: 16, overflow: "hidden", background: "#000" }}>
        <video src={video.src} controls controlsList="nodownload" playsInline preload="metadata" style={{ display: "block", width: "100%", maxHeight: 560, background: "#000" }} />
      </div>
    );
  return (
    <div style={video.tall ? { ...frame, aspectRatio: "9 / 16", maxWidth: 340 } : frame}>
      <iframe
        src={video.src}
        title={`${title} (${video.site})`}
        loading="lazy"
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
      />
    </div>
  );
}
