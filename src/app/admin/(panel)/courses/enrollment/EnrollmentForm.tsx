"use client";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { BadgeCheck, BookOpen, CheckCircle2, Search, UserCheck, UserPlus, Wallet, X } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/format";
import { checkEnrolment, enrolStudent, findStudents, type EnrolmentCheck, type EnrolState, type FoundStudent } from "./actions";

type Course = { id: string; title: string; price: string; draft: boolean };

// Admin › Courses › Enrollment: pick a course, find the student, say why they're being added.
export function EnrollmentForm({ courses }: { courses: Course[] }) {
  const [state, run] = useActionState<EnrolState, FormData>(enrolStudent, null);
  const [course, setCourse] = useState<Course | null>(null);
  const [student, setStudent] = useState<FoundStudent | null>(null);
  const [kind, setKind] = useState<"offline" | "paid">("offline");
  const [check, setCheck] = useState<EnrolmentCheck>(null);
  const [checking, startCheck] = useTransition();
  const [orderId, setOrderId] = useState("manual");
  // Bumped after each enrolment so the student picker and the payment fields start fresh for the next one.
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState<EnrolState>(null);

  if (state !== seen) {
    setSeen(state);
    if (state?.ok) {
      setStudent(null);
      setCheck(null);
      setRound((n) => n + 1);
    }
  }

  useEffect(() => {
    if (!course || !student) return;
    let live = true;
    startCheck(async () => {
      const c = await checkEnrolment(student.id, course.id);
      if (!live) return;
      setCheck(c);
      setOrderId(c?.orders[0]?.id ?? "manual");
    });
    return () => {
      live = false;
    };
  }, [course, student]);

  const ready = !!course && !!student && !!check && !checking;
  const blocked = !!check?.enrolled && !check.expired;

  return (
    <div className="et-as-layout">
      <form action={run} className="et-card et-card-pad et-as-form">
        <input type="hidden" name="course_id" value={course?.id ?? ""} />
        <input type="hidden" name="user_id" value={student?.id ?? ""} />
        <input type="hidden" name="kind" value={kind} />

        <CoursePicker
          courses={courses}
          value={course}
          onChange={(c) => {
            setCourse(c);
            setCheck(null);
          }}
        />
        <StudentPicker
          key={round}
          value={student}
          onChange={(s) => {
            setStudent(s);
            setCheck(null);
          }}
        />

        {course && student && (checking || !check) && (
          <p className="et-muted" style={{ margin: 0 }}>
            Checking their account…
          </p>
        )}
        {ready && check?.enrolled && (
          <p className={`et-flash ${blocked ? "et-flash-err" : "et-flash-ok"}`}>
            {blocked
              ? `${student!.name || student!.email} already has this course.`
              : "Their access to this course has ended. Enrolling them again starts a fresh access period."}
          </p>
        )}

        {ready && !blocked && (
          <>
            <div className="et-field">
              <label>Why are they being added?</label>
              <div className="et-en-kinds" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={kind === "offline"}
                  className={`et-en-kind${kind === "offline" ? " is-on" : ""}`}
                  onClick={() => setKind("offline")}
                >
                  <UserCheck size={18} />
                  <b>Offline student</b>
                  <span>Taught outside Etivio. They get access; no payment is recorded and nothing counts as revenue.</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={kind === "paid"}
                  className={`et-en-kind${kind === "paid" ? " is-on" : ""}`}
                  onClick={() => setKind("paid")}
                >
                  <Wallet size={18} />
                  <b>Paid, but enrolment failed</b>
                  <span>They paid and never got the course. The payment is recorded as a sale, with the tutor&apos;s share.</span>
                </button>
              </div>
            </div>

            {kind === "offline" ? (
              <label className="et-check">
                <input type="checkbox" name="notify" defaultChecked />
                <span>Email them that they&apos;re enrolled, with a link to the course.</span>
              </label>
            ) : (
              <PaidFields key={`${round}-${course!.id}-${student!.id}`} check={check!} orderId={orderId} setOrderId={setOrderId} />
            )}
          </>
        )}

        {state?.error && <p className="et-flash et-flash-err">{state.error}</p>}
        {state?.ok && (
          <p className="et-flash et-flash-ok">
            <CheckCircle2 size={15} /> {state.ok}
          </p>
        )}
        <EnrolButton disabled={!ready || blocked} paid={kind === "paid"} />
      </form>

      <aside className="et-card et-card-pad">
        <h2 style={{ marginTop: 0, fontSize: 15 }}>Which one to pick</h2>
        <ol className="et-as-steps">
          <li>
            <span>1</span>
            <div>
              <b>Offline student</b>
              You taught them in person or elsewhere and were paid outside Etivio. They just need access.
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <b>Paid, but enrolment failed</b>
              The money left their account but the course never appeared. If their checkout is listed, pick it and we ask Paystack to confirm it. Otherwise
              record the amount and reference yourself.
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <b>No account yet?</b>
              Invite them by email from <Link href="/admin/courses/students/add">Students › Add students</Link>. The course is waiting when they sign up.
            </div>
          </li>
        </ol>
      </aside>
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

function StudentPicker({ value, onChange }: { value: FoundStudent | null; onChange: (s: FoundStudent | null) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{
    q: string;
    rows: FoundStudent[];
  } | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => start(async () => setFound({ q: term, rows: await findStudents(term) })), 250);
    return () => clearTimeout(t);
  }, [q]);

  if (value)
    return (
      <div className="et-field">
        <label>Student</label>
        <div className="et-en-chosen">
          <Avatar s={value} />
          <div>
            <b>{value.name || value.email}</b>
            <small>{value.email}</small>
          </div>
          <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => onChange(null)}>
            <X size={14} /> Change
          </button>
        </div>
      </div>
    );

  const term = q.trim();
  const rows = found && found.q === term ? found.rows : null;
  return (
    <div className="et-field">
      <label htmlFor="en-student">Student</label>
      <div className="et-en-search">
        <Search size={15} />
        <input id="en-student" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" autoComplete="off" />
      </div>
      {term.length >= 2 && (
        <ul className="et-en-results">
          {!rows && <li className="et-en-empty">Searching…</li>}
          {rows?.map((s) => (
            <li key={s.id}>
              <button type="button" className="et-en-person" onClick={() => onChange(s)}>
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
              Nobody on Etivio matches &ldquo;{term}&rdquo;. <Link href="/admin/courses/students/add">Invite them by email</Link> instead.
            </li>
          )}
        </ul>
      )}
    </div>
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

function PaidFields({ check, orderId, setOrderId }: { check: NonNullable<EnrolmentCheck>; orderId: string; setOrderId: (id: string) => void }) {
  const manual = orderId === "manual";
  return (
    <>
      <input type="hidden" name="order_id" value={orderId} />
      {check.orders.length > 0 && (
        <div className="et-field">
          <label>Their checkout for this course</label>
          <div className="et-en-orders">
            {check.orders.map((o) => (
              <label key={o.id} className={`et-en-order${orderId === o.id ? " is-on" : ""}`}>
                <input type="radio" name="order_pick" checked={orderId === o.id} onChange={() => setOrderId(o.id)} />
                <span>
                  <b>
                    {o.reference} · {formatMoney(o.totalMinor, o.currency)}
                  </b>
                  <small>
                    {formatDate(o.createdAt)} · marked {o.status === "failed" ? "failed" : "unpaid"}
                  </small>
                </span>
              </label>
            ))}
            <label className={`et-en-order${manual ? " is-on" : ""}`}>
              <input type="radio" name="order_pick" checked={manual} onChange={() => setOrderId("manual")} />
              <span>
                <b>Record the payment myself</b>
                <small>Bank transfer, or a payment not listed here</small>
              </span>
            </label>
          </div>
          {!manual && <small>We&apos;ll ask Paystack to confirm this payment before enrolling them.</small>}
        </div>
      )}

      {manual && (
        <>
          <div className="et-en-row">
            <div className="et-field">
              <label htmlFor="en-amount">Amount paid (₦)</label>
              <input id="en-amount" name="amount" inputMode="decimal" defaultValue={check.priceMinor ? String(check.priceMinor / 100) : ""} required />
            </div>
            <div className="et-field">
              <label htmlFor="en-ref">Payment reference</label>
              <input id="en-ref" name="reference" maxLength={120} placeholder="Paystack, bank or receipt reference" required />
            </div>
          </div>
          <div className="et-field">
            <label htmlFor="en-note">Note (optional)</label>
            <input id="en-note" name="note" maxLength={500} placeholder="e.g. Paid by transfer to GTBank on 12 Dec" />
          </div>
        </>
      )}
      <p className="et-as-reach">
        <BadgeCheck size={15} /> It counts as a sale: revenue and the tutor&apos;s share are recorded, and they get a receipt by email.
      </p>
    </>
  );
}

function EnrolButton({ disabled, paid }: { disabled: boolean; paid: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="et-btn et-btn-primary" disabled={disabled || pending}>
      <UserPlus size={15} /> {pending ? "Enrolling…" : paid ? "Record payment and enrol" : "Enrol student"}
    </button>
  );
}
