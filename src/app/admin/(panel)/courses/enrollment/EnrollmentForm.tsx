"use client";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { BadgeCheck, BookOpen, CheckCircle2, Search, UserCheck, UserPlus, Users, Wallet, X } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/format";
import type { EnrolmentCheck, EnrolState, FoundStudent } from "./actions";

// The server side differs for admins (any course, name search, paid route) and tutors (own courses, emails only).
export type EnrolActions = {
  find?: (q: string) => Promise<FoundStudent[]>;
  findByEmail: (emails: string[]) => Promise<{ found: FoundStudent[]; missing: string[] }>;
  check: (userId: string, courseId: string) => Promise<EnrolmentCheck>;
  enrol: (prev: EnrolState, fd: FormData) => Promise<EnrolState>;
};

type Course = { id: string; title: string; price: string; draft: boolean };
type Picked = FoundStudent & { check?: EnrolmentCheck; loading?: boolean };

const MAX = 50;
const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const blockedBy = (c?: EnrolmentCheck) => !!c?.enrolled && !c.expired;

// Admin › Courses › Enrollment: pick a course, pick one or more students, say why they're being added.
export function EnrollmentForm({ courses, actions, tutor = false }: { courses: Course[]; actions: EnrolActions; tutor?: boolean }) {
  const [state, run] = useActionState<EnrolState, FormData>(actions.enrol, null);
  const invite = tutor ? "/teach/students/add" : "/admin/courses/students/add";
  const [course, setCourse] = useState<Course | null>(null);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [kind, setKind] = useState<"offline" | "paid">("offline");
  const [seen, setSeen] = useState<EnrolState>(null);

  // Students who went through leave the list; anyone who failed stays so the problem can be fixed.
  if (state !== seen) {
    setSeen(state);
    if (state?.done?.length) setPicked((cur) => cur.filter((p) => !state.done!.includes(p.id)));
  }

  // Looks each student up against the course: enrolled already, unpaid checkouts, price.
  const runChecks = (ids: string[], courseId: string) => {
    for (const id of ids)
      actions.check(id, courseId).then((check) =>
        setPicked((cur) => cur.map((p) => (p.id === id ? { ...p, check: check ?? undefined, loading: false } : p))),
      );
  };
  const add = (rows: FoundStudent[]) => {
    const have = new Set(picked.map((p) => p.id));
    const fresh = rows.filter((r) => !have.has(r.id)).slice(0, MAX - picked.length);
    setPicked((cur) => [...cur, ...fresh.map((r) => ({ ...r, loading: !!course }))]);
    if (course) runChecks(fresh.map((r) => r.id), course.id);
  };
  const remove = (id: string) => setPicked((cur) => cur.filter((p) => p.id !== id));
  const changeCourse = (c: Course | null) => {
    setCourse(c);
    // Their status depends on the course, so it's checked again.
    setPicked((cur) => cur.map((p) => ({ id: p.id, name: p.name, email: p.email, avatar: p.avatar, loading: !!c })));
    if (c) runChecks(picked.map((p) => p.id), c.id);
  };

  const loading = picked.some((p) => p.loading || (course && !p.check));
  const enrollable = picked.filter((p) => p.check && !blockedBy(p.check));
  const ready = !!course && !loading && enrollable.length > 0;

  return (
    <div className="et-as-layout">
      <form action={run} className="et-card et-card-pad et-as-form">
        <input type="hidden" name="course_id" value={course?.id ?? ""} />
        <input type="hidden" name="kind" value={tutor ? "offline" : kind} />
        {enrollable.map((p) => (
          <input key={p.id} type="hidden" name="user_id" value={p.id} />
        ))}

        <CoursePicker courses={courses} value={course} onChange={changeCourse} />

        <div className="et-field">
          <label htmlFor="en-student">
            Students {picked.length > 0 && <span className="et-muted">({picked.length})</span>}
          </label>
          {picked.length > 0 && (
            <ul className="et-en-picked">
              {picked.map((p) => (
                <li key={p.id} className={blockedBy(p.check) ? "is-blocked" : undefined}>
                  <Avatar s={p} />
                  <span>
                    <b>{p.name || p.email}</b>
                    <small>
                      {p.email}
                      {p.loading ? " · Checking…" : blockedBy(p.check) ? " · Already has this course, skipped" : p.check?.expired ? " · Access ended, will be renewed" : ""}
                    </small>
                  </span>
                  <button type="button" aria-label={`Remove ${p.name || p.email}`} onClick={() => remove(p.id)}>
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {picked.length < MAX ? (
            <StudentSearch picked={picked} onAdd={add} find={actions.find} findByEmail={actions.findByEmail} invite={invite} tutor={tutor} />
          ) : (
            <small>That&apos;s the most for one go ({MAX}). Enrol these, then add more.</small>
          )}
        </div>

        {course && enrollable.length > 0 && (
          <>
            {!tutor && (<div className="et-field">
              <label>Why are they being added?</label>
              <div className="et-en-kinds" role="radiogroup">
                <button type="button" role="radio" aria-checked={kind === "offline"} className={`et-en-kind${kind === "offline" ? " is-on" : ""}`} onClick={() => setKind("offline")}>
                  <UserCheck size={18} />
                  <b>Offline students</b>
                  <span>Taught outside Etivio. They get access; no payment is recorded and nothing counts as revenue.</span>
                </button>
                <button type="button" role="radio" aria-checked={kind === "paid"} className={`et-en-kind${kind === "paid" ? " is-on" : ""}`} onClick={() => setKind("paid")}>
                  <Wallet size={18} />
                  <b>Paid, but enrolment failed</b>
                  <span>They paid and never got the course. Each payment is recorded as a sale, with the tutor&apos;s share.</span>
                </button>
              </div>
            </div>)}

            {kind === "offline" || tutor ? (
              <label className="et-check">
                <input type="checkbox" name="notify" defaultChecked />
                <span>Email them that they&apos;re enrolled, with a link to the course.</span>
              </label>
            ) : (
              <>
                <div className="et-en-payments">
                  {enrollable.map((p) => (
                    <PaidRow key={`${course.id}-${p.id}`} student={p} check={p.check!} />
                  ))}
                </div>
                <div className="et-field">
                  <label htmlFor="en-note">Note (optional)</label>
                  <input id="en-note" name="note" maxLength={500} placeholder="e.g. Paid by transfer to GTBank on 12 Dec" />
                  <small>Saved on each payment recorded by hand.</small>
                </div>
                <p className="et-as-reach">
                  <BadgeCheck size={15} /> Each counts as a sale: revenue and the tutor&apos;s share are recorded, and they get a receipt by email.
                </p>
              </>
            )}
          </>
        )}

        {state?.error && <p className="et-flash et-flash-err">{state.error}</p>}
        {state?.ok && (
          <p className="et-flash et-flash-ok">
            <CheckCircle2 size={15} /> {state.ok}
          </p>
        )}
        <EnrolButton disabled={!ready} paid={!tutor && kind === "paid"} count={enrollable.length} />
      </form>

      {tutor ? (
        <aside className="et-card et-card-pad">
          <h2 style={{ marginTop: 0, fontSize: 15 }}>How it works</h2>
          <ol className="et-as-steps">
            <li>
              <span>1</span>
              <div>
                <b>Pick one of your courses</b>
                For students you taught offline. They get access straight away and no payment is recorded.
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <b>Find your students</b>
                Search your existing students by name, type anyone&apos;s full email, or paste your whole class list. Only people with an Etivio account can be enrolled here.
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <b>No account yet?</b>
                Invite them from <Link href={invite}>Add students</Link>. The course is waiting when they sign up.
              </div>
            </li>
          </ol>
        </aside>
      ) : (
      <aside className="et-card et-card-pad">
        <h2 style={{ marginTop: 0, fontSize: 15 }}>Which one to pick</h2>
        <ol className="et-as-steps">
          <li>
            <span>1</span>
            <div>
              <b>Offline students</b>
              You taught them in person or elsewhere and were paid outside Etivio. They just need access. Paste a list of emails to add a whole class at once.
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <b>Paid, but enrolment failed</b>
              The money left their account but the course never appeared. If their checkout is listed, pick it and we ask Paystack to confirm it. Otherwise record
              the amount and reference yourself.
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <b>No account yet?</b>
              Invite them by email from <Link href={invite}>Students › Add students</Link>. The course is waiting when they sign up.
            </div>
          </li>
        </ol>
      </aside>
      )}
    </div>
  );
}

function CoursePicker({ courses, value, onChange }: { courses: Course[]; value: Course | null; onChange: (c: Course | null) => void }) {
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (t ? courses.filter((c) => c.title.toLowerCase().includes(t)) : courses).slice(0, 8);
  }, [q, courses]);

  if (value)
    return (
      <div className="et-field">
        <label>Course</label>
        <div className="et-en-chosen">
          <span className="et-en-icon">
            <BookOpen size={16} />
          </span>
          <div>
            <b>{value.title}</b>
            <small>
              {value.price}
              {value.draft ? " · Not published" : ""}
            </small>
          </div>
          <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => onChange(null)}>
            <X size={14} /> Change
          </button>
        </div>
      </div>
    );

  return (
    <div className="et-field">
      <label htmlFor="en-course">Course</label>
      <div className="et-en-search">
        <Search size={15} />
        <input id="en-course" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses by title" autoComplete="off" />
      </div>
      <ul className="et-en-results">
        {matches.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onChange(c)}>
              <b>{c.title}</b>
              <small>
                {c.price}
                {c.draft ? " · Not published" : ""}
              </small>
            </button>
          </li>
        ))}
        {!matches.length && <li className="et-en-empty">No course matches &ldquo;{q}&rdquo;.</li>}
      </ul>
    </div>
  );
}

// Type a name or email to search, or paste several emails to add them all at once.
function StudentSearch({
  picked,
  onAdd,
  find,
  findByEmail,
  invite,
  tutor = false,
}: {
  tutor?: boolean;
  picked: Picked[];
  onAdd: (rows: FoundStudent[]) => void;
  find?: EnrolActions["find"];
  findByEmail: EnrolActions["findByEmail"];
  invite: string;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; rows: FoundStudent[] } | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, start] = useTransition();
  const emails = useMemo(() => [...new Set((q.match(EMAIL) ?? []).map((e) => e.toLowerCase()))], [q]);
  // Without a name search (tutors), any email typed or pasted is looked up exactly.
  const bulk = find ? emails.length > 1 : emails.length > 0;
  const term = q.trim();

  useEffect(() => {
    if (!find || bulk || term.length < 2) return;
    const t = setTimeout(() => start(async () => setFound({ q: term, rows: await find(term) })), 250);
    return () => clearTimeout(t);
  }, [term, bulk, find]);

  const have = new Set(picked.map((p) => p.id));
  const rows = !bulk && found && found.q === term ? found.rows.filter((r) => !have.has(r.id)) : null;

  return (
    <>
      <div className="et-en-search">
        <Search size={15} />
        <input
          id="en-student"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setMissing([]);
          }}
          placeholder={tutor ? "Your students by name, anyone by full email, or paste a list" : "Search by name or email, or paste a list of emails"}
          autoComplete="off"
        />
      </div>
      {bulk && (
        <div className="et-en-bulk">
          <span>
            <Users size={15} /> {emails.length} {emails.length === 1 ? "email" : "emails"}
          </span>
          <button
            type="button"
            className="et-btn et-btn-ghost et-btn-sm"
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await findByEmail(emails.slice(0, MAX));
                onAdd(r.found);
                setMissing(r.missing);
                setQ("");
              })
            }
          >
            {busy ? "Looking up…" : emails.length === 1 ? "Add" : "Add them"}
          </button>
        </div>
      )}
      {missing.length > 0 && (
        <p className="et-flash et-flash-err">
          {missing.length} {missing.length === 1 ? "email has" : "emails have"} no Etivio account: {missing.slice(0, 5).join(", ")}
          {missing.length > 5 ? " …" : ""}. <Link href={invite}>Invite them by email</Link> instead.
        </p>
      )}
      {find && !bulk && term.length >= 2 && (
        <ul className="et-en-results">
          {!rows && <li className="et-en-empty">Searching…</li>}
          {rows?.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="et-en-person"
                onClick={() => {
                  onAdd([s]);
                  setQ("");
                }}
              >
                <Avatar s={s} />
                <span>
                  <b>{s.name || s.email}</b>
                  <small>{s.email}</small>
                </span>
              </button>
            </li>
          ))}
          {rows && !rows.length && (
            <li className="et-en-empty">
              {found!.rows.length ? (
                "Everyone matching is already picked."
              ) : (
                tutor && !term.includes("@") ? (
                  <>
                    None of your students match &ldquo;{term}&rdquo;. Someone new? Type their full email address, or <Link href={invite}>invite them by email</Link>.
                  </>
                ) : (
                  <>
                    Nobody on Etivio matches &ldquo;{term}&rdquo;. <Link href={invite}>Invite them by email</Link> instead.
                  </>
                )
              )}
            </li>
          )}
        </ul>
      )}
    </>
  );
}

function Avatar({ s }: { s: FoundStudent }) {
  const letter = (s.name || s.email).trim().charAt(0).toUpperCase();
  return s.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="et-en-avatar" src={s.avatar} alt="" />
  ) : (
    <span className="et-en-avatar">{letter}</span>
  );
}

// One student's payment: their unpaid checkout for this course (Paystack confirms it), or the amount and reference.
function PaidRow({ student, check }: { student: FoundStudent; check: NonNullable<EnrolmentCheck> }) {
  const [orderId, setOrderId] = useState(check.orders[0]?.id ?? "manual");
  const manual = orderId === "manual";
  const id = student.id;
  return (
    <fieldset className="et-en-payment">
      <legend>
        <Avatar s={student} />
        <span>
          <b>{student.name || student.email}</b>
          <small>{student.email}</small>
        </span>
      </legend>
      <input type="hidden" name={`order_id:${id}`} value={orderId} />
      {check.orders.length > 0 && (
        <div className="et-en-orders">
          {check.orders.map((o) => (
            <label key={o.id} className={`et-en-order${orderId === o.id ? " is-on" : ""}`}>
              <input type="radio" name={`pick:${id}`} checked={orderId === o.id} onChange={() => setOrderId(o.id)} />
              <span>
                <b>
                  {o.reference} · {formatMoney(o.totalMinor, o.currency)}
                </b>
                <small>
                  {formatDate(o.createdAt)} · marked {o.status === "failed" ? "failed" : "unpaid"} · Paystack confirms it
                </small>
              </span>
            </label>
          ))}
          <label className={`et-en-order${manual ? " is-on" : ""}`}>
            <input type="radio" name={`pick:${id}`} checked={manual} onChange={() => setOrderId("manual")} />
            <span>
              <b>Record the payment myself</b>
              <small>Bank transfer, or a payment not listed here</small>
            </span>
          </label>
        </div>
      )}
      {manual && (
        <div className="et-en-row">
          <div className="et-field">
            <label htmlFor={`en-amount-${id}`}>Amount paid (₦)</label>
            <input id={`en-amount-${id}`} name={`amount:${id}`} inputMode="decimal" defaultValue={check.priceMinor ? String(check.priceMinor / 100) : ""} required />
          </div>
          <div className="et-field">
            <label htmlFor={`en-ref-${id}`}>Payment reference</label>
            <input id={`en-ref-${id}`} name={`reference:${id}`} maxLength={120} placeholder="Paystack, bank or receipt reference" required />
          </div>
        </div>
      )}
    </fieldset>
  );
}

function EnrolButton({ disabled, paid, count }: { disabled: boolean; paid: boolean; count: number }) {
  const { pending } = useFormStatus();
  const label = paid
    ? count > 1
      ? `Record ${count} payments and enrol`
      : "Record payment and enrol"
    : count > 1
      ? `Enrol ${count} students`
      : "Enrol student";
  return (
    <button type="submit" className="et-btn et-btn-primary" disabled={disabled || pending}>
      <UserPlus size={15} /> {pending ? "Enrolling…" : label}
    </button>
  );
}
