import "server-only";
import { normalizeCode } from "@/lib/data/coupons";
import { nairaToMinor } from "@/lib/format";

// Reads and checks the coupon form (Admin › Coupons and Teach › Coupons share it). Returns the row to save, or the
// first problem in words the person can act on.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (fd: FormData, key: string, max = 200) => String(fd.get(key) ?? "").trim().slice(0, max);
const ids = (fd: FormData, key: string) => [...new Set(fd.getAll(key).map(String).filter((v) => UUID.test(v)))];
const whole = (v: string) => (v === "" ? null : Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : NaN);
// datetime-local values are Lagos time (Etivio is run from Nigeria).
const when = (v: string) => (v ? new Date(`${v}:00+01:00`).toISOString() : null);

export type CouponFields = {
  code: string;
  description: string | null;
  kind: "percent" | "fixed";
  value: number;
  applies_to: "all" | "courses" | "products" | "selected";
  course_ids: string[];
  product_ids: string[];
  emails: string[];
  max_uses: number | null;
  per_person: number | null;
  min_order_minor: number;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  updated_at: string;
};

export function readCouponForm(fd: FormData): { row: CouponFields } | { error: string } {
  const code = normalizeCode(str(fd, "code", 40));
  const kind = fd.get("kind") === "fixed" ? "fixed" : "percent";
  const appliesTo = (["all", "courses", "products", "selected"] as const).find((v) => v === fd.get("applies_to")) ?? "all";
  const forSome = fd.get("audience") === "people";
  const emails = forSome ? [...new Set(str(fd, "emails", 20000).toLowerCase().split(/[\s,;]+/).filter(Boolean))] : [];
  const courseIds = appliesTo === "selected" ? ids(fd, "course_ids") : [];
  const productIds = appliesTo === "selected" ? ids(fd, "product_ids") : [];
  const value = kind === "percent" ? Number(str(fd, "value", 10)) : nairaToMinor(str(fd, "value", 20));
  const maxUses = whole(str(fd, "max_uses", 10));
  const perPerson = whole(str(fd, "per_person", 10));
  const minOrder = str(fd, "min_order", 20) ? nairaToMinor(str(fd, "min_order", 20)) : 0;
  const startsAt = when(str(fd, "starts_at", 20));
  const endsAt = when(str(fd, "ends_at", 20));

  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return { error: "Codes are 3 to 32 letters, numbers, dashes or underscores." };
  if (kind === "percent" && !(Number.isInteger(value) && value >= 1 && value <= 100)) return { error: "A percent discount is a whole number from 1 to 100." };
  if (kind === "fixed" && !(value > 0)) return { error: "Enter the amount to take off, in naira." };
  if (appliesTo === "selected" && !courseIds.length && !productIds.length) return { error: "Pick at least one course or product, or choose another option under Applies to." };
  if (forSome && !emails.length) return { error: "Add the email of at least one person, or set it to Anyone." };
  const bad = emails.find((e) => !EMAIL.test(e));
  if (bad) return { error: `"${bad}" isn't a valid email.` };
  if (emails.length > 2000) return { error: "That's too many people for one coupon (2,000 at most)." };
  if (Number.isNaN(maxUses) || Number.isNaN(perPerson)) return { error: "Use limits are whole numbers. Leave them empty for no limit." };
  if (startsAt && endsAt && endsAt <= startsAt) return { error: "The end date must be after the start date." };

  return {
    row: {
      code,
      description: str(fd, "description", 300) || null,
      kind,
      value,
      applies_to: appliesTo,
      course_ids: courseIds,
      product_ids: productIds,
      emails,
      max_uses: maxUses,
      per_person: perPerson,
      min_order_minor: minOrder,
      starts_at: startsAt,
      ends_at: endsAt,
      active: fd.get("active") === "on",
      updated_at: new Date().toISOString(),
    },
  };
}
