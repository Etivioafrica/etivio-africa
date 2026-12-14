import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Thin Paystack client. Amounts are in kobo (our "minor" units), which is what Paystack expects for NGN.
const BASE = "https://api.paystack.co";
const secret = () => process.env.PAYSTACK_SECRET_KEY ?? "";
export const paystackReady = () => !!process.env.PAYSTACK_SECRET_KEY;

type Res<T> = { status: boolean; message: string; data?: T };

async function call<T>(path: string, init?: RequestInit): Promise<Res<T>> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  return (await res.json().catch(() => ({ status: false, message: "Paystack didn't respond." }))) as Res<T>;
}

// A dynamic split for one payment: fixed amounts (kobo) to tutors' subaccounts, the rest to Etivio. Paystack's fee is
// shared in proportion to each side's cut ("all-proportional").
export type PaymentSplit = { subaccounts: { subaccount: string; share: number }[] };

export function initializeTransaction(input: {
  email: string;
  amountMinor: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
  split?: PaymentSplit;
}) {
  return call<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountMinor,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
      ...(input.split ? { split: { type: "flat", bearer_type: "all-proportional", subaccounts: input.split.subaccounts } } : {}),
    }),
  });
}

// A tutor's Paystack subaccount, so their share of a sale settles straight to their bank. percentage_charge is
// Etivio's default cut; every payment sets its own split amounts, so it isn't what's used.
export function createSubaccount(input: { businessName: string; bankCode: string; accountNumber: string; email?: string }) {
  return call<{ subaccount_code: string }>("/subaccount", {
    method: "POST",
    body: JSON.stringify({
      business_name: input.businessName.slice(0, 100),
      settlement_bank: input.bankCode,
      account_number: input.accountNumber,
      percentage_charge: 20,
      ...(input.email ? { primary_contact_email: input.email } : {}),
    }),
  });
}

export type PaystackAuthorization = { authorization_code?: string; card_type?: string; brand?: string; last4?: string; exp_month?: string; exp_year?: string; bank?: string; reusable?: boolean; channel?: string };
export type VerifiedTransaction = { status: string; reference: string; amount: number; currency: string; paid_at: string | null; channel: string; customer: { email: string }; authorization?: PaystackAuthorization };

export function verifyTransaction(reference: string) {
  return call<VerifiedTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

// Webhooks are signed with HMAC-SHA512 of the raw body using the secret key.
export function validSignature(rawBody: string, signature: string | null) {
  if (!signature || !secret()) return false;
  const expected = createHmac("sha512", secret()).update(rawBody).digest("hex");
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

// Transfers (tutor payouts). Paystack sends from the account's Paystack balance, so the balance must cover the amount.
// Each transfer is checked first by /api/paystack/webhook/transfer-approval (set as the approval URL in Paystack).
export function createTransferRecipient(input: { name: string; accountNumber: string; bankCode: string }) {
  return call<{ recipient_code: string }>("/transferrecipient", {
    method: "POST",
    body: JSON.stringify({ type: "nuban", name: input.name, account_number: input.accountNumber, bank_code: input.bankCode, currency: "NGN" }),
  });
}

export type Transfer = { status: string; reference: string; transfer_code: string; amount: number };

export function initiateTransfer(input: { amountMinor: number; recipient: string; reference: string; reason: string }) {
  return call<Transfer>("/transfer", {
    method: "POST",
    body: JSON.stringify({ source: "balance", amount: input.amountMinor, recipient: input.recipient, reference: input.reference, reason: input.reason }),
  });
}

export function verifyTransfer(reference: string) {
  return call<Transfer>(`/transfer/verify/${encodeURIComponent(reference)}`);
}
