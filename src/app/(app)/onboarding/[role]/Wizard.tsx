import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Download, FileSignature, PlayCircle } from "lucide-react";
import type { CurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { Select } from "@/components/dash/Select";
import { AvatarEditor } from "@/components/dash/AvatarEditor";
import { NG_BANKS } from "@/lib/banks";
import { COUNTRIES } from "@/lib/countries";
import { currentAgreement, onboardingVideo, stepDone, type Onboarding } from "@/lib/data/onboarding";
import { GUIDES, ROLE_WORD, STEPS, youtubeId, type OnboardRole, type StepKey } from "@/lib/onboarding";
import { finishOnboarding, keepPayout, saveOnboardingPayout, saveOnboardingProfile, signAgreement } from "./actions";
import { SignaturePad } from "./SignaturePad";
import { AgreementText } from "@/components/onboarding/AgreementText";
import "./onboarding.css";

// The wizard itself: the step rail and the current step. page.tsx works out who's signed in and which step to show.
export function Wizard({ role, step, o, user }: { role: OnboardRole; step: StepKey | "done"; o: Onboarding | null; user: CurrentUser }) {
  const doneCount = STEPS.filter((s) => stepDone(o, s.key)).length;
  const word = ROLE_WORD[role];
  return (
    <div className="et-page et-ob">
      <aside className="et-ob-rail">
        <p className="et-ob-kicker">Become an Etivio {word}</p>
        <h1>Set up your {word} account</h1>
        <div className="et-progress" aria-label={`${doneCount} of ${STEPS.length} steps done`}>
          <span style={{ width: `${(doneCount / STEPS.length) * 100}%` }} />
        </div>
        <small className="et-muted">
          {doneCount} of {STEPS.length} done
        </small>
        <ol className="et-ob-steps">
          {STEPS.map((s, i) => {
            const done = stepDone(o, s.key);
            return (
              <li key={s.key}>
                <Link href={`/onboarding/${role}?step=${s.key}`} className={`${step === s.key ? "is-on" : ""}${done ? " is-done" : ""}`} aria-current={step === s.key ? "step" : undefined}>
                  <span className="et-ob-num">{done ? <Check size={14} /> : i + 1}</span>
                  <span>
                    <b>{s.label}</b>
                    <small>{s.sub}</small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </aside>

      <section className="et-ob-main">
        {step === "profile" && <ProfileStep role={role} o={o} user={user} />}
        {step === "payout" && <PayoutStep role={role} userId={user.id} />}
        {step === "agreement" && <AgreementStep role={role} o={o} name={user.name} userId={user.id} />}
        {step === "learn" && <LearnStep role={role} o={o} />}
        {step === "done" && <DoneStep role={role} />}
      </section>
    </div>
  );
}

type User = CurrentUser;

function StepHead({ n, title, sub }: { n: number; title: string; sub: string }) {
  return (
    <header className="et-ob-head">
      <p className="et-ob-kicker">
        Step {n} of {STEPS.length}
      </p>
      <h2>{title}</h2>
      <p className="et-muted">{sub}</p>
    </header>
  );
}

async function ProfileStep({ role, o, user }: { role: OnboardRole; o: Onboarding | null; user: User }) {
  const { data: p } = await createAdminClient().from("profiles").select("full_name, headline, bio, country, linkedin_url, website_url").eq("id", user.id).maybeSingle();
  return (
    <>
      <StepHead n={1} title="Your professional profile" sub="This is what learners see on your public profile and next to everything you publish." />
      <div className="et-ob-avatar">
        <AvatarEditor variant="row" url={user.avatarUrl} initial={(user.name || user.email).charAt(0).toUpperCase()} seed={user.name || user.email} />
      </div>
      <ActionForm action={saveOnboardingProfile} className="et-form">
        <input type="hidden" name="role" value={role} />
        <div className="et-form-grid">
          <div className="et-field">
            <label htmlFor="ob-name">Full name</label>
            <input id="ob-name" name="full_name" defaultValue={p?.full_name ?? ""} maxLength={80} required />
          </div>
          <div className="et-field">
            <label htmlFor="ob-headline">Headline</label>
            <input id="ob-headline" name="headline" defaultValue={p?.headline ?? ""} maxLength={120} placeholder="Product designer, 8 years at Paystack" required />
          </div>
          <div className="et-field et-field-wide">
            <label htmlFor="ob-bio">About you</label>
            <textarea id="ob-bio" name="bio" rows={5} defaultValue={p?.bio ?? ""} maxLength={2000} placeholder="Your background, what you've worked on, and who you love teaching." required />
          </div>
          <div className="et-field et-field-wide">
            <label htmlFor="ob-expertise">What you {role === "coach" ? "coach on" : "teach"}</label>
            <input id="ob-expertise" name="expertise" defaultValue={o?.expertise.join(", ") ?? ""} maxLength={600} placeholder="UI design, Figma, Design systems" required />
            <small>Separate topics with commas. Up to 12.</small>
          </div>
          <div className="et-field">
            <label htmlFor="ob-years">Years of experience</label>
            <input id="ob-years" name="years_experience" type="number" min={0} max={70} defaultValue={o?.years_experience ?? ""} required />
          </div>
          <div className="et-field">
            <label htmlFor="ob-country">Country</label>
            <Select id="ob-country" name="country" defaultValue={p?.country ?? ""} required>
              <option value="" disabled>
                Choose your country
              </option>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="et-field et-field-wide">
            <label htmlFor="ob-quals">Qualifications and certifications</label>
            <textarea id="ob-quals" name="qualifications" rows={3} defaultValue={o?.qualifications ?? ""} maxLength={2000} placeholder="Degrees, certificates, awards, notable clients. Optional." />
          </div>
          <div className="et-field">
            <label htmlFor="ob-phone">Phone number</label>
            <input id="ob-phone" name="phone" type="tel" defaultValue={o?.phone ?? ""} maxLength={30} placeholder="+234 801 234 5678" required />
            <small>Only the Etivio team sees this.</small>
          </div>
          <div className="et-field et-field-wide">
            <label htmlFor="ob-address">Address</label>
            <input id="ob-address" name="address" defaultValue={o?.address ?? ""} maxLength={300} placeholder="12 Admiralty Way, Lekki, Lagos" required />
            <small>Your agreement with Etivio is made out to this address. Only the Etivio team sees it.</small>
          </div>
          <div className="et-field">
            <label htmlFor="ob-tin">Tax ID (TIN)</label>
            <input id="ob-tin" name="tin" defaultValue={o?.tin ?? ""} maxLength={40} placeholder="Optional" />
          </div>
          <div className="et-field">
            <label htmlFor="ob-linkedin">LinkedIn</label>
            <input id="ob-linkedin" name="linkedin_url" defaultValue={p?.linkedin_url ?? ""} maxLength={300} placeholder="linkedin.com/in/you" />
          </div>
          <div className="et-field et-field-wide">
            <label htmlFor="ob-site">Website or portfolio</label>
            <input id="ob-site" name="website_url" defaultValue={p?.website_url ?? ""} maxLength={300} placeholder="yoursite.com" />
          </div>
        </div>
        <div className="et-ob-foot">
          <SubmitButton pendingLabel="Saving…">
            Save and continue <ArrowRight size={15} />
          </SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}

async function PayoutStep({ role, userId }: { role: OnboardRole; userId: string }) {
  const { data: payout } = await createAdminClient().from("payout_accounts").select("bank_code, bank_name, account_number, account_name, verified_at").eq("user_id", userId).maybeSingle();
  return (
    <>
      <StepHead n={2} title="Where should we pay you?" sub="Your earnings are paid into this Nigerian bank account. You can change it any time in Settings → Billing." />
      {payout && (
        <form action={keepPayout} className="et-ob-keep">
          <input type="hidden" name="role" value={role} />
          <span>
            <b>{payout.account_name}</b>
            <small>
              {payout.bank_name} · •••• {payout.account_number.slice(-4)}
            </small>
          </span>
          <button type="submit" className="et-btn et-btn-primary et-btn-sm">
            Use this account <ArrowRight size={14} />
          </button>
        </form>
      )}
      <ActionForm action={saveOnboardingPayout} className="et-form">
        <input type="hidden" name="role" value={role} />
        <div className="et-form-grid">
          <div className="et-field">
            <label htmlFor="ob-bank">Bank</label>
            <Select id="ob-bank" name="bank_code" defaultValue={payout?.bank_code ?? ""} required>
              <option value="" disabled>
                Choose your bank
              </option>
              {NG_BANKS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="et-field">
            <label htmlFor="ob-acct">Account number</label>
            <input id="ob-acct" name="account_number" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} defaultValue={payout?.account_number ?? ""} placeholder="10-digit NUBAN" required />
          </div>
          <div className="et-field et-field-wide">
            <label htmlFor="ob-acct-name">Account name</label>
            <input id="ob-acct-name" name="account_name" defaultValue={payout?.account_name ?? ""} maxLength={120} placeholder="As it appears on your bank account" />
            <small>We check this matches your bank before paying out.</small>
          </div>
        </div>
        <div className="et-ob-foot">
          <Link href={`/onboarding/${role}?step=agreement`} className="et-btn et-btn-ghost">
            Add it later
          </Link>
          <SubmitButton pendingLabel="Checking…">
            {payout ? "Update and continue" : "Save and continue"} <ArrowRight size={15} />
          </SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}

async function AgreementStep({ role, o, name, userId }: { role: OnboardRole; o: Onboarding | null; name: string | null; userId: string }) {
  const { text, version } = await currentAgreement(role, userId);
  const signedCurrent = !!o?.signed_at && o.agreement_version === version;
  return (
    <>
      <StepHead n={3} title={`The Etivio ${ROLE_WORD[role]} agreement`} sub="Read it through, then sign. You'll get a copy you can download any time." />
      {signedCurrent && (
        <div className="et-ob-signed">
          <FileSignature size={18} />
          <span>
            <b>You signed this agreement.</b>
            <small>Signed as {o?.signed_name}. Sign again below only if something changed.</small>
          </span>
          <Link href={`/agreement/${role}`} className="et-btn et-btn-ghost et-btn-sm" target="_blank">
            <Download size={14} /> Your copy
          </Link>
        </div>
      )}
      {o?.signed_at && !signedCurrent && (
        <p className="et-flash et-flash-err">The agreement was updated since you signed it. Please read the new version and sign again.</p>
      )}
      <article className="et-ob-doc" tabIndex={0} aria-label="Agreement text">
        <AgreementText text={text} />
      </article>
      <ActionForm action={signAgreement} className="et-form">
        <input type="hidden" name="role" value={role} />
        <SignaturePad />
        <div className="et-form-grid">
          <div className="et-field">
            <label htmlFor="ob-signed-name">Type your full name</label>
            <input id="ob-signed-name" name="signed_name" defaultValue={name ?? ""} maxLength={120} required />
          </div>
        </div>
        <label className="et-check">
          <input type="checkbox" name="agree" required />
          <span>I have read and agree to the Etivio {ROLE_WORD[role]} agreement, including the payment terms.</span>
        </label>
        <div className="et-ob-foot">
          {signedCurrent && (
            <Link href={`/onboarding/${role}?step=learn`} className="et-btn et-btn-ghost">
              Skip, already signed
            </Link>
          )}
          <SubmitButton pendingLabel="Signing…">
            Sign and continue <ArrowRight size={15} />
          </SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}

async function LearnStep({ role, o }: { role: OnboardRole; o: Onboarding | null }) {
  const video = youtubeId(await onboardingVideo(role));
  const missing = [!o?.profile_done_at && "your profile", !o?.signed_at && "the agreement"].filter(Boolean);
  return (
    <>
      <StepHead n={4} title="How Etivio works" sub={role === "coach" ? "Everything you need to start taking sessions." : "Everything you need to publish your first course, book or product."} />
      {video ? (
        <div className="et-ob-video">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video}?rel=0`}
            title="How Etivio works"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : null}
      <ol className="et-ob-guides">
        {GUIDES[role].map((g, i) => (
          <li key={g.title}>
            <span className="et-ob-num">{i + 1}</span>
            <div>
              <b>{g.title}</b>
              <p>{g.body}</p>
              {g.steps && (
                <ul>
                  {g.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
      <form action={finishOnboarding} className="et-ob-foot">
        <input type="hidden" name="role" value={role} />
        {missing.length > 0 && <small className="et-muted">Finish {missing.join(" and ")} first.</small>}
        <button type="submit" className="et-btn et-btn-primary">
          {video ? <PlayCircle size={15} /> : <CheckCircle2 size={15} />}
          I&apos;m ready, finish onboarding
        </button>
      </form>
    </>
  );
}

function DoneStep({ role }: { role: OnboardRole }) {
  return (
    <div className="et-ob-done">
      <span className="et-ob-done-icon">
        <CheckCircle2 size={28} />
      </span>
      <h2>You&apos;re all set</h2>
      <p className="et-muted">
        {role === "coach"
          ? "Set up your coach page and weekly hours, then publish it so learners can book you."
          : "Create your first course or product. When it's ready, submit it and our team will review it, usually within a day."}
      </p>
      <div className="et-ob-done-row">
        {role === "coach" ? (
          <Link href="/teach/coaching/profile" className="et-btn et-btn-primary">
            Set up your coach page <ArrowRight size={15} />
          </Link>
        ) : (
          <>
            <Link href="/teach/courses/new" className="et-btn et-btn-primary">
              Create a course <ArrowRight size={15} />
            </Link>
            <Link href="/teach/products" className="et-btn et-btn-ghost">
              Add a book or product
            </Link>
          </>
        )}
        <Link href={`/agreement/${role}`} className="et-btn et-btn-ghost" target="_blank">
          <Download size={15} /> Your signed agreement
        </Link>
      </div>
    </div>
  );
}
