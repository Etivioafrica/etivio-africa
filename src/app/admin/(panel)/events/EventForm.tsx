"use client";
import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { Uploader } from "@/components/dash/Uploader";
import { COUNTRIES } from "@/lib/countries";
import { saveEvent } from "./actions";

export type EventFormValues = {
  id?: string;
  title: string;
  description: string;
  startsAt: string; // "YYYY-MM-DDTHH:mm" in West Africa Time
  endsAt: string;
  mode: "online" | "in_person";
  joinUrl: string;
  venue: string;
  city: string;
  country: string;
  coverUrl: string | null;
  communityId: string;
  capacity: string;
  status: string;
};

export function EventForm({ values, communities }: { values: EventFormValues; communities: { id: string; name: string }[] }) {
  const [mode, setMode] = useState(values.mode);
  return (
    <ActionForm action={saveEvent} className="et-form et-ev-form" toast>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <label>
        Title
        <input name="title" className="et-input" required minLength={4} maxLength={120} defaultValue={values.title} placeholder="e.g. Research methods study session" />
      </label>
      <label>
        What it&apos;s about
        <textarea name="description" className="et-input" rows={5} maxLength={4000} defaultValue={values.description} placeholder="Who it's for, what to bring, what you'll cover" />
      </label>
      <div className="et-ev-form-row">
        <label>
          Starts (WAT)
          <input type="datetime-local" name="starts_at" className="et-input" required defaultValue={values.startsAt} />
        </label>
        <label>
          Ends (optional)
          <input type="datetime-local" name="ends_at" className="et-input" defaultValue={values.endsAt} />
        </label>
      </div>
      <fieldset className="et-ev-mode">
        <legend>Where</legend>
        <label>
          <input type="radio" name="mode" value="online" checked={mode === "online"} onChange={() => setMode("online")} /> Online
        </label>
        <label>
          <input type="radio" name="mode" value="in_person" checked={mode === "in_person"} onChange={() => setMode("in_person")} /> In person
        </label>
      </fieldset>
      {mode === "online" ? (
        <label>
          Join link (only people going see it)
          <input name="join_url" type="url" className="et-input" defaultValue={values.joinUrl} placeholder="https://meet.google.com/..." />
        </label>
      ) : (
        <div className="et-ev-form-row">
          <label>
            Venue
            <input name="venue" className="et-input" maxLength={200} defaultValue={values.venue} placeholder="e.g. Faculty of Arts, Room 12" />
          </label>
          <label>
            City
            <input name="city" className="et-input" maxLength={80} defaultValue={values.city} />
          </label>
          <label>
            Country
            <select name="country" className="et-input" defaultValue={values.country}>
              <option value="">Choose</option>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="et-ev-form-row">
        <label>
          Community (optional)
          <select name="community_id" className="et-input" defaultValue={values.communityId}>
            <option value="">None</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Places (optional)
          <input name="capacity" type="number" min={1} max={100000} className="et-input" defaultValue={values.capacity} placeholder="No limit" />
        </label>
        <label>
          Status
          <select name="status" className="et-input" defaultValue={values.status === "draft" ? "draft" : "published"}>
            <option value="published">Published</option>
            <option value="draft">Draft (hidden)</option>
          </select>
        </label>
      </div>
      <div>
        <Uploader name="cover" kind="cover" defaultUrl={values.coverUrl} label="Cover image (optional)" />
      </div>
      <div>
        <SubmitButton>{values.id ? "Save event" : "Create event"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
