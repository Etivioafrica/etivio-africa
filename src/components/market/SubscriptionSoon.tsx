// Shown beside a course's price while subscriptions aren't open yet: a disabled choice, so sellers know it's coming.
export function SubscriptionSoon() {
  return (
    <div className="et-field" aria-disabled="true">
      <label>
        Subscription pricing <span className="et-tag">Coming soon</span>
      </label>
      <small className="et-muted">Charge monthly or yearly for ongoing access to this course. We&apos;ll tell you when it opens.</small>
    </div>
  );
}
