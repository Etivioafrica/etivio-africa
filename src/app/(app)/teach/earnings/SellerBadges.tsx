import { Award, Gift, Lock } from "lucide-react";
import { MILESTONES, STATUS_LABEL, milestoneAt, nextMilestone } from "@/lib/seller-badges";
import type { SellerProgress } from "@/lib/data/seller-badges";
import { RewardAddressForm } from "./RewardAddressForm";

// The seller's badges, what's next, and any reward they've earned.
export function SellerBadges({ progress, defaultName }: { progress: SellerProgress; defaultName: string }) {
  const earned = new Set(progress.earned.map((b) => b.at));
  const next = nextMilestone(progress.sales);
  return (
    <section className="et-card et-card-pad">
      <div className="et-card-head" style={{ padding: 0, marginBottom: 12 }}>
        <h2>
          <Award size={16} style={{ verticalAlign: "-2px" }} /> Seller badges
        </h2>
        <span className="et-muted">{progress.sales.toLocaleString()} {progress.sales === 1 ? "sale" : "sales"}</span>
      </div>
      <div className="et-sb-grid">
        {MILESTONES.map((m) => (
          <div key={m.at} className={`et-sb${earned.has(m.at) ? "" : " is-locked"}`}>
            {earned.has(m.at) ? <Award size={18} /> : <Lock size={18} />}
            <b>{m.name}</b>
            <small>{m.at.toLocaleString()} {m.at === 1 ? "sale" : "sales"}</small>
            {m.reward && (
              <small>
                <Gift size={11} style={{ verticalAlign: "-1px" }} /> {m.reward.label}
              </small>
            )}
          </div>
        ))}
      </div>
      {next && (
        <p className="et-muted" style={{ marginTop: 12 }}>
          {next.left.toLocaleString()} more {next.left === 1 ? "sale" : "sales"} to <b>{next.milestone.name}</b>.
        </p>
      )}
      {progress.rewards.map((r) => (
        <div key={r.milestone} className="et-sb-reward">
          <b>
            <Gift size={15} style={{ verticalAlign: "-2px" }} /> {milestoneAt(r.milestone)?.name}: {r.reward}
          </b>
          {r.status === "shipped" ? (
            <small className="et-muted">Sent{r.shippedAt ? ` on ${new Date(r.shippedAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}` : ""}. Thank you for selling on Etivio.</small>
          ) : r.ships ? (
            <>
              <small className="et-muted">{r.status === "ready" ? `${STATUS_LABEL.ready}. You can still change the address until it's sent.` : "Tell us where to send it."}</small>
              <RewardAddressForm rewardId={r.milestone} defaultName={defaultName} />
            </>
          ) : (
            <small className="et-muted">The Etivio team will be in touch with you about this.</small>
          )}
        </div>
      ))}
    </section>
  );
}
