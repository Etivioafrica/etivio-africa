import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHead } from "@/components/dash/ui";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { PROJECT_TYPES } from "@/lib/data/campus-teams-shared";
import { createProject } from "../actions";
import "@/app/(app)/highway/teams/teams.css";

export const metadata = { title: "New project" };

export default function NewProject() {
  return (
    <div className="et-page">
      <Link href="/workspace" className="et-back">
        <ArrowLeft size={14} />
        Projects
      </Link>
      <PageHead title="New project" sub="Name it and say what it's for. Next you'll add your team." />
      <section className="et-card et-tm-sec">
        <ActionForm action={createProject} className="et-tm-form">
          <div className="et-field">
            <label htmlFor="np-title">Project name</label>
            <input id="np-title" name="title" required minLength={4} maxLength={120} placeholder="e.g. Final year project: crop price app" />
          </div>
          <div className="et-field">
            <label htmlFor="np-goal">What it&apos;s about</label>
            <textarea id="np-goal" name="goal" required minLength={10} maxLength={2000} rows={4} placeholder="The goal, what you'll deliver and by when." />
          </div>
          <div className="et-field">
            <label htmlFor="np-type">Type</label>
            <select id="np-type" name="project_type" defaultValue="personal">
              {PROJECT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className="et-field et-tm-radio">
            <legend>Who can see it</legend>
            <label>
              <input type="radio" name="visibility" value="private" defaultChecked /> Private: only people you add
            </label>
            <label>
              <input type="radio" name="visibility" value="public" /> Public: listed in open projects, people can ask to join
            </label>
          </fieldset>
          <SubmitButton className="et-btn et-btn-primary" pendingLabel="Creating…">
            Create project
          </SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
