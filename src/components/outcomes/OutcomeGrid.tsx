import Link from "next/link";
import { ExternalLink, Quote } from "lucide-react";
import { Deferred } from "@/components/shell/LowData";
import { parseVideo } from "@/lib/video-link";
import type { CourseOutcome } from "@/lib/data/course-outcomes";

// Student work cards, shared by the course page, the coach profile, Teach and Admin. `actions` renders extra
// controls under a card (delete, hide), `showCourse` names the course each one came from.
export function OutcomeGrid({
  items,
  showCourse,
  actions,
}: {
  items: CourseOutcome[];
  showCourse?: boolean;
  actions?: (o: CourseOutcome) => React.ReactNode;
}) {
  return (
    <div className="et-oc-grid">
      {items.map((o) => (
        <article key={o.id} className="et-oc-card">
          <OutcomeMedia o={o} />
          <div className="et-oc-body">
            <h3>{o.title}</h3>
            {o.description && <p>{o.description}</p>}
            <div className="et-oc-meta">
              {o.student && (o.student.username ? <Link href={`/u/${o.student.username}`}>{o.student.name}</Link> : <span>{o.student.name}</span>)}
              {showCourse && o.courseSlug && <Link href={`/courses/${o.courseSlug}`}>{o.courseTitle}</Link>}
            </div>
            {actions?.(o)}
          </div>
        </article>
      ))}
    </div>
  );
}

function OutcomeMedia({ o }: { o: CourseOutcome }) {
  if (o.kind === "images" && o.images.length) {
    return (
      <Deferred>
        <div className={`et-oc-images n${Math.min(o.images.length, 4)}`}>
          {o.images.slice(0, 4).map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="lazy" />
          ))}
        </div>
      </Deferred>
    );
  }
  if (o.kind === "video" && o.url) {
    const v = parseVideo(o.url) ?? { kind: "file" as const, site: "file", src: o.url };
    return (
      <Deferred kind="video">
        <div className="et-oc-video">
          {v.kind === "embed" ? (
            <iframe src={v.src} title={o.title} loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
          ) : (
            <video src={v.src} controls preload="metadata" playsInline />
          )}
        </div>
      </Deferred>
    );
  }
  if (o.kind === "testimonial") {
    return (
      <blockquote className="et-oc-quote">
        <Quote size={18} />
        {o.quote}
      </blockquote>
    );
  }
  if (o.kind === "link" && o.url) {
    let host = o.url;
    try {
      host = new URL(o.url).hostname.replace(/^www\./, "");
    } catch {}
    return (
      <a className="et-oc-link" href={o.url} target="_blank" rel="noopener noreferrer nofollow">
        <ExternalLink size={16} />
        {host}
      </a>
    );
  }
  return null;
}
