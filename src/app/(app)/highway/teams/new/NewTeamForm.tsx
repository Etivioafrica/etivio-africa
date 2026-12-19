"use client";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { TEAM_KINDS, TEAM_MAX_DEFAULT, TEAM_MAX_LIMIT } from "@/lib/data/campus-teams-shared";
import { createTeam } from "../actions";

export function NewTeamForm({ courses, from }: { courses: { id: string; title: string }[]; from?: { id: string; question: string } | null }) {
  return (
    <ActionForm action={createTeam} className="et-tm-form">
      {from && <input type="hidden" name="from_post_id" value={from.id} />}
      {from && (
        <p className="et-tm-from">
          From the question: <i>{from.question}</i>
        </p>
      )}
      <div className="et-field">
        <label htmlFor="tm-title">Project name</label>
        <input id="tm-title" name="title" required minLength={4} maxLength={120} placeholder="e.g. Delivery app for campus food vendors" autoFocus />
      </div>
      <div className="et-field">
        <label htmlFor="tm-kind">What kind of project</label>
        <select id="tm-kind" name="kind" defaultValue="project">
          {TEAM_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}: {k.hint}
            </option>
          ))}
        </select>
      </div>
      <div className="et-field">
        <label htmlFor="tm-goal">What problem are you solving?</label>
        <textarea id="tm-goal" name="goal" required minLength={10} maxLength={2000} rows={5} defaultValue={from?.question ?? ""} placeholder="The problem, who has it, and why it matters." />
      </div>
      <div className="et-field">
        <label htmlFor="tm-deliv">What will you deliver?</label>
        <textarea id="tm-deliv" name="deliverable" maxLength={1000} rows={2} placeholder="e.g. A working web app, a report, a set of designs" />
      </div>
      <div className="et-field">
        <label htmlFor="tm-time">Time asked of each person</label>
        <input id="tm-time" name="commitment" maxLength={200} placeholder="e.g. 3 hours a week for 6 weeks" />
      </div>
      <div className="et-field">
        <label htmlFor="tm-rules">How you work together (optional)</label>
        <textarea id="tm-rules" name="rules" maxLength={1500} rows={2} placeholder="e.g. Weekly check-in on Saturdays. Say early if you can't finish a task." />
      </div>
      <div className="et-field">
        <label htmlFor="tm-join">Who can join</label>
        <select id="tm-join" name="join_mode" defaultValue="approval">
          <option value="approval">I approve each person</option>
          <option value="open">Anyone can join straight away</option>
        </select>
      </div>
      <fieldset className="et-tm-fieldset">
        <legend>Terms people accept before joining</legend>
        <small>Leave any blank to use the standard wording: shared ownership, everyone credited, unpaid.</small>
        <div className="et-field">
          <label htmlFor="tm-own">Ownership</label>
          <input id="tm-own" name="terms_ownership" maxLength={500} placeholder="Who owns the result" />
        </div>
        <div className="et-field">
          <label htmlFor="tm-credit">Credit</label>
          <input id="tm-credit" name="terms_credit" maxLength={500} placeholder="How contributors are named" />
        </div>
        <div className="et-field">
          <label htmlFor="tm-pay">Payment</label>
          <input id="tm-pay" name="terms_payment" maxLength={500} placeholder="e.g. Unpaid, or how any money is shared" />
        </div>
      </fieldset>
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
        <label htmlFor="tm-max">Most people in the project</label>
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
          <small>People from the same course can find the project more easily.</small>
        </div>
      )}
      <SubmitButton pendingLabel="Starting…">Start the project</SubmitButton>
    </ActionForm>
  );
}
