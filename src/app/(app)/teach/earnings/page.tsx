import { redirect } from "next/navigation";
import { Banknote, Clock, HandCoins, Link2, Wallet } from "lucide-react";
import { PageHead, Stat, Status } from "@/components/dash/ui";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ITEM_TYPES } from "@/lib/marketplace";
import { getCurrentUser } from "@/lib/auth";
import { canEarn } from "@/lib/roles";
import Link from "next/link";
import { compactMoney, formatDate, formatMoney } from "@/lib/format";
import { MIN_WITHDRAWAL_MINOR } from "@/lib/payouts";
import { WithdrawForm } from "./WithdrawForm";
import { featureOn } from "@/lib/data/features";
import { awardSellerBadges, getSellerProgress } from "@/lib/data/seller-badges";
import { SellerBadges } from "./SellerBadges";

export const metadata = { title: "Earnings" };

export default async function Earnings() {
  const user = await getCurrentUser();
  if (!canEarn(user.roles)) redirect("/teach");
  const supabase = await createClient();
  // Catches up on any badge earned before badges existed (does nothing when there's nothing new).
  await awardSellerBadges(user.id);
  const progress = await getSellerProgress(user.id);
  // Sales of their own courses and products. Product tables aren't readable by tutors directly, so this goes through
  // the server, filtered to this tutor.
  const db = createAdminClient();
  const [{ data: sales }, { data: payouts }, { data: settings }, { data: available }, { data: account }, { data: held }, { data: nextAt }] = await Promise.all([
    createAdminClient()
      .from("payments")
      .select("id, amount_minor, instructor_share_minor, currency, status, paid_at, created_at, coach_booking_id, sale_source, course:courses(title), product:products(title, kind)")
      .eq("instructor_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("payouts").select("id, amount_minor, status, reference, paid_at, created_at").eq("instructor_id", user.id).order("created_at", { ascending: false }),
    supabase.from("platform_settings").select("commission_percent, author_link_commission_percent, book_commission_percent, book_link_commission_percent").single(),
    db.rpc("payout_available", { p_user: user.id }),
    db.from("payout_accounts").select("bank_name, account_number, verified_at").eq("user_id", user.id).maybeSingle(),
    db.rpc("payout_held", { p_user: user.id }),
    db.rpc("next_withdrawal_at", { p_user: user.id }),
  ]);
  const heldMinor = Math.max(0, Number(held ?? 0));
  const availableMinor = Math.max(0, Number(available ?? 0));
  const canWithdraw = await featureOn("withdrawals");

  const ok = (sales ?? []).filter((s) => s.status === "success");
  const earned = ok.reduce((n, s) => n + s.instructor_share_minor, 0);
  const paid = (payouts ?? []).filter((p) => p.status === "paid").reduce((n, p) => n + p.amount_minor, 0);
  const scheduled = (payouts ?? []).filter((p) => p.status === "pending").reduce((n, p) => n + p.amount_minor, 0);
  const share = 100 - Number(settings?.commission_percent ?? 50);
  const linkShare = 100 - Number(settings?.author_link_commission_percent ?? 20);
  const bookShare = 100 - Number(settings?.book_commission_percent ?? 20);
  const bookLinkShare = 100 - Number(settings?.book_link_commission_percent ?? 10);
  const viaLink = ok.filter((s) => s.sale_source === "author_link");

  return (
    <div className="et-page">
      <PageHead title="Earnings" sub={`You keep ${linkShare}% of sales through your own share link and ${share}% of sales Etivio brings in. Copy your link from any course in Courses. For books you keep ${bookShare}%, or ${bookLinkShare}% through your own link.`} />
      <div className="et-stats et-earn-stats">
        <Stat label="Available to withdraw" value={compactMoney(availableMinor)} icon={HandCoins} hint="Group buys still filling and sessions not yet held aren't counted yet" />
        <Stat label="Held" value={compactMoney(heldMinor)} icon={Clock} hint="Product sales are held 7 days (and pre-orders until they are delivered), then move to available" />
        <Stat label="Total earned" value={compactMoney(earned)} icon={Wallet} />
        <Stat label="Waiting to be paid" value={compactMoney(scheduled)} icon={Clock} />
        <Stat label="Paid to you" value={compactMoney(paid)} icon={Banknote} />
        <Stat label="Sales from your link" value={String(viaLink.length)} icon={Link2} hint={`Earned ${compactMoney(viaLink.reduce((n, s) => n + s.instructor_share_minor, 0))} at ${linkShare}%`} />
      </div>
      <SellerBadges progress={progress} defaultName={user.name} />
      {canWithdraw && (
      <section className="et-card et-card-pad et-wd-card">
        {account?.verified_at ? (
          <WithdrawForm availableMinor={availableMinor} minMinor={MIN_WITHDRAWAL_MINOR} bank={`${account.bank_name} (••••${account.account_number.slice(-4)})`} nextAt={nextAt ? String(nextAt) : null} />
        ) : (
          <div className="et-wd-setup">
            <b>Add your bank account to withdraw</b>
            <p>We check the account with your bank, then you can withdraw what you&apos;ve earned.</p>
            <Link href="/settings/billing" className="et-btn et-btn-primary et-btn-sm">
              Add bank account
            </Link>
          </div>
        )}
      </section>
      )}
      <div className="et-grid-2">
        <section className="et-card">
          <div className="et-card-head">
            <h2>Sales</h2>
            <span className="et-muted">{ok.length}</span>
          </div>
          {sales?.length ? (
            <table className="et-table">
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.course?.title ?? s.product?.title ?? (s.coach_booking_id ? "Coaching session" : "Sale")}</b>
                      <small>
                        {s.product ? `${ITEM_TYPES[s.product.kind].label} · ` : s.coach_booking_id ? "1-on-1 · " : "Course · "}
                        {formatDate(s.paid_at ?? s.created_at)} · sold for {formatMoney(s.amount_minor, s.currency)}
                        {s.sale_source === "author_link" ? ` · Your link, ${linkShare}%` : s.sale_source === "etivio" ? ` · Etivio, ${share}%` : ""}
                      </small>
                    </td>
                    <td className="et-td-right et-money">{formatMoney(s.instructor_share_minor, s.currency)}</td>
                    <td>
                      <Status value={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="et-empty">No sales yet. Sales of your paid courses and marketplace products show up here.</p>
          )}
        </section>
        <section className="et-card">
          <div className="et-card-head">
            <h2>Payouts</h2>
          </div>
          {payouts?.length ? (
            <table className="et-table">
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <b>{formatMoney(p.amount_minor)}</b>
                      <small>
                        {p.status === "pending" ? "Requested" : p.status === "paid" ? "Paid" : "Cancelled"} · {formatDate(p.paid_at ?? p.created_at)}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </small>
                    </td>
                    <td>
                      <Status value={p.status} />
                    </td>
                    <td>{p.paid_at ? formatDate(p.paid_at) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="et-empty">No payouts yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
