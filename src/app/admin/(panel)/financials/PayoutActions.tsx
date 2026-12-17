"use client";
import { useState } from "react";
import { Send } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { sendPayout, setPayoutStatus } from "./actions";

// A waiting payout's actions: send it through Paystack (the usual way), or record one paid by hand, or cancel it.
export function PayoutActions({ id, sending, failed = false }: { id: string; sending: boolean; failed?: boolean }) {
  const [byHand, setByHand] = useState(false);
  if (sending) return null;
  return (
    <div className="et-po-actions">
      <ActionForm action={sendPayout} className="et-po-send">
        <input type="hidden" name="id" value={id} />
        <SubmitButton className="et-btn et-btn-primary et-btn-sm">
          <Send size={14} /> {failed ? "Retry send" : <>Approve &amp; send</>}
        </SubmitButton>
      </ActionForm>
      {byHand ? (
        <form action={setPayoutStatus} className="et-po-hand">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value="paid" />
          <input name="reference" className="et-input et-wd-ref" placeholder="Transfer ref (optional)" aria-label="Transfer reference" />
          <button type="submit" className="et-btn et-btn-success et-btn-sm">
            Mark paid
          </button>
        </form>
      ) : (
        <button type="button" className="et-btn et-btn-ghost et-btn-sm" onClick={() => setByHand(true)}>
          Paid by hand
        </button>
      )}
      <form action={setPayoutStatus}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="status" value="cancelled" />
        <button type="submit" className="et-btn et-btn-ghost et-btn-sm">
          Cancel
        </button>
      </form>
    </div>
  );
}
