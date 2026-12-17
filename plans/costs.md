# Monthly running cost at 10,000 monthly active users

Estimate written 2026-12-17 from each provider's public pricing as known in mid-2026. Prices change: check each
provider's pricing page before budgeting. Amounts in US dollars.

## Assumptions
- 10,000 people use Etivio at least once a month; about 1,500 on a typical day.
- An average active user opens ~40 pages a month (learning, Highway, profile).
- Most course video is YouTube embeds (free); some uploaded video and files live on Cloudflare R2.
- ~8 emails per user per month (sign-in links, notifications, digests).
- About 1 in 5 users uses the AI lesson assistant, ~30 questions a month each.
- Domain and Cloudflare account: free (as today).

## Estimate

| Service | What it does for Etivio | Free / included | Expected at 10k MAU |
|---|---|---|---|
| **Vercel Pro** | Hosts the app | $20/month per seat, generous included usage | **$20–100** (base + overage on requests and function time if traffic is heavy) |
| **Supabase Pro** | Database, logins, realtime | $25/month incl. small compute, 100k MAU, 8 GB DB, 250 GB egress | **$25–50** (may need the next compute size up) |
| **Cloudflare R2** | File and video storage | 10 GB storage, 1M writes, 10M reads free; no download fees | **$0–15** (grows with uploaded video and the Library) |
| **Resend** | Email | Free: 3,000/month | **$20–90** (~80,000 emails/month: Pro covers 50k, Scale ~100k) |
| **Cloudflare Workers AI** | Moderation checks, lesson assistant, tutor AI tools | 10,000 "neurons" a day free | **$10–150** (depends on model size and how much the assistant is used) |
| **Cloudflare TURN** | Keeps coaching video calls connected | 1 TB/month free | **$0** |
| **ElevenLabs** | AI voice | Small free tier | **$0–22** |
| **Firecrawl** | Link previews / page reading | 500 free credits | **$0–16** |
| **YouTube API** | Playlist import | Free quota | **$0** |
| **Paystack** | Payments | No monthly fee | Per sale: 1.5% + ₦100 local (capped ₦2,000), ~3.9% international. Paid out of revenue, not a fixed cost |

### Total
| Scenario | Monthly |
|---|---|
| Light use (little AI, weekly digests) | **~$80–120** |
| Expected | **~$150–250** |
| Heavy (AI assistant popular, daily emails, lots of uploaded video) | **~$350–450** |

That is roughly **$0.01–0.04 per active user per month**.

## Biggest levers to keep it low
1. **Email** is the easiest cost to blow up: keep digests weekly, let people turn notifications off, batch them.
2. **AI:** use small models for moderation and summaries; cap assistant questions per user per day.
3. **Video:** keep course video on YouTube (unlisted) where possible; R2 is cheap to store but uploads add up.
4. **Vercel:** cache public pages (courses, profiles, Library) so they don't run server code on every visit.

## New costs from the knowledge-commons plan
- **Malware scanning** for Library uploads: to price (pay-per-scan APIs or a small self-hosted scanner).
- **Library storage** on R2: $0.015 per GB a month after the free 10 GB (1,000 GB ≈ $15/month).
- **Separate file domain:** free on Cloudflare.
