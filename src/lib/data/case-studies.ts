import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CaseSection } from "./case-studies-shared";

export type CaseStudy = {
  id: string;
  title: string;
  summary: string;
  country: string;
  city: string;
  sector: string;
  stage: string;
  currency: string;
  costMin: number | null;
  costMax: number | null;
  sections: Record<CaseSection, string>;
  anonymous: boolean;
  sponsored: boolean;
  sponsorName: string;
  hidden: boolean;
  createdAt: string;
  authorId: string;
  // Null when the author posted anonymously (the viewer is told "Anonymous"), unless they are the author or staff.
  author: { name: string; username: string | null; avatar: string | null } | null;
};

const COLS =
  "id, title, summary, country, city, sector, stage, currency, cost_min, cost_max, assumptions, suppliers, tools, channels, failures, lessons, anonymous, sponsored, sponsor_name, hidden, created_at, author_id, author:profiles!case_studies_author_id_fkey(full_name, username, avatar_url, profile_public)";

type Row = {
  id: string; title: string; summary: string; country: string; city: string; sector: string; stage: string; currency: string;
  cost_min: number | null; cost_max: number | null; assumptions: string; suppliers: string; tools: string; channels: string;
  failures: string; lessons: string; anonymous: boolean; sponsored: boolean; sponsor_name: string; hidden: boolean;
  created_at: string; author_id: string;
  author: { full_name: string | null; username: string | null; avatar_url: string | null; profile_public: boolean | null } | null;
};

function toCase(r: Row, reveal: boolean): CaseStudy {
  const a = r.author;
  return {
    id: r.id,
    title: r.title,
    summary: r.summary,
    country: r.country,
    city: r.city,
    sector: r.sector,
    stage: r.stage,
    currency: r.currency,
    costMin: r.cost_min == null ? null : Number(r.cost_min),
    costMax: r.cost_max == null ? null : Number(r.cost_max),
    sections: { assumptions: r.assumptions, suppliers: r.suppliers, tools: r.tools, channels: r.channels, failures: r.failures, lessons: r.lessons },
    anonymous: r.anonymous,
    sponsored: r.sponsored,
    sponsorName: r.sponsor_name,
    hidden: r.hidden,
    createdAt: r.created_at,
    authorId: r.author_id,
    author: a && (!r.anonymous || reveal) ? { name: a.full_name || "Etivio member", username: a.profile_public ? a.username : null, avatar: a.avatar_url } : null,
  };
}

export type CaseFilters = { q?: string; sector?: string; country?: string; stage?: string; mine?: string };

// Independent experience first, then sponsored, newest first within each.
export async function listCases(f: CaseFilters, limit = 60) {
  let q = createAdminClient().from("case_studies").select(COLS).eq("hidden", false);
  if (f.mine) q = createAdminClient().from("case_studies").select(COLS).eq("author_id", f.mine);
  if (f.q) q = q.textSearch("search_tsv", f.q, { type: "websearch", config: "english" });
  if (f.sector) q = q.eq("sector", f.sector);
  if (f.country) q = q.eq("country", f.country);
  if (f.stage) q = q.eq("stage", f.stage);
  const { data } = await q.order("sponsored", { ascending: true }).order("created_at", { ascending: false }).limit(limit);
  return ((data ?? []) as Row[]).map((r) => toCase(r, false));
}

export async function getCase(id: string, viewer: { id: string; staff: boolean }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await createAdminClient().from("case_studies").select(COLS).eq("id", id).maybeSingle();
  if (!data) return null;
  const r = data as Row;
  const own = r.author_id === viewer.id;
  if (r.hidden && !own && !viewer.staff) return null;
  return toCase(r, own || viewer.staff);
}
