import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { COUNTRIES } from "@/lib/countries";
import { CASE_CURRENCIES, CASE_SECTIONS, SECTORS, STAGES } from "@/lib/data/case-studies-shared";
import type { CaseStudy } from "@/lib/data/case-studies";
import { saveCase } from "./actions";

// The case study template. Every section is optional except Lessons, so people share what they can.
export function CaseForm({ c }: { c?: CaseStudy }) {
  return (
    <ActionForm action={saveCase} className="et-form et-pb-form">
      {c && <input type="hidden" name="id" value={c.id} />}
      <section className="et-card">
        <h2>The business</h2>
        <label>
          Title
          <input name="title" required minLength={4} maxLength={140} defaultValue={c?.title} placeholder="Starting a small poultry farm outside Ibadan" />
        </label>
        <label>
          In one or two sentences
          <textarea name="summary" rows={2} maxLength={600} defaultValue={c?.summary} placeholder="What the business does and where it is now." />
        </label>
        <div className="et-pb-row">
          <label>
            Country
            <select className="et-input" name="country" required defaultValue={c?.country ?? ""}>
              <option value="" disabled>Pick one</option>
              {COUNTRIES.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            City or area <span className="et-muted">(optional)</span>
            <input name="city" maxLength={80} defaultValue={c?.city} />
          </label>
        </div>
        <div className="et-pb-row">
          <label>
            Sector
            <select className="et-input" name="sector" required defaultValue={c?.sector ?? ""}>
              <option value="" disabled>Pick one</option>
              {SECTORS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
          <label>
            Stage
            <select className="et-input" name="stage" required defaultValue={c?.stage ?? "early"}>
              {STAGES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="et-card">
        <h2>What it cost to start</h2>
        <p className="et-muted">A range is fine. Leave blank if you&apos;d rather not say.</p>
        <div className="et-pb-row et-pb-row-3">
          <label>
            Currency
            <select className="et-input" name="currency" defaultValue={c?.currency ?? "NGN"}>
              {CASE_CURRENCIES.map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input name="cost_min" inputMode="numeric" defaultValue={c?.costMin ?? ""} placeholder="300000" />
          </label>
          <label>
            To
            <input name="cost_max" inputMode="numeric" defaultValue={c?.costMax ?? ""} placeholder="500000" />
          </label>
        </div>
      </section>

      <section className="et-card">
        <h2>The story</h2>
        {CASE_SECTIONS.map((s) => (
          <label key={s.key}>
            {s.label} {s.key !== "lessons" && <span className="et-muted">(optional)</span>}
            <textarea name={s.key} rows={s.key === "failures" || s.key === "lessons" ? 5 : 3} defaultValue={c?.sections[s.key]} placeholder={s.hint} required={s.key === "lessons"} />
          </label>
        ))}
      </section>

      <section className="et-card">
        <h2>Who it&apos;s from</h2>
        <label className="et-pb-check">
          <input type="checkbox" name="anonymous" defaultChecked={c?.anonymous} />
          <span>
            Post anonymously
            <small>Your name won&apos;t show. Etivio staff can still see who wrote it.</small>
          </span>
        </label>
        <label className="et-pb-check">
          <input type="checkbox" name="sponsored" defaultChecked={c?.sponsored} />
          <span>
            This is sponsored
            <small>Tick this if anyone paid for or asked you to write it, or if you sell what you recommend. It will be labelled and listed after independent case studies.</small>
          </span>
        </label>
        <label>
          Sponsored by <span className="et-muted">(only if sponsored)</span>
          <input name="sponsor_name" maxLength={120} defaultValue={c?.sponsorName} />
        </label>
      </section>

      <div>
        <SubmitButton pendingLabel="Saving…">{c ? "Save changes" : "Publish case study"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
