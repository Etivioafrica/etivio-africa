import { Fragment } from "react";

// Agreement text as typed in Settings: one paragraph per line, **bold** for emphasis, and clause headings
// ("6. Revenue share", "Schedule A: Courses", "Background", the all-caps title) shown as headings.
const HEADING = /^(\d{1,2}\.\s+[A-Z][^.]{0,60}|Schedule [A-Z]\b.*|Background|Signatures|[A-Z0-9 ,&'-]{8,})$/;

function inline(line: string) {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>,
  );
}

export function AgreementText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  return (
    <div className="et-agr-text">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="et-agr-gap" aria-hidden="true" />;
        if (HEADING.test(line) && !line.startsWith("**")) return <h3 key={i}>{line}</h3>;
        return <p key={i}>{inline(line)}</p>;
      })}
    </div>
  );
}
