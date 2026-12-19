# Etivio: making the product work like the white paper

Source: "Etivio Founding Vision Whitepaper.pdf" (Dec 2026, 25 pages).
Agreed 2026-12-17: nothing is removed or replaced. Everything live today stays (courses, coaching, AI, group buy,
certificates, Campus, communities, projects). We extend it so it works the way the paper describes.
E-learning stays the money engine; Etivio is bigger than e-learning.

Build one step per session. Tick it off when it ships. Each step lists what exists, what to add, and when it is done.

---

## Step 1. Signups by country  [x] (shipped 2026-12-17, migration 0082)
Paper: section 17 (launch gates per country), section 22 (30-day retention, cross-country metrics).

Exists: `visits` stores country per visit (0035); Tracking shows first-touch country, but only for users whose
first visit was tracked. Users with no tracked visit have no country.

Add:
- `profiles.signup_country` (ISO-2) + `signup_city`, written once at signup from the `x-vercel-ip-country` /
  `x-vercel-ip-city` headers (server side, in the signup action / auth callback). Never overwritten later.
- Backfill: fill from first-touch `visits.country` where we have it.
- Admin › Tracking › Signups by country: table + date range (today / 7d / 30d / all), signups, % of total,
  30-day retained (active again 30 days after signup), paid learners. Same layout as the existing country table.
- Admin › Users: country column + filter.

Done when: a new signup on etivio.co shows its country in Admin within a minute, and the report adds up to the
total signup count (unknown shown as "Unknown", not hidden).

## Step 2. Rename Campus to Highway  [x] (built 2026-12-17, branch feat/highway-rename)
Paper: section 6/8, "Highway becomes a structured conversation layer". Closing page: "Welcome to Highway".

- Rename everything the user sees: nav, page titles, metadata, emails, notifications, empty states, landing copy,
  admin labels. Route `/campus` becomes `/highway`; `/campus/*` permanently redirects (308) so old links work.
- Keep database table names as they are (no risky data migration). Code folder can move to `highway`.
- ~40 files reference Campus; grep all, check each screen after.

Done when: no "Campus" text left anywhere a user or admin can see, and old links redirect.

> **Proposed reorder (2026-12-17, not decided yet):** before Highway Q&A, build profiles + recognition (Elders) and
> the Library. Steps would become 3a recognition + staff roles/badges, 3b Library, 3c Highway Q&A, then search.
> Full thinking in [knowledge-commons.md](knowledge-commons.md).

## What Highway must achieve (white paper sections 6, 8, 19, 20)

Goal: not a social feed. "A successful conversation produces a useful answer, a clarified disagreement, a new
resource or a project worth pursuing, not merely a large comment count."

| # | Highway goal | Where it is built |
|---|---|---|
| 1 | **More conversation types:** evidence-led analysis, debate, request for feedback, experience report (alongside today's Update, Question, Win, Poll, Opportunity) | Highway Q&A step |
| 2 | **Easy to find later:** topic tags, country label, answers marked personal experience vs official data, with date and place | Highway Q&A step |
| 3 | **Ranked by usefulness, not popularity:** useful votes, accepted answer, source quality, topic relevance; credentials never win automatically | Highway Q&A step |
| 4 | **Disagreement without fights:** criticise claims not people, several views side by side, visible corrections, moderation appeals, nonpartisan politics | Rule note in Q&A step; corrections + appeals in Trust step |
| 5 | **Trust:** source links for factual claims, opinion and sponsored labels, edit history, warnings on health / legal / money topics | Trust step |
| 6 | **Admins as editors, not police:** weekly seeded question, save best threads as resources, archive outdated advice (admin "Highway" = editor's desk, no all-posts list) | Editorial step |
| 7 | **Connected to everything:** question -> discussion -> resource -> project -> learning; links to courses, Library and projects | Step 6 (needs search + projects first) |

Measured by: accepted answers, time to a useful answer, answer reuse (feeds step 8).

Highway is split into three steps, built back to back (order relative to recognition and the Library is still open,
see [knowledge-commons.md](knowledge-commons.md)):
- **Highway Q&A:** goals 1, 2, 3 and the rule note from 4.
- **Highway trust:** rest of 4 and 5.
- **Highway editorial desk:** goal 6.

## Step 3. Highway: structured questions and answers  [x] (shipped 2026-12-18, PR #103, migration 0086)
Paper: section 8.

Add to Question posts (other post types unchanged):
- Topic tags (from course categories) and an optional country label.
- Answers as a distinct thing from comments: the asker can mark one **accepted answer**.
- **Useful** vote on answers (one per user), shown instead of likes for ranking answers.
- Answer label: "Personal experience" / "Source-backed" (needs a link) / "Opinion". Optional date + place of the
  observation.
- Ranking of answers: accepted first, then useful votes, then source-backed, then newest. No paid boost, ever.
- "Unanswered" and "Answered" filters on Highway.
- Moderation rule text: "criticise claims, not people", shown in the answer box.

Done when: a question can be asked with tags and country, answered, voted useful, and one answer accepted.

## Step 4. Platform-wide search  [x] (built 2026-12-18, branch feat/platform-search, migration 0088)
Paper: section 6 "Discover", section 7, and the 90-day list ("implement search").

- One search page `/search` + search box in the top bar.
- Searches: Highway posts and answers, courses, products, communities, projects, blog, people (public profiles).
- Postgres full-text search (`tsvector` columns + GIN indexes), no paid search service.
- Filters: content type, topic, country, date. Results show type, date and source.
- Only public content; private communities and restricted projects never appear for outsiders.
- Log searches with zero results (admin list) so we know what to seed.

Done when: searching a word that appears in a course, a Highway question and a community returns all three,
filtered correctly, and private items stay hidden.

## Step 5. Open projects (alongside coach briefs)  [x] (built 2026-12-19 as an upgrade of Teams, branch feat/open-projects, migration 0090)
Paper: section 9.

Keep coach briefs + student submissions exactly as they are. Add a second project kind: **collaborative**.
- Anyone signed in can start one: problem, deliverable, skills needed, time commitment, participation rules.
- Mode: open (anyone joins) or restricted (owner approves).
- Up front terms: ownership, credit, payment if any, expected hours. Contributor must accept before joining.
- Milestones with status; contributors can leave; credit is kept for what they did.
- End states: published (with output links/files) or archived.
- Never show personal contact details by default.
- Link from a Highway question: "Start a project from this".

Done when: someone can start an open project, two people join, a milestone is completed, and it is published.

## Step 6. Learning loop links  [x] (shipped 2026-12-19, no migration)
Paper: section 10 and 19 (question -> discussion -> resource -> project -> evidence -> learning resource).

- On a Highway question: "Learn this" shows related courses (by topic).
- On a course: related Highway questions and open projects.
- On a project: required skills link to courses; contributors can add the project to their profile as evidence.
- Profile: "Contributions" section (accepted answers, project milestones) next to certificates.
- Certificates: make sure each shows issuer, how it was assessed, and verification status.

Done when: from any question, course or project you can reach the other two in one click.

## Step 7. Case studies (Business Playbook)  [~] (shipped 2026-12-19, PR #127, migration 0092 applied)
Paper: section 12.

- New Highway post type or separate section: structured template with location, sector, business stage, costs
  (ranges allowed), assumptions, suppliers, tools, channels, failures, lessons. Anonymous option.
- Sponsored content must be labelled and never ranked as independent experience.

Done when: a case study can be written with the template, searched, and filtered by sector and country.

## Step 8. Useful outcomes metric (north star)  [x] (shipped 2026-12-19, Admin > Analytics > Useful outcomes + dashboard card, no migration)
Paper: section 22.

- Admin dashboard card: monthly verified useful outcomes = accepted answers + completed project milestones +
  reused resources + documented learning applications. Deduplicated.
- Supporting: search success rate, first useful contribution, 30-day retention, project completion,
  cross-country collaborations, correction time, safety reports. All by country (uses Step 1).

Done when: the card shows a monthly number with a breakdown and a per-country view.

## Step 9. Low-data and languages  [~] (data saver shipped 2026-12-19; Translate link PR #129; language picker + i18n core part 2; French screens part 3, language field part 4 to do)
Paper: sections 3, 11, 20.

- Low-data mode toggle (no autoplay video, compressed images, text-first pages); check page weights.
- Language groundwork: move UI strings to a messages file, English first, then French. Arabic (right-to-left)
  later. Content gets a language field so search can filter by it.

Done when: low-data mode cuts page weight noticeably, and the app can switch to French for the main screens.

## Step 10. Referral program  [~] (shipped 2026-12-19, PR #128, migration 0093 applied; picked 2026-12-19: dashboard + funnel, share pack, fraud checks + clawback, tutor referrals from Etivio fee; milestones skipped)
Added 2026-12-18 at the owner's request.

What exists (migration 0060, live): everyone has an invite link (etivio.co/r/<code>); a friend who signs up through it
is linked to the inviter; when the friend's first paid order clears, the inviter gets a share of what they paid
(default 10%, capped) and the friend gets cash back (default 5%), both as wallet credit. Learners see it on
Learn > Invite friends; admins see Admin > Referrals; rates are in settings; the "referrals" switch turns rewards off.

To agree with the owner before building (proposals, nothing decided):
- Refer a tutor or coach: the inviter earns a share of that person's first sales.
- Rewards beyond the first order (milestones, e.g. 3 / 10 / 25 paying friends).
- Share cards and ready-made messages for WhatsApp, X and Instagram.
- Inviter dashboard: clicks, signups, paid friends, credit earned and pending.
- Fraud checks: same device or card, self-referrals, refund clawback.
- Referral numbers by country (uses Step 1).

Done when: the agreed items ship and the admin Referrals page shows the full funnel (clicks, signups, paid, credit).

## Step 11. Course outcomes: completed projects shown on courses  [~] (shipped 2026-12-19, PR #126, migration 0091 applied)
Added 2026-12-18 at the owner's request.

Coaches (and tutors) can add proof of what students built on a course:
- Each outcome is one of: images, a link, a video (link or upload to R2), or a written testimonial.
- Credits the student (with their consent, same rule as project showcase consent in migration 0085), shows the
  course, date and a short description.
- Shown on the public course page as a "What students built" section, and on the coach's profile.
- Admin can review, hide or remove any outcome (same pattern as Admin > Documents).

Done when: a coach can add an outcome of each type to a course, it shows on the course page after the student
consents, and admin can hide it.

## Later (paper says conditional / after usage proves it)
- Data library (datasets with publisher, method, licence, dates).
- Institutional workspaces (universities, NGOs, government) and paid institutional plans.
- Responsible AI: source-linked summaries and translation across Highway.
- Transparency reports, published moderation rules and appeals page.
- Country expansion per the launch gates (Nigeria first, then Ghana, Kenya, South Africa).

## Rules from the paper we follow in every step
- No paid ranking for answers; ads/sponsored always labelled.
- Private data never sold or used for training without permission.
- Contributors keep rights; projects state licence and credit.
- Nothing is removed from what already exists.
