import { FileText, Pencil } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import type { Team } from "@/lib/data/campus-teams";
import { getAbout } from "@/lib/data/project-extras";
import { ABOUT_SECTIONS } from "@/lib/data/project-extras-shared";
import { saveAbout } from "../../extras-actions";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

// Lines that are links become clickable; everything else stays as written.
function Lines({ text }: { text: string }) {
  return (
    <div className="et-px-text">
      {text.split("\n").map((line, i) => {
        const url = line.match(/https?:\/\/\S+/)?.[0];
        if (!url) return <p key={i}>{line || "\u00a0"}</p>;
        const [before, after] = line.split(url);
        return (
          <p key={i}>
            {before}
            <a href={url} target="_blank" rel="noopener noreferrer nofollow">
              {url.replace(/^https?:\/\//, "")}
            </a>
            {after}
          </p>
        );
      })}
    </div>
  );
}

// The project's brief: what it is, then the optional sections. Owners and admins edit it.
export async function AboutTab({ team }: { team: Team }) {
  const { about, updatedAt, updatedBy } = await getAbout(team.id);
  const filled = ABOUT_SECTIONS.filter((s) => about[s.key]);

  return (
    <div className="et-px-about">
      <section className="et-card et-px-sec">
        <h2>
          <FileText size={16} /> What it is
        </h2>
        <Lines text={team.goal} />
      </section>
      {filled.map((s) => (
        <section key={s.key} className="et-card et-px-sec">
          <h2>{s.label}</h2>
          <Lines text={about[s.key]!} />
        </section>
      ))}
      {!filled.length && (
        <p className="et-px-muted">{team.canManage ? "Add goals, who it's for, scope, key dates and links below so everyone works from the same brief." : "The owner hasn't written the rest of the brief yet."}</p>
      )}
      {updatedAt && (
        <p className="et-px-muted">
          Last edited {updatedBy ? `by ${updatedBy} ` : ""}on {day(updatedAt)}
        </p>
      )}
      {team.canManage && (
        <details className="et-card et-px-sec et-px-edit">
          <summary>
            <Pencil size={15} /> Edit About
          </summary>
          <ActionForm action={saveAbout} className="et-px-form" toast>
            <input type="hidden" name="team_id" value={team.id} />
            <label>
              <b>What it is</b>
              <textarea name="goal" defaultValue={team.goal} rows={3} maxLength={2000} required />
            </label>
            {ABOUT_SECTIONS.map((s) => (
              <label key={s.key}>
                <b>{s.label}</b>
                <small>{s.hint}</small>
                <textarea name={s.key} defaultValue={about[s.key] ?? ""} rows={s.key === "dates" || s.key === "links" ? 3 : 4} maxLength={3000} />
              </label>
            ))}
            <SubmitButton pendingLabel="Saving…">Save About</SubmitButton>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
