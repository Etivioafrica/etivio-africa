"use client";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { TEAM_KINDS, TEAM_MAX_DEFAULT, TEAM_MAX_LIMIT } from "@/lib/data/campus-teams-shared";
import { createTeam } from "../actions";

export function NewTeamForm({ courses }: { courses: { id: string; title: string }[] }) {
  return (
    <ActionForm action={createTeam} className="et-tm-form">
      <div className="et-field">
        <label htmlFor="tm-title">Team name</label>
        <input id="tm-title" name="title" required minLength={4} maxLength={120} placeholder="e.g. Delivery app for campus food vendors" autoFocus />
      </div>
      <div className="et-field">
        <label htmlFor="tm-kind">What kind of team</label>
        <select id="tm-kind" name="kind" defaultValue="project">
          {TEAM_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}: {k.hint}
            </option>
          ))}
        </select>
      </div>
      <div className="et-field">
        <label htmlFor="tm-goal">What is the team for?</label>
        <textarea id="tm-goal" name="goal" required minLength={10} maxLength={2000} rows={5} placeholder="What you want to make or learn, and how you'd like to work." />
      </div>
      <div className="et-field">
        <label htmlFor="tm-need">Who are you looking for? (optional)</label>
        <input id="tm-need" name="looking_for" maxLength={300} placeholder="e.g. Someone who can design screens, and a tester" />
      </div>
      <div className="et-field">
        <label htmlFor="tm-skills">Skills that help (optional)</label>
        <input id="tm-skills" name="skills" maxLength={400} placeholder="Separate with commas: design, React, writing" />
      </div>
      <div className="et-field">
        <label htmlFor="tm-stage">Stage</label>
        <select id="tm-stage" name="stage" defaultValue="idea">
          <option value="idea">Idea</option>
          <option value="planning">Planning</option>
          <option value="building">Building</option>
          <option value="launched">Launched</option>
        </select>
      </div>
      <div className="et-field">
        <label htmlFor="tm-roles">Open roles</label>
        <input id="tm-roles" name="open_roles" type="number" min={0} max={50} defaultValue={0} />
      </div>
      <div className="et-field">
        <label htmlFor="tm-max">Most people in the team</label>
        <input id="tm-max" name="max_members" type="number" min={2} max={TEAM_MAX_LIMIT} defaultValue={TEAM_MAX_DEFAULT} />
      </div>
      {courses.length > 0 && (
        <div className="et-field">
          <label htmlFor="tm-course">Link to one of your courses (optional)</label>
          <select id="tm-course" name="course_id" defaultValue="">
            <option value="">No course</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <small>People from the same course can find the team more easily.</small>
        </div>
      )}
      <SubmitButton pendingLabel="Starting…">Start the team</SubmitButton>
    </ActionForm>
  );
}
