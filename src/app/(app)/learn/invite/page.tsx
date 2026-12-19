import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Clock, Gift, GraduationCap, MousePointerClick, Share2, ShoppingBag, UserPlus, Users, Wallet } from "lucide-react";
import { Avatar } from "@/components/dash/Avatar";
import { PageHead, StatStrip } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { featureOn } from "@/lib/data/features";
import { inviteUrl, myReferralStats, myReferrals, recordDevice, referralTerms } from "@/lib/data/referrals";
import { formatDate, formatMoney } from "@/lib/format";
import { InviteShare } from "./InviteShare";

export const metadata = { title: "Invite friends" };

export default function InvitePage() {
  return (
    <div className="et-page">
      <PageHead title="Invite friends" sub="Share your link. When a friend buys their first course, you both get wallet credit to spend on courses." />
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  // Only while Invite friends is on (Settings → Features).
  if (!(await featureOn("referrals"))) notFound();
  const user = await getCurrentUser();
  const [r, terms, stats] = await Promise.all([myReferrals(user.id), referralTerms(), myReferralStats(user.id), recordDevice(user.id).catch(() => {})]);
  const url = inviteUrl(r.code);
  const cap = formatMoney(terms.capMinor);

  return (
    <>
      <div className="et-wl-grid">
        <section className="et-wl-card et-inv-card">
          <div className="et-wl-card-top">
            <span className="et-wl-icon">
              <Gift size={20} />
            </span>
            <span className="et-wl-brand">Invite and earn</span>
          </div>
          <b className="et-inv-headline">Get {terms.percent}% of your friend&apos;s first course</b>
          <small>Up to {cap} per friend, straight into your Etivio wallet.{terms.friendPercent > 0 ? ` They get ${terms.friendPercent}% back too.` : ""}</small>
          <InviteShare
            url={url}
            cardUrl={`/r/${r.code}/card`}
            messages={[
              "I'm learning on Etivio. Join me with my link:",
              "Found practical courses from instructors across Africa, with certificates. Have a look:",
              "Want to learn a skill this month? I'm using Etivio. Start here:",
              "Teaching something you know? You can sell courses on Etivio. Join with my link:",
            ]}
          />
        </section>
        <section className="et-card et-card-pad">
          <h2 className="et-inv-how-title">How it works</h2>
          <ol className="et-inv-steps">
            <li>
              <span>
                <Share2 size={16} />
              </span>
              <div>
                <b>Share your link</b>
                <small>Send it on WhatsApp, X or anywhere. Any Etivio page link with <b className="et-inv-code">?ref={r.code}</b> works too.</small>
              </div>
            </li>
            <li>
              <span>
                <UserPlus size={16} />
              </span>
              <div>
                <b>Your friend signs up</b>
                <small>They create a free account through your link. You&apos;ll get a notification.</small>
              </div>
            </li>
            <li>
              <span>
                <Wallet size={16} />
              </span>
              <div>
                <b>You both earn</b>
                <small>
                  When they buy their first course within {terms.days} days, you get {terms.percent}% of what they paid{terms.friendPercent > 0 ? ` and they get ${terms.friendPercent}% back` : ""}.
                  {terms.holdDays > 0 ? ` The credit lands ${terms.holdDays} days later, once the refund window has passed.` : ""}
                </small>
              </div>
            </li>
            {terms.tutorPercent > 0 && (
              <li>
                <span>
                  <GraduationCap size={16} />
                </span>
                <div>
                  <b>Invite a tutor or coach</b>
                  <small>
                    If someone you invite starts selling on Etivio, you get {terms.tutorPercent}% of their sales for their first {terms.tutorDays} days of selling. It comes out of Etivio&apos;s fee, never theirs.
                  </small>
                </div>
              </li>
            )}
          </ol>
        </section>
      </div>

      <StatStrip
        items={[
          { label: "Link clicks", value: stats.clicks, icon: MousePointerClick },
          { label: "Friends joined", value: r.friends.length, icon: Users },
          { label: "Bought a course", value: new Set([...stats.paidFriends, ...r.friends.filter((f) => f.earnedMinor > 0).map((f) => f.id)]).size, icon: ShoppingBag },
          { label: "You've earned", value: formatMoney(r.earnedMinor + stats.tutorPaidMinor - stats.clawedMinor), icon: Wallet, href: "/learn/wallet" },
          { label: "On its way", value: formatMoney(stats.pendingMinor), icon: Clock, hint: terms.holdDays > 0 ? `Lands ${terms.holdDays} days after the purchase` : undefined },
        ]}
      />

      {stats.rewards.length > 0 && (
        <section className="et-card" style={{ marginTop: 16 }}>
          <div className="et-card-head">
            <h2>Your rewards</h2>
          </div>
          <ul className="et-wl-history">
            {stats.rewards.map((w) => (
              <li key={w.id}>
                <span className="et-wl-what">
                  <b>{w.kind === "tutor_sale" ? `A sale by ${w.friendName}` : `${w.friendName}'s first course`}</b>
                  <small>{w.status === "paid" ? `Paid ${formatDate(w.paidAt)}` : `Lands ${formatDate(w.releaseAt)}`}{w.clawedMinor > 0 ? ` · ${formatMoney(w.clawedMinor)} taken back after a refund` : ""}</small>
                </span>
                {w.status === "paid" ? <b className="et-wallet-in">+{formatMoney(w.amountMinor - w.clawedMinor)}</b> : <span className="et-inv-wait">{formatMoney(w.amountMinor)} pending</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="et-card" style={{ marginTop: 16 }}>
        <div className="et-card-head">
          <h2>Friends you invited</h2>
        </div>
        {r.friends.length ? (
          <ul className="et-wl-history">
            {r.friends.map((f) => (
              <li key={f.id}>
                <Avatar src={f.avatarUrl} initial={f.name.charAt(0).toUpperCase()} seed={f.seed} className="et-inv-avatar" />
                <span className="et-wl-what">
                  <b>{f.name}</b>
                  <small>Joined {formatDate(f.joinedAt)}</small>
                </span>
                {f.earnedMinor > 0 ? <b className="et-wallet-in">+{formatMoney(f.earnedMinor)}</b> : stats.paidFriends.has(f.id) ? <span className="et-inv-wait">Reward pending</span> : <span className="et-inv-wait">Not bought yet</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="et-card-pad et-muted">No one yet. Friends who sign up with your link show up here.</p>
        )}
      </section>
    </>
  );
}
