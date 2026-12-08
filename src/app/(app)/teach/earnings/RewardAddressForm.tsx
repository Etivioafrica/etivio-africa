"use client";
import { useActionState } from "react";
import { saveRewardAddress, type RewardState } from "./reward-actions";

export function RewardAddressForm({ rewardId, defaultName }: { rewardId: number; defaultName: string }) {
  const [state, action, pending] = useActionState<RewardState, FormData>(saveRewardAddress, null);
  return (
    <form action={action}>
      <input type="hidden" name="milestone" value={rewardId} />
      <input name="recipient_name" placeholder="Full name" defaultValue={defaultName} maxLength={120} required />
      <input name="phone" placeholder="Phone number" maxLength={40} required />
      <input className="et-sb-wide" name="address" placeholder="Street address" maxLength={400} required />
      <input name="city" placeholder="City" maxLength={80} required />
      <input name="state" placeholder="State or region" maxLength={80} />
      <input name="country" placeholder="Country" maxLength={60} required />
      <div className="et-sb-wide">
        <button type="submit" className="et-btn et-btn-primary et-btn-sm" disabled={pending}>
          {pending ? "Saving…" : "Save address"}
        </button>
        {state?.error && <p className="et-gb-error">{state.error}</p>}
        {state?.ok && <p className="et-wd-ok">{state.ok}</p>}
      </div>
    </form>
  );
}
