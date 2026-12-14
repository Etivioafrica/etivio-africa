"use server";
import { refresh } from "next/cache";
import { after } from "next/server";
import { audit, requireSuperAdmin } from "@/lib/admin";
import { renewAccess } from "@/lib/data/access";
import { completeOrderByHand, createOrder, fulfillOrder, priceItems } from "@/lib/data/checkout";
import { emailEnrolled } from "@/lib/email/notify";
import { formatMoney, nairaToMinor } from "@/lib/format";
import { paystackReady, verifyTransaction } from "@/lib/paystack";

// Admin › Courses › Enrollment. Super admins only: the "paid" path records money.

export type FoundStudent = {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
};
export type UnpaidOrder = {
  id: string;
  reference: string;
  status: string;
  totalMinor: number;
  currency: string;
  createdAt: string;
};
export type EnrolmentCheck = {
  enrolled: boolean;
  expired: boolean;
  priceMinor: number;
  currency: string;
  orders: UnpaidOrder[];
} | null;
export type EnrolState = { ok?: string; error?: string; done?: string[] } | null;

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function findStudents(q: string): Promise<FoundStudent[]> {
  const { db } = await requireSuperAdmin();
  const term = q.trim().slice(0, 100);
  if (term.length < 2) return [];
  const { data } = await db.rpc("admin_list_users", {
    p_search: term,
    p_deleted: false,
    p_limit: 8,
  });
  return (data ?? []).map((u) => ({
    id: u.id,
    name: u.full_name ?? "",
    email: u.email,
    avatar: u.avatar_url,
  }));
}

// A pasted list of emails: the accounts that use them, and the emails nobody has signed up with.
export async function findStudentsByEmail(emails: string[]): Promise<{ found: FoundStudent[]; missing: string[] }> {
  const { db } = await requireSuperAdmin();
  const wanted = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")))].slice(0, 50);
  const found: FoundStudent[] = [];
  const missing: string[] = [];
  await Promise.all(
    wanted.map(async (email) => {
      const { data } = await db.rpc("admin_list_users", { p_search: email, p_deleted: false, p_limit: 5 });
      const u = (data ?? []).find((r) => r.email.toLowerCase() === email);
      if (u) found.push({ id: u.id, name: u.full_name ?? "", email: u.email, avatar: u.avatar_url });
      else missing.push(email);
    }),
  );
  // Keep the order they were pasted in.
  const order = new Map(wanted.map((e, i) => [e, i]));
  found.sort((a, b) => (order.get(a.email.toLowerCase()) ?? 0) - (order.get(b.email.toLowerCase()) ?? 0));
  return { found, missing };
}

// What we know about this student and course: already enrolled, the price, and any checkout for it that never cleared.
export async function checkEnrolment(userId: string, courseId: string): Promise<EnrolmentCheck> {
  const { db } = await requireSuperAdmin();
  const [{ data: course }, { data: row }, { data: auth }] = await Promise.all([
    db.from("courses").select("price_minor, currency").eq("id", courseId).maybeSingle(),
    db.from("enrollments").select("expires_at").eq("user_id", userId).eq("course_id", courseId).maybeSingle(),
    db.auth.admin.getUserById(userId),
  ]);
  if (!course) return null;
  return {
    enrolled: !!row,
    expired: !!row?.expires_at && new Date(row.expires_at) <= new Date(),
    priceMinor: course.price_minor,
    currency: course.currency,
    orders: await unpaidOrders(userId, auth.user?.email ?? null, courseId),
  };
}

// Their checkouts for this course that are still pending or were marked failed. Guests' orders have no user yet,
// so they're matched on the email used at checkout.
async function unpaidOrders(userId: string, email: string | null, courseId: string): Promise<UnpaidOrder[]> {
  const { db } = await requireSuperAdmin();
  const cols = "id, reference, status, total_minor, currency, created_at, purpose";
  const [byUser, byEmail] = await Promise.all([
    db.from("orders").select(cols).eq("user_id", userId).in("status", ["pending", "failed"]).order("created_at", { ascending: false }).limit(30),
    email
      ? db
          .from("orders")
          .select(cols)
          .is("user_id", null)
          .ilike("email", email.replace(/[\\%_]/g, "\\$&"))
          .in("status", ["pending", "failed"])
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
  ]);
  const orders = [...(byUser.data ?? []), ...(byEmail.data ?? [])].filter((o) => o.purpose === "purchase");
  if (!orders.length) return [];
  const { data: items } = await db
    .from("payments")
    .select("order_id")
    .eq("course_id", courseId)
    .in(
      "order_id",
      orders.map((o) => o.id),
    );
  const forCourse = new Set((items ?? []).map((i) => i.order_id));
  return orders
    .filter((o) => forCourse.has(o.id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((o) => ({
      id: o.id,
      reference: o.reference,
      status: o.status,
      totalMinor: o.total_minor,
      currency: o.currency,
      createdAt: o.created_at,
    }));
}

export const MAX_ENROL = 50;

// Enrols every picked student in one course. Each is done on its own: one failing (already enrolled, Paystack says
// unpaid) doesn't stop the rest. `done` lists the ones that went through, so the form can clear them.
export async function enrolStudent(_prev: EnrolState, fd: FormData): Promise<EnrolState> {
  const { admin, db } = await requireSuperAdmin();
  const courseId = str(fd, "course_id");
  const userIds = [...new Set(fd.getAll("user_id").map((v) => String(v).trim()).filter(Boolean))];
  if (!courseId) return { error: "Pick a course." };
  if (!userIds.length) return { error: "Find and pick at least one student." };
  if (userIds.length > MAX_ENROL) return { error: `That's ${userIds.length} students. Enrol up to ${MAX_ENROL} at a time.` };
  const { data: course } = await db.from("courses").select("id, title").eq("id", courseId).maybeSingle();
  if (!course) return { error: "That course wasn't found." };
  const paid = str(fd, "kind") === "paid";

  const done: string[] = [];
  const oks: string[] = [];
  const errors: string[] = [];
  for (const userId of userIds) {
    const [{ data: profile }, { data: auth }] = await Promise.all([
      db.from("profiles").select("full_name, deleted_at").eq("id", userId).maybeSingle(),
      db.auth.admin.getUserById(userId),
    ]);
    if (!profile || profile.deleted_at || !auth.user?.email) {
      errors.push("One account can't be enrolled (deleted or missing).");
      continue;
    }
    const who = profile.full_name || auth.user.email;
    const r = paid
      ? await enrolPaid(fd, { adminId: admin.id, adminName: admin.name, userId, email: auth.user.email, fullName: profile.full_name ?? "", courseId, courseTitle: course.title, who })
      : await enrolOffline(fd, { adminId: admin.id, userId, courseId, courseTitle: course.title, who });
    if (r?.ok) {
      done.push(userId);
      oks.push(r.ok);
    } else if (r?.error) errors.push(r.error);
  }
  if (done.length) refresh();

  const notified = !paid && fd.get("notify") === "on";
  const ok =
    done.length === 1
      ? oks[0]
      : done.length
        ? `${done.length} students now have ${course.title}. ${paid ? "Their payments were recorded and each was sent a receipt." : `No payment was recorded.${notified ? " They've been emailed." : ""}`}`
        : undefined;
  return { ok, error: errors.length ? errors.join(" ") : undefined, done };
}

// Taught outside Etivio: access only. No order or payment, so nothing reaches revenue or the tutor's earnings.
async function enrolOffline(
  fd: FormData,
  x: {
    adminId: string;
    userId: string;
    courseId: string;
    courseTitle: string;
    who: string;
  },
): Promise<EnrolState> {
  const { db } = await requireSuperAdmin();
  const { error } = await db.from("enrollments").insert({ user_id: x.userId, course_id: x.courseId });
  if (error?.code === "23505") {
    // Already enrolled: only useful if their access ran out, which this renews.
    const { data: row } = await db.from("enrollments").select("expires_at").eq("user_id", x.userId).eq("course_id", x.courseId).maybeSingle();
    if (!row?.expires_at || new Date(row.expires_at) > new Date()) return { error: `${x.who} already has ${x.courseTitle}.` };
    await renewAccess(x.userId, [x.courseId]);
  } else if (error) return { error: "Could not enrol them. Try again." };
  await audit(x.adminId, "enrolment.offline", { type: "course", id: x.courseId }, { user_id: x.userId });
  const notify = fd.get("notify") === "on";
  if (notify) after(() => emailEnrolled(x.userId, x.courseId));
  return {
    ok: `${x.who} now has ${x.courseTitle}. No payment was recorded.${notify ? " They've been emailed." : ""}`,
  };
}

type PaidCtx = {
  adminId: string;
  adminName: string | null;
  userId: string;
  email: string;
  fullName: string;
  courseId: string;
  courseTitle: string;
  who: string;
};

// They paid but never got the course. Either an existing checkout that Paystack confirms, or a payment recorded by
// hand. Both go through the normal order path, so revenue, the tutor's split and the receipt are all right.
async function enrolPaid(fd: FormData, x: PaidCtx): Promise<EnrolState> {
  const r = await recordPaid(fd, x);
  return r?.error ? { error: `${x.who}: ${r.error}` } : r;
}

async function recordPaid(fd: FormData, x: PaidCtx): Promise<EnrolState> {
  const { db } = await requireSuperAdmin();
  const orderId = str(fd, `order_id:${x.userId}`);
  const enteredRef = str(fd, `reference:${x.userId}`).slice(0, 120);

  // An Etivio checkout reference typed into the manual box is the same as picking that order.
  let existing = orderId && orderId !== "manual" ? orderId : null;
  if (!existing && enteredRef) {
    const { data } = await db.from("orders").select("id").eq("reference", enteredRef).maybeSingle();
    if (data) existing = data.id;
  }

  if (existing) {
    const { data: order } = await db.from("orders").select("id, reference, status, user_id, email, purpose").eq("id", existing).maybeSingle();
    if (!order || order.purpose !== "purchase") return { error: "That order wasn't found." };
    if (order.user_id ? order.user_id !== x.userId : order.email.toLowerCase() !== x.email.toLowerCase())
      return { error: "That order belongs to someone else." };
    const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("order_id", order.id).eq("course_id", x.courseId);
    if (!count) return { error: "That order isn't for this course." };
    if (order.status === "success")
      return {
        error: `Order ${order.reference} is already paid. Check their courses.`,
      };
    if (!paystackReady())
      return {
        error: "Paystack isn't set up here, so the payment can't be checked.",
      };
    const res = await verifyTransaction(order.reference);
    const tx = res.data;
    if (!res.status || !tx)
      return {
        error: `Paystack has no payment for ${order.reference}. If they paid another way, use "Record the payment myself".`,
      };
    if (tx.status !== "success")
      return {
        error: `Paystack says ${order.reference} is "${tx.status}", not paid. If they paid another way, use "Record the payment myself".`,
      };
    const done = await fulfillOrder(tx);
    if (!done.ok)
      return {
        error:
          done.reason === "amount mismatch"
            ? `Paystack took ${formatMoney(tx.amount, tx.currency)}, which doesn't match the order. Check it in Financials.`
            : "Could not complete the order. Try again.",
      };
    await audit(x.adminId, "enrolment.paid_recovered", { type: "course", id: x.courseId }, { user_id: x.userId, order: order.reference, amount: tx.amount });
    return {
      ok: `Paystack confirmed ${order.reference}. ${x.who} now has ${x.courseTitle} and has been sent a receipt.`,
    };
  }

  // Recorded by hand.
  if (!enteredRef)
    return {
      error: "Enter the payment reference (Paystack, bank transfer or receipt number).",
    };
  const amount = nairaToMinor(str(fd, `amount:${x.userId}`));
  if (!(amount > 0)) return { error: "Enter the amount they paid." };
  const { count: used } = await db.from("payments").select("id", { count: "exact", head: true }).eq("reference", enteredRef);
  if (used) return { error: `The reference ${enteredRef} is already recorded.` };

  const [item] = await priceItems([{ type: "course", id: x.courseId }], x.userId);
  if (!item) return { error: "That course isn't available." };
  if (item.problem === "owned") return { error: `${x.who} already has ${x.courseTitle}.` };
  const [firstName, ...rest] = (x.fullName || x.email.split("@")[0]).trim().split(/\s+/);
  const order = await createOrder(
    x.userId,
    {
      firstName,
      lastName: rest.join(" "),
      email: x.email,
      phone: "",
      country: "",
      state: "",
    },
    [{ ...item, problem: null, priceMinor: amount }],
    { authorLinks: false },
  );
  if (!order) return { error: "Could not record the order. Try again." };
  const note = str(fd, "note").slice(0, 500);
  const by = `Recorded by ${x.adminName || "an admin"} in Admin › Enrollment`;
  const { error: refError } = await db
    .from("payments")
    .update({ provider: "manual", reference: enteredRef, note: note || null })
    .eq("order_id", order.id);
  if (refError) {
    await db.from("payments").delete().eq("order_id", order.id);
    await db.from("orders").delete().eq("id", order.id);
    return {
      error: refError.code === "23505" ? `The reference ${enteredRef} is already recorded.` : "Could not record the payment.",
    };
  }
  await db
    .from("orders")
    .update({ note: note ? `${by}. ${note}` : by })
    .eq("id", order.id);
  const done = await completeOrderByHand(order.id);
  if (!done.ok)
    return {
      error: "Could not complete the order. Check Financials before trying again.",
    };
  await audit(
    x.adminId,
    "enrolment.paid_manual",
    { type: "course", id: x.courseId },
    {
      user_id: x.userId,
      order: order.reference,
      reference: enteredRef,
      amount,
    },
  );
  return {
    ok: `Recorded ${formatMoney(amount, item.currency)} (${enteredRef}). ${x.who} now has ${x.courseTitle} and has been sent a receipt.`,
  };
}
