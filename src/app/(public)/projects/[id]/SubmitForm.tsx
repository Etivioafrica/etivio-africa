"use client";

import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { Uploader } from "@/components/dash/Uploader";
import { submitProject } from "../actions";

export function SubmitForm({ projectId, initial }: { projectId: string; initial?: { title: string; summary: string; link: string; showPublicly: boolean } }) {
  return (
    <ActionForm action={submitProject} toast>
      <input type="hidden" name="project_id" value={projectId} />
      <div className="et-field">
        <label htmlFor="s-title">Title of your work</label>
        <input id="s-title" name="title" required minLength={3} maxLength={120} defaultValue={initial?.title} />
      </div>
      <div className="et-field">
        <label htmlFor="s-summary">What did you build, and how?</label>
        <textarea id="s-summary" name="summary" rows={5} required minLength={20} maxLength={2000} defaultValue={initial?.summary} />
      </div>
      <div className="et-field">
        <label htmlFor="s-link">Link to your work</label>
        <input id="s-link" name="link_url" type="url" placeholder="https://… (Figma, GitHub, Google Drive, a website)" defaultValue={initial?.link} />
      </div>
      <div className="et-field">
        <label htmlFor="s-file">Or upload a file</label>
        <Uploader name="work_file" kind="work" label="Upload your work" />
        <small>PDF, Office file, zip, image or audio, up to 25 MB. An uploaded file replaces the link above.</small>
      </div>
      <label className="et-check" style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "4px 0 12px" }}>
        <input type="checkbox" name="show_publicly" defaultChecked={initial?.showPublicly ?? false} style={{ marginTop: 3 }} />
        <span>
          Allow Etivio to show my work publicly if a tutor features it (your first name and your title only). You can change this any time.
        </span>
      </label>
      <SubmitButton pendingLabel="Sending…">{initial ? "Update submission" : "Submit your work"}</SubmitButton>
    </ActionForm>
  );
}
