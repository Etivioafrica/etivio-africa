import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpenText, Plus } from "lucide-react";
import { EmptyMini, PageHead } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { campusOn } from "@/lib/data/campus";
import { COUNTRIES, isCountry } from "@/lib/countries";
import { listCases } from "@/lib/data/case-studies";
import { SECTORS, STAGES, isSector, isStage } from "@/lib/data/case-studies-shared";
import { CaseCard } from "./CaseCard";
import "./playbook.css";

export const metadata = { title: "Business Playbook" };

type SP = { q?: string; sector?: string; country?: string; stage?: string; tab?: string };
type Props = { searchParams: Promise<SP> };

export default function PlaybookPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <PageHead
        title="Business Playbook"
        sub="Real case studies from people running businesses: what it cost, what went wrong, what they learned."
      >
        <Link href="/highway/playbook/new" className="et-btn et-btn-primary">
            <Plus size={15} />
            Write a case study
          </Link>
      </PageHead>
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: Props) {
  const [sp, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!(await campusOn())) redirect("/learn");
  const mine = sp.tab === "mine";
  const f = {
    q: sp.q?.trim().replace(/\s+/g, " ").slice(0, 80) || undefined,
    sector: isSector(sp.sector) ? sp.sector : undefined,
    country: isCountry(sp.country) ? sp.country : undefined,
    stage: isStage(sp.stage) ? sp.stage : undefined,
    mine: mine ? user.id : undefined,
  };
  const items = await listCases(f);
  const filtered = !!(f.q || f.sector || f.country || f.stage);

  return (
    <>
      <form className="et-pb-filters" action="/highway/playbook">
        {mine && <input type="hidden" name="tab" value="mine" />}
        <input className="et-input" name="q" defaultValue={f.q} placeholder="Search case studies" aria-label="Search case studies" />
        <select className="et-input" name="sector" defaultValue={f.sector ?? ""} aria-label="Sector">
          <option value="">Any sector</option>
          {SECTORS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <select className="et-input" name="country" defaultValue={f.country ?? ""} aria-label="Country">
          <option value="">Any country</option>
          {COUNTRIES.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <select className="et-input" name="stage" defaultValue={f.stage ?? ""} aria-label="Stage">
          <option value="">Any stage</option>
          {STAGES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <button type="submit" className="et-btn et-btn-ghost">Filter</button>
        <nav className="et-cm-seg">
          <Link href="/highway/playbook" className={!mine ? "is-on" : undefined}>All</Link>
          <Link href="/highway/playbook?tab=mine" className={mine ? "is-on" : undefined}>Mine</Link>
        </nav>
      </form>

      {items.length ? (
        <div className="et-pb-grid">
          {items.map((c) => (
            <CaseCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <section className="et-card">
          <EmptyMini icon={BookOpenText} title={filtered ? "No case studies match" : mine ? "You haven't written one yet" : "No case studies yet"} action={{ href: "/highway/playbook/new", label: "Write a case study" }}>
            {filtered ? "Try another sector or country, or clear the filters." : "Share what starting or running your business really took. It helps the next person."}
          </EmptyMini>
        </section>
      )}
    </>
  );
}
