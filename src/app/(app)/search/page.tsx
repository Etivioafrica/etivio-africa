import { Suspense } from "react";
import Link from "next/link";
import { PageHead } from "@/components/dash/ui";
import { getCurrentUser } from "@/lib/auth";
import { campusTopics } from "@/lib/data/campus";
import { COUNTRIES, isCountry } from "@/lib/countries";
import { History, X } from "lucide-react";
import { clearSearches, removeSearch } from "./actions";
import { SEARCH_DATES, SEARCH_TYPES, isSearchType, searchAll, searchHistory, type SearchFilters, type SearchHit } from "@/lib/data/search";

export const metadata = { title: "Search" };

type SP = { q?: string; type?: string; topic?: string; country?: string; date?: string };
type Props = { searchParams: Promise<SP> };

const label = (t: SearchHit["type"]) => SEARCH_TYPES.find((x) => x.key === t)?.label ?? t;
const clock = () => Date.now();
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function SearchPage({ searchParams }: Props) {
  return (
    <div className="et-page">
      <PageHead title="Search" sub="Find questions, answers, courses, products, communities, projects, posts and people across Etivio." />
      <Suspense fallback={<div className="et-skel" style={{ height: 420 }} />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Props) {
  const [sp, user, topics] = await Promise.all([searchParams, getCurrentUser(), campusTopics()]);
  const q = (sp.q ?? "").trim().slice(0, 120);
  const date = SEARCH_DATES.find((d) => d.key === sp.date);
  const f: SearchFilters = {
    type: isSearchType(sp.type) ? sp.type : undefined,
    topic: sp.topic && topics.includes(sp.topic) ? sp.topic : undefined,
    country: isCountry(sp.country) ? sp.country : undefined,
    since: date ? new Date(clock() - date.days * 86_400_000).toISOString() : undefined,
  };
  const hits = q.length >= 2 ? await searchAll(q, f, user.id) : null;
  const history = hits === null ? await searchHistory(user.id) : [];

  const link = (type?: string) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (type) u.set("type", type);
    if (f.topic) u.set("topic", f.topic);
    if (f.country) u.set("country", f.country);
    if (date) u.set("date", date.key);
    return `/search?${u}`;
  };

  return (
    <section className="et-card">
      <form action="/search" className="et-filters et-search-form">
        <input className="et-input" type="search" name="q" defaultValue={q} placeholder="Search Etivio" aria-label="Search" autoFocus={!q} />
        {f.type && <input type="hidden" name="type" value={f.type} />}
        <select className="et-input" name="topic" defaultValue={f.topic ?? ""} aria-label="Topic">
          <option value="">Any topic</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select className="et-input" name="country" defaultValue={f.country ?? ""} aria-label="Country">
          <option value="">Any country</option>
          {COUNTRIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className="et-input" name="date" defaultValue={date?.key ?? ""} aria-label="Date">
          <option value="">Any time</option>
          {SEARCH_DATES.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
        <button className="et-btn et-btn-primary">Search</button>
      </form>
      <div className="et-filters">
        <div className="et-tabs">
          <Link href={link()} className={!f.type ? "is-on" : ""}>
            All
          </Link>
          {SEARCH_TYPES.map((t) => (
            <Link key={t.key} href={link(t.key)} className={f.type === t.key ? "is-on" : ""}>
              {t.label}
            </Link>
          ))}
        </div>
      </div>
      {hits === null ? (
        history.length ? (
          <div className="et-search-history">
            <div className="et-search-history-head">
              <b>
                <History size={15} /> Recent searches
              </b>
              <form action={clearSearches}>
                <button className="et-link-btn">Clear all</button>
              </form>
            </div>
            <ul>
              {history.map((h) => (
                <li key={h.id}>
                  <Link href={`/search?q=${encodeURIComponent(h.query)}`}>
                    <span>{h.query}</span>
                    <small>
                      {h.results} {h.results === 1 ? "result" : "results"} · {day(h.at)}
                    </small>
                  </Link>
                  <form action={removeSearch.bind(null, h.id)}>
                    <button className="et-icon-btn" aria-label={`Remove ${h.query} from history`}>
                      <X size={15} />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="et-empty">Type at least two letters to search. Your recent searches will show here.</p>
        )
      ) : hits.length ? (
        <ul className="et-search-list">
          {hits.map((h) => (
            <li key={`${h.type}-${h.id}`}>
              <Link href={h.href} className="et-search-hit">
                {h.image ? <img src={h.image} alt="" className={h.type === "person" ? "is-round" : ""} /> : <span className="et-search-ph">{label(h.type).charAt(0)}</span>}
                <span className="et-search-main">
                  <span className="et-search-meta">
                    <span className="et-tag">{label(h.type)}</span>
                    <span>{h.source}</span>
                    {h.date && <span>{day(h.date)}</span>}
                  </span>
                  <b>{h.title}</b>
                  {h.snippet && <small>{h.snippet}</small>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="et-empty">
          <h3>Nothing found for &quot;{q}&quot;</h3>
          <p>Try fewer words, or remove a filter.</p>
          {(f.type || f.topic || f.country || date) && (
            <Link href={`/search?q=${encodeURIComponent(q)}`} className="et-btn">
              Clear filters
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
