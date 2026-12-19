import { Suspense } from "react";
import Link from "next/link";
import { Clock, Gift, GraduationCap, MousePointerClick, Percent, ShieldAlert, ShoppingBag, UserPlus } from "lucide-react";
import { Stat } from "@/components/dash/ui";
import { requireAdmin } from "@/lib/admin";
import { referralFunnel, referralTerms } from "@/lib/data/referrals";
import { countryName } from "@/lib/countries";
import { compactMoney, formatDate, formatMoney } from "@/lib/format";

export const metadata = { title: "Referrals" };

const PERIODS = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "12 months" },
] as const;

type Props = { searchParams: Promise<{ days?: string }> };

export default function ReferralsPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <h1>Referrals</h1>
          <p>People who joined through someone&apos;s invite link, and the wallet credit paid when they bought their first course.</p>
        </div>
        <Link href="/admin/settings/platform" className="et-btn et-btn-ghost">
          Reward settings
        </Link>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 360 }} />}>
        <Funnel searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="et-skel" style={{ height: 480 }} />}>
        <Referrals />
      </Suspense>
    </div>
  );
}

// The funnel for a period: clicks on invite links, sign-ups, friends who paid, credit paid and on hold, by country,
// and rewards the fraud checks stopped (migration 0093).
async function Funnel({ searchParams }: Props) {
  await requireAdmin("financials");
  const sp = await searchParams;
  const days = PERIODS.find((p) => String(p.days) === sp.days)?.days ?? 30;
  const since = new Date(clock() - days * 86_400_000).toISOString();
  const f = await referralFunnel(since);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "0%");

  return (
    <>
      <div className="et-ref-head">
        <h2>Funnel</h2>
        <nav className="et-cm-seg">
          {PERIODS.map((p) => (
            <Link key={p.days} href={p.days === 30 ? "?" : `?days=${p.days}`} className={days === p.days ? "is-on" : undefined}>
              {p.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="et-stats">
        <Stat label="Link clicks" value={f.clicks} icon={MousePointerClick} />
        <Stat label="Signed up" value={f.signups} icon={UserPlus} hint={`${pct(f.signups, f.clicks)} of clicks`} />
        <Stat label="Paid" value={f.paid} icon={ShoppingBag} hint={`${pct(f.paid, f.signups)} of sign-ups`} />
        <Stat label="Credit paid" value={compactMoney(f.paidMinor)} icon={Gift} />
        <Stat label="On hold" value={compactMoney(f.pendingMinor)} icon={Clock} hint="Waiting for the refund window" />
        <Stat label="Tutor sales" value={f.tutorSales} icon={GraduationCap} hint="Sales by tutors someone invited" />
        <Stat label="Stopped" value={f.stopped} icon={ShieldAlert} hint="Refunded or flagged" />
      </div>

      {f.countries.length > 0 && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>By country</h2>
          </div>
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>Clicks</th>
                  <th>Signed up</th>
                  <th>Paid</th>
                </tr>
              </thead>
              <tbody>
                {f.countries.map((c) => (
                  <tr key={c.country}>
                    <td>{countryName(c.country)}</td>
                    <td>{c.clicks}</td>
                    <td>{c.signups}</td>
                    <td>{c.paid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {f.flagged.length > 0 && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>Stopped by the fraud checks</h2>
          </div>
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Inviter</th>
                  <th>Friend</th>
                  <th>Reward</th>
                  <th>Why</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {f.flagged.map((r) => (
                  <tr key={r.id}>
                    <td>{r.inviter}</td>
                    <td>{r.friend}</td>
                    <td>
                      {formatMoney(r.amountMinor)}
                      <small style={{ display: "block", color: "var(--a-muted)" }}>{r.kind === "tutor_sale" ? "Tutor sale" : r.kind === "cashback" ? "Cash back" : "First purchase"}</small>
                    </td>
                    <td>{r.reason}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

const clock = () => Date.now();

async function Referrals() {
  const { db } = await requireAdmin("financials");
  const [{ data: friends }, { data: credits }, terms] = await Promise.all([
    db.from("profiles").select("id, full_name, username, referred_by, referred_at").not("referred_by", "is", null).order("referred_at", { ascending: false }).limit(5000),
    db.from("wallet_transactions").select("user_id, amount_minor, referral_friend_id").eq("kind", "referral").limit(10000),
    referralTerms(),
  ]);
  const list = friends ?? [];
  const inviterIds = [...new Set(list.map((f) => f.referred_by!))];
  const { data: inviters } = inviterIds.length ? await db.from("profiles").select("id, full_name, username").in("id", inviterIds) : { data: [] };
  const nameOf = (id: string) => {
    const p = (inviters ?? []).find((x) => x.id === id);
    return { name: p?.full_name?.trim() || "Member", handle: p?.username ? `@${p.username}` : "" };
  };

  // Credits to the inviter have referral_friend_id = the friend; the friend's own cash back points at themselves.
  const bought = new Set((credits ?? []).map((c) => c.referral_friend_id).filter(Boolean));
  const paid = (credits ?? []).reduce((n, c) => n + c.amount_minor, 0);
  type Row = { id: string; invited: number; bought: number; earned: number };
  const by = new Map<string, Row>();
  for (const f of list) {
    const r = by.get(f.referred_by!) ?? { id: f.referred_by!, invited: 0, bought: 0, earned: 0 };
    r.invited += 1;
    if (bought.has(f.id)) r.bought += 1;
    by.set(r.id, r);
  }
  for (const c of credits ?? []) if (c.referral_friend_id && c.referral_friend_id !== c.user_id && by.has(c.user_id)) by.get(c.user_id)!.earned += c.amount_minor;
  const top = [...by.values()].sort((a, b) => b.bought - a.bought || b.invited - a.invited).slice(0, 50);
  const converted = list.filter((f) => bought.has(f.id)).length;

  return (
    <>
      <div className="et-ref-head">
        <h2>All time</h2>
      </div>
      <div className="et-stats">
        <Stat label="Joined through invites" value={list.length} icon={UserPlus} hint={`${by.size} ${by.size === 1 ? "person has" : "people have"} invited someone`} />
        <Stat label="Bought a course" value={converted} icon={ShoppingBag} />
        <Stat label="Conversion" value={`${list.length ? Math.round((converted / list.length) * 100) : 0}%`} icon={Percent} hint="Invited people who bought" />
        <Stat label="Credit paid out" value={compactMoney(paid)} icon={Gift} hint={`${terms.percent}% to inviter, ${terms.friendPercent}% to friend, up to ${formatMoney(terms.capMinor)}`} />
      </div>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Top inviters</h2>
        </div>
        {top.length ? (
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Invited</th>
                  <th>Bought</th>
                  <th>Earned</th>
                </tr>
              </thead>
              <tbody>
                {top.map((r) => {
                  const p = nameOf(r.id);
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/admin/users/${r.id}`}>{p.name}</Link>
                        <small style={{ display: "block", color: "var(--a-muted)" }}>{p.handle}</small>
                      </td>
                      <td>{r.invited}</td>
                      <td>{r.bought}</td>
                      <td>
                        <b>{formatMoney(r.earned)}</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="et-card-pad et-muted">No one has joined through an invite link yet. Every learner has one under Invite friends.</p>
        )}
      </section>

      {list.length > 0 && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>Recent sign-ups from invites</h2>
          </div>
          <div className="et-table-wrap">
            <table className="et-table">
              <thead>
                <tr>
                  <th>New member</th>
                  <th>Invited by</th>
                  <th>Joined</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, 50).map((f) => (
                  <tr key={f.id}>
                    <td>
                      <Link href={`/admin/users/${f.id}`}>{f.full_name?.trim() || "New member"}</Link>
                    </td>
                    <td>{nameOf(f.referred_by!).name}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDate(f.referred_at)}</td>
                    <td>{bought.has(f.id) ? <span className="et-status et-status-green">Bought</span> : <span className="et-status et-status-grey">Signed up</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
