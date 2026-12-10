"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Select } from "@/components/dash/Select";
import { NG_BANKS } from "@/lib/banks";
import { lookupAccountName } from "@/app/(app)/settings/actions";

type Initial = { bank_code?: string; account_number?: string; account_name?: string } | null;

// Bank, account number and account name. Once a bank is picked and 10 digits are typed, the name is looked up with
// Paystack and filled in for them. If the lookup isn't available they type it, as before.
export function PayoutFields({ initial, idPrefix = "p" }: { initial: Initial; idPrefix?: string }) {
  const [bank, setBank] = useState(initial?.bank_code ?? "");
  const [number, setNumber] = useState(initial?.account_number ?? "");
  const [name, setName] = useState(initial?.account_name ?? "");
  const [state, setState] = useState<"idle" | "checking" | "found" | "error" | "manual">(initial?.account_name ? "found" : "idle");
  const [error, setError] = useState("");
  const asked = useRef(initial?.bank_code && initial.account_number ? `${initial.bank_code}:${initial.account_number}` : "");

  useEffect(() => {
    const key = `${bank}:${number}`;
    if (!bank || number.length !== 10 || key === asked.current) return;
    asked.current = key;
    let live = true;
    // State updates happen in the async callback, not synchronously in the effect.
    Promise.resolve()
      .then(() => live && setState("checking"))
      .then(() => lookupAccountName(number, bank))
      .then((res) => {
        if (!live) return;
        if (res.name) {
          setName(res.name);
          setState("found");
        } else if (res.unavailable) setState("manual");
        else {
          setName("");
          setError(res.error ?? "We couldn't find that account.");
          setState("error");
        }
      })
      .catch(() => live && setState("manual"));
    return () => {
      live = false;
    };
  }, [bank, number]);

  const editable = state === "manual" || state === "error";
  return (
    <div className="et-form-grid">
      <div className="et-field">
        <label htmlFor={`${idPrefix}-bank`}>Bank</label>
        <Select id={`${idPrefix}-bank`} name="bank_code" value={bank} onChange={(e) => (setBank(e.target.value), setState("idle"))} required>
          <option value="" disabled>
            Choose your bank
          </option>
          {NG_BANKS.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="et-field">
        <label htmlFor={`${idPrefix}-number`}>Account number</label>
        <input
          id={`${idPrefix}-number`}
          name="account_number"
          inputMode="numeric"
          pattern="[0-9]{10}"
          maxLength={10}
          value={number}
          onChange={(e) => {
            setNumber(e.target.value.replace(/\D/g, "").slice(0, 10));
            if (state !== "manual") setState("idle");
          }}
          placeholder="10-digit NUBAN"
          required
        />
      </div>
      <div className="et-field et-field-wide">
        <label htmlFor={`${idPrefix}-name`}>Account name</label>
        <input
          id={`${idPrefix}-name`}
          name="account_name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          readOnly={!editable}
          maxLength={120}
          placeholder={state === "checking" ? "Looking up your account…" : editable ? "As it appears on your bank account" : "Fills in once you pick your bank and enter the number"}
        />
        {state === "checking" && (
          <small className="et-payout-hint">
            <Loader2 size={13} className="et-spin" /> Checking with your bank…
          </small>
        )}
        {state === "found" && (
          <small className="et-payout-hint is-ok">
            <CheckCircle2 size={13} /> Confirmed with your bank
          </small>
        )}
        {state === "error" && <small className="et-payout-hint is-err">{error}</small>}
        {state === "manual" && <small>Type the name exactly as it appears on your bank account. We check it before paying out.</small>}
      </div>
    </div>
  );
}
