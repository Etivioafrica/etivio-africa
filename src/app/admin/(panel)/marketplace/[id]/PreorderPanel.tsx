"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/dash/useToast";
import { confirmDialog } from "@/components/dash/dialogs";
import { formatPrice } from "@/lib/format";
import type { RefundRow } from "@/lib/data/preorder-refunds";
import { cancelPreorderAction, markPreorderRefundsSent } from "../actions";

// Pre-order controls on the admin product page: cancel one that can't be delivered, and work through the card refunds
// that cancelling leaves to do in Paystack.
export function PreorderPanel({ id, title, canCancel, cannotWhy, buyers, refunds }: { id: string; title: string; canCancel: boolean; cannotWhy?: string; buyers: number; refunds: RefundRow[] }) {
  const router = useRouter();
  const [toast, show] = useToast();
  const [busy, start] = useTransition();
  const [reason, setReason] = useState("");
  const pending = refunds.filter((r) => !r.done && r.cardMinor > 0);
  const owed = pending.reduce((n, r) => n + r.cardMinor, 0);
  const run = (fn: () => Promise<{ ok?: string; error?: string }>) =>
    start(async () => {
      const res = await fn();
      show(res);
      if (!res.error) router.refresh();
    });

  return (
    <div className="et-page" style={{ paddingBottom: 0 }}>
      {toast}
      <section className="et-card et-card-pad" aria-labelledby="preorder-h">
        <h2 id="preorder-h" style={{ marginTop: 0 }}>
          Pre-order
        </h2>
        {canCancel ? (
          <>
            <p className="et-muted" style={{ marginTop: 0 }}>
              {buyers} {buyers === 1 ? "buyer has" : "buyers have"} pre-ordered this. If it can&apos;t be delivered, cancelling stops new sales, refunds every buyer in full, removes their access and emails them. Wallet money goes straight back to their wallets; the card refunds are done in Paystack from the list below.
            </p>
            <div className="et-field">
              <label htmlFor="po-reason">Why is it being cancelled? Buyers are told this.</label>
              <textarea id="po-reason" className="et-input" rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <button
              type="button"
              className="et-btn et-btn-sm et-btn-danger-text"
              disabled={busy || !reason.trim()}
              onClick={async () => {
                if (await confirmDialog({ title: "Cancel this pre-order?", body: `Every buyer of "${title}" is refunded and loses access. This can't be undone.`, confirmLabel: "Cancel pre-order and refund", danger: true })) run(() => cancelPreorderAction(id, reason));
              }}
            >
              Cancel pre-order and refund buyers
            </button>
          </>
        ) : (
          <p className="et-muted" style={{ margin: 0 }}>
            {cannotWhy}
          </p>
        )}

        {refunds.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <h3 style={{ marginBottom: 4 }}>Refunds to do in Paystack</h3>
            <p className="et-muted" style={{ marginTop: 0, fontSize: 13 }}>
              {pending.length > 0 ? `${pending.length} to refund, ${formatPrice(owed, "NGN")} in total. In Paystack, open each order's transaction and refund the amount shown.` : "All card refunds are marked as sent."}
            </p>
            <div style={{ overflowX: "auto" }}>
              <table className="et-table">
                <thead>
                  <tr>
                    <th>Buyer</th>
                    <th>Order (Paystack reference)</th>
                    <th>Refund by card</th>
                    <th>Back in wallet</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((r) => (
                    <tr key={r.paymentId}>
                      <td>
                        {r.name || "Buyer"}
                        <br />
                        <small className="et-muted">{r.email}</small>
                      </td>
                      <td>
                        <code>{r.orderReference}</code>
                      </td>
                      <td>{r.cardMinor > 0 ? formatPrice(r.cardMinor, "NGN") : "None"}</td>
                      <td>{r.walletMinor > 0 ? formatPrice(r.walletMinor, "NGN") : "None"}</td>
                      <td>{r.cardMinor === 0 || r.done ? "Done" : "To refund"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pending.length > 0 && (
              <button type="button" className="et-btn et-btn-sm" style={{ marginTop: 8 }} disabled={busy} onClick={() => run(() => markPreorderRefundsSent(id))}>
                I&apos;ve refunded these in Paystack
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
