"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { audit } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { moderate } from "@/lib/moderation";
import { isCountry } from "@/lib/countries";
import { CASE_SECTIONS, isCaseCurrency, isSector, isStage } from "@/lib/data/case-studies-shared";

// Case studies (migration 0092). Anyone signed in can write one; the author edits or deletes it, staff can hide it.

type Result = { ok?: string; error?: string } | null;
const str = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);
const UUID = /^[0-9a-f-]{36}$/i;
const amount = (fd: FormData, key: string) => {
  const raw = String(fd.get(key) ?? "").replace(/[,\s]/g, "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
};

export async function saveCase(_prev: Result, fd: FormData): Promise<Result> {
  const user = await getCurrentUser();
  const db = createAdminClient();
  const id = str(fd, "id", 40);
  if (id) {
    if (!UUID.test(id)) return { error: "That case study doesn't exist." };
    const { data: row } = await db.from("case_studies").select("author_id").eq("id", id).maybeSingle();
    if (!row || row.author_id !== user.id) return { error: "You can only edit your own case studies." };
  }

  const title = str(fd, "title", 140);
  if (title.length < 4) return { error: "Give it a title of at least 4 characters." };
  const summary = str(fd, "summary", 600);
  const country = str(fd, "country", 60);
  if (!isCountry(country)) return { error: "Pick the country the business is in." };
  const sector = str(fd, "sector", 30);
  if (!isSector(sector)) return { error: "Pick a sector." };
  const stage = str(fd, "stage", 20);
  if (!isStage(stage)) return { error: "Pick the business stage." };
  const currency = str(fd, "currency", 3);
  if (!isCaseCurrency(currency)) return { error: "Pick a currency." };
  const costMin = amount(fd, "cost_min");
  const costMax = amount(fd, "cost_max");
  if (Number.isNaN(costMin) || Number.isNaN(costMax)) return { error: "Costs should be numbers, like 250000." };
  if (costMin != null && costMax != null && costMax < costMin) return { error: "The highest cost should be at least the lowest." };

  const sections = Object.fromEntries(CASE_SECTIONS.map((s) => [s.key, str(fd, s.key, s.key === "failures" || s.key === "lessons" ? 4000 : 3000)])) as Record<(typeof CASE_SECTIONS)[number]["key"], string>;
  if (sections.lessons.length < 20) return { error: "Write at least a couple of sentences under Lessons." };

  const sponsored = fd.get("sponsored") === "on";
  const sponsorName = str(fd, "sponsor_name", 120);
  if (sponsored && !sponsorName) return { error: "Say who sponsored or paid for this write-up." };

  const mod = await moderate("case_study", user.id, [title, summary, ...Object.values(sections), sponsorName], id ? `/highway/playbook/${id}` : "/highway/playbook");
  if (mod.error) return { error: mod.error };

  const fields = {
    title,
    summary,
    country,
    city: str(fd, "city", 80),
    sector,
    stage,
    currency,
    cost_min: costMin,
    cost_max: costMax,
    ...sections,
    anonymous: fd.get("anonymous") === "on",
    sponsored,
    sponsor_name: sponsored ? sponsorName : "",
    updated_at: new Date().toISOString(),
  };

  let saved = id;
  if (id) {
    const { error } = await db.from("case_studies").update({ ...fields, ...(mod.hold ? { hidden: true } : {}) }).eq("id", id);
    if (error) return { error: "Couldn't save it. Try again." };
  } else {
    const { data, error } = await db.from("case_studies").insert({ ...fields, author_id: user.id, hidden: mod.hold }).select("id").single();
    if (error || !data) return { error: "Couldn't save it. Try again." };
    saved = data.id;
  }
  redirect(`/highway/playbook/${saved}`);
}

export async function deleteCase(fd: FormData) {
  const user = await getCurrentUser();
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) return;
  const db = createAdminClient();
  const { data: row } = await db.from("case_studies").select("author_id, title").eq("id", id).maybeSingle();
  if (!row) return;
  const staff = isStaff(user.roles);
  if (row.author_id !== user.id && !staff) return;
  await db.from("case_studies").delete().eq("id", id);
  if (row.author_id !== user.id) await audit(user.id, "case_study.delete", { type: "case_study", id }, { title: row.title });
  redirect("/highway/playbook");
}

// Staff only: hide or show, and correct the sponsored label.
export async function staffCase(fd: FormData) {
  const user = await getCurrentUser();
  if (!isStaff(user.roles)) return;
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) return;
  const db = createAdminClient();
  const op = str(fd, "op", 20);
  if (op === "hide" || op === "show") {
    await db.from("case_studies").update({ hidden: op === "hide" }).eq("id", id);
    await audit(user.id, `case_study.${op}`, { type: "case_study", id }, {});
  } else if (op === "sponsored") {
    const name = str(fd, "sponsor_name", 120);
    if (!name) return;
    await db.from("case_studies").update({ sponsored: true, sponsor_name: name }).eq("id", id);
    await audit(user.id, "case_study.sponsored", { type: "case_study", id }, { sponsor: name });
  }
  refresh();
}
