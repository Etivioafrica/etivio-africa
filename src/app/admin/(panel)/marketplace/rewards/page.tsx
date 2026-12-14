import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/format";
import { milestoneAt } from "@/lib/seller-badges";
import { markRewardSent } from "./actions";

export const metadata = { title: "Seller rewards" };

export default function RewardsPage() {
  return (
    <div className="et-page">
      <div className="et-page-head">
        <div>
          <p className="et-set-crumb">
            <Link href="/admin/marketplace">Marketplace</Link> <span>/</span> Seller rewards
          </p>
          <h1>Seller rewards</h1>
          <p>What sellers have earned for reaching sales milestones. Send the posted ones to the address they gave, then mark them sent.</p>
        </div>
      </div>
      <Suspense fallback={<div className="et-skel" style={{ height: 320 }} />}>
        <Rewards />
      </Suspense>
    </div>
  );
}

async function Rewards() {
  const { db } = await requireAdmin("marketplace");
  const { data } = await db
    .from("seller_rewards")
    .select("id, user_id, milestone, reward, ships, status, recipient_name, phone, address, city, state, country, note, shipped_at, created_at, seller:profiles!seller_rewards_user_id_fkey(full_name, username)")
    .order("status", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(200);
  const rows = data ?? [];
  const open = rows.filter((r) => r.status !== "shipped");
  const done = rows.filter((r) => r.status === "shipped");

  return (
    <>
      <section className="et-card">
        <div className="et-card-head">
          <h2>To send</h2>
          <span className="et-muted">{open.length}</span>
        </div>
        {open.length ? (
          <table className="et-table">
            <tbody>
              {open.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.seller?.full_name || "Seller"}</b>
                    {r.seller?.username && <small className="et-muted"> @{r.seller.username}</small>}
                    <br />
                    <small>
                      {milestoneAt(r.milestone)?.name}: {r.reward}
                    </small>
                  </td>
                  <td>
                    {r.ships ? (
                      r.status === "ready" ? (
                        <small>
                          {r.recipient_name}, {r.phone}
                          <br />
                          {[r.address, r.city, r.state, r.country].filter(Boolean).join(", ")}
                        </small>
                      ) : (
                        <small className="et-muted">Waiting for the seller&apos;s address</small>
                      )
                    ) : (
                      <small className="et-muted">Not posted. Contact the seller.</small>
                    )}
                  </td>
                  <td className="et-td-right">
                    {(!r.ships || r.status === "ready") && (
                      <form action={markRewardSent} className="et-inline" style={{ justifyContent: "flex-end" }}>
                        <input type="hidden" name="id" value={r.id} />
                        <input name="note" placeholder="Tracking or note (optional)" maxLength={500} />
                        <button type="submit" className="et-btn et-btn-primary et-btn-sm">
                          Mark sent
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="et-empty">Nothing waiting. Rewards show up here when a seller reaches a milestone.</p>
        )}
      </section>
      {done.length > 0 && (
        <section className="et-card">
          <div className="et-card-head">
            <h2>Sent</h2>
            <span className="et-muted">{done.length}</span>
          </div>
          <table className="et-table">
            <tbody>
              {done.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.seller?.full_name || "Seller"}</b>
                    <br />
                    <small>{r.reward}</small>
                  </td>
                  <td>
                    <small className="et-muted">{r.shipped_at ? formatDate(r.shipped_at) : ""}</small>
                  </td>
                  <td>
                    <small className="et-muted">{r.note}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
