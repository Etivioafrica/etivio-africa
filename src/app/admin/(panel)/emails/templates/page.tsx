import { Suspense } from "react";
import Link from "next/link";
import { PenLine } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { TEMPLATES } from "@/lib/email/registry";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Email templates" };

type Tab = "all" | "ceo" | "app" | "auth";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ceo", label: "From the CEO" },
  { id: "app", label: "Sent by the app" },
  { id: "auth", label: "Sign-in and account" },
];

export default function EmailTemplates({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <div className="et-page">
      <p className="et-set-crumb">
        <Link href="/admin/emails">Emails</Link> <span>/</span> Templates
      </p>
      <div className="et-page-head">
        <div>
          <h1>Email templates</h1>
          <p>Open any email to change its design in the drag-and-drop editor. Emails you haven&apos;t customised use the built-in design.</p>
        </div>
      </div>
      <nav className="et-seg" aria-label="Email groups" style={{ marginBottom: 14 }}>
        <Suspense fallback={null}>
          <Tabs searchParams={searchParams} />
        </Suspense>
      </nav>
      <Suspense fallback={<div className="et-skel" style={{ height: 480 }} />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const tabOf = (v?: string): Tab => (TABS.some((t) => t.id === v) ? (v as Tab) : "all");

async function Tabs({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = tabOf((await searchParams).tab);
  return TABS.map((t) => (
    <Link key={t.id} href={t.id === "all" ? "/admin/emails/templates" : `/admin/emails/templates?tab=${t.id}`} className={t.id === tab ? "is-on" : undefined} replace>
      {t.label}
    </Link>
  ));
}

async function List({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = tabOf((await searchParams).tab);
  const { db } = await requireAdmin("emails");
  const { data: saved } = await db.from("email_templates").select("key, subject, updated_at");
  const byKey = new Map((saved ?? []).map((s) => [s.key, s]));

  // The CEO letters get their own section, so the app section holds the rest.
  const groups = (["ceo", "app", "auth"] as const).filter((g) => tab === "all" || tab === g);
  const rows = (g: "ceo" | "app" | "auth") => TEMPLATES.filter((t) => (g === "ceo" ? t.from === "ceo" : t.group === g && t.from !== "ceo"));
  return groups.map((g) => (
    <section key={g} className="et-card">
      <div className="et-card-head">
        <h2>{g === "ceo" ? "From the CEO" : g === "app" ? "Sent by the app" : "Sign-in and account"}</h2>
        <span className="et-muted" style={{ fontSize: 12.5 }}>
          {g === "ceo" ? "Personal letters in the CEO's voice" : g === "app" ? "Courses, support and announcements" : "Sent by Supabase"}
        </span>
      </div>
      <div className="et-table-wrap">
        <table className="et-table et-tpl-list">
          <thead>
            <tr>
              <th>Email</th>
              <th>Subject</th>
              <th>Design</th>
              <th>Last edited</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rows(g).map((t) => {
              const s = byKey.get(t.key);
              return (
                <tr key={t.key}>
                  <td>
                    <Link href={`/admin/emails/templates/${t.key}`} className="et-tpl-name">
                      {t.label}
                    </Link>
                    <small>{t.when}</small>
                  </td>
                  <td className="et-tpl-subject">{s?.subject ?? t.subject}</td>
                  <td>
                    <span className={`et-tag${s ? "" : " is-muted"}`}>{s ? "Customised" : "Built-in"}</span>
                  </td>
                  <td className="et-muted" style={{ whiteSpace: "nowrap" }}>
                    {s ? formatDateTime(s.updated_at) : "Never"}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <Link href={`/admin/emails/templates/${t.key}`} className="et-btn et-btn-ghost et-btn-sm">
                      <PenLine size={13} /> Edit
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  ));
}
