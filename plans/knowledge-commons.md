# Knowledge commons: people, Elders, Library, Highway

Status: thinking out loud with the founder, 2026-12-17. Nothing here is built. Open decisions are at the end.

## The idea

Etivio is not only a course marketplace. It is where Africans document, share and find knowledge, recognise the
people who carry it, and work together. Example: master's students who want to meet and study, share research papers,
find collaborators for a project. Over time someone who keeps helping becomes a key person in their field, with a
name tag that says so. Fields include education, research, sports, wellness, African history and culture, tech,
farming and more.

```
LEARN     courses, coaching            how Etivio earns money
HIGHWAY   conversations, Q&A           where people meet
LIBRARY   free books, papers, data     what Africa keeps
PROJECTS  build together               what Africa makes
PEOPLE    who knows what, recognised   who Africa can call on
CREATE    where anyone contributes to all of the above (today's Teach area)
```

## 1. People: who you are, and recognition

- **Knowledge profile:** what you study or do, your field(s), what you have done, and what you are *looking for*
  ("people to help with data collection").
- **Stated vs verified:** what someone says about themselves shows as stated; what Etivio or the community has checked
  (student ID, degree, approved contributions) shows as verified. Each credential names who issued it (white paper
  section 10).
- **Recognition per field, with real names, not generic levels:**
  - **Knowledge Keeper · <field>**: consistently helpful in a field (approved resources, accepted answers, reviews).
  - **Elder · <field>**: has put out a lot of trusted educational content in that field. Elders can publish
    instantly, review others' work, and sell their work as well as share it free.
  - Becoming an Elder: reach the threshold in a field, nominated by at least one existing Elder, light final check by
    Etivio. Can be removed for abuse so it keeps its meaning.
  - **First Elders:** Etivio invites a founding group per field; after that it grows on its own.

### Staff roles and verified badges (appointed by a super admin)
Separate from earned recognition. Shown as a coloured verified badge next to the name everywhere (solid colours).

| Role | Badge | Today | Does |
|---|---|---|---|
| Super Admin | red | super_admin | Everything |
| Sub Admin | red | new | Most of admin except Finance, Team, Settings (to confirm) |
| Moderator | orange | new | Highway and community reports, hide posts, strikes |
| Support Agent | green | new | Support chats, course messages |
| Community Manager | grey | community_owner (coming soon) | Runs communities |
| Event Host | yellow | event_manager (coming soon) | Live sessions, events |
| Content Creator | purple | to decide | Tutors/coaches, in-house content_editor, or a new role |

Users page role switcher becomes the "Manage roles" menu; admin sidebar gets a Roles list (who holds each role).

### Earned access (instead of a post count)
Unlocks come from usefulness, not volume (a 1,000-post rule would reward spam). Example: DMs open to anyone after
5 accepted answers or 25 useful votes; before that, DMs only with people who follow you back. Strikes pause unlocks.
Course completions and tutor/coach status can count toward recognition.

## 2. Library: free knowledge people contribute

- Books, research papers, study notes, datasets, documentation of African knowledge. Free, separate from the paid
  marketplace. Searchable by field, country, language, type.
- Submitted through **Create** (next to courses and products).
- This is the white paper's data library (section 7), brought forward.
- **Rights first:** own work, open access, or free-to-share only. Every public item states its licence and original
  author. Copyright takedown process; repeat offenders lose upload rights.

### Visibility
| Option | Who sees it | Approval |
|---|---|---|
| Private | Only me | None |
| Link only | Anyone with the link; not listed or searchable | Automatic checks only (held back for brand-new accounts) |
| Group | Members of a community or project | Group owner |
| Public | Library and search; counts toward recognition | Yes, see below |

### Approval without Etivio as the bottleneck
1. Automatic checks for everything, in seconds: file type, size, malware scan, existing AI text/image checks,
   duplicate check (file hash).
2. Then by uploader: **Elder** in the field → public immediately, spot-checked later. **Verified/recognised** → one
   approval from an Elder in the field. **New member** → two approvals from Elders or Knowledge Keepers.
3. Nobody reviews within ~5 days → Etivio editors.
4. Reviewing earns recognition. Enough reports hide an item until checked.

### Upload security
- Allow-list: PDF, EPUB, Word, PowerPoint, CSV/Excel, images, audio. No executables, HTML or SVG.
- Malware scan on every file (needs a scanning service; R2 does not scan; small extra cost).
- Files served from a separate domain (e.g. files.etivio.co) with short-lived links, so a bad file can't touch
  etivio.co sessions.
- Strip photo location data (EXIF) from images.
- Storage limits that grow with recognition.

### What counts toward recognition
Counts: approved public items; saves/downloads by distinct real people (not yourself, not brand-new accounts);
useful votes; accepted answers; reuse (cited in an answer, used in a course or project); reviews done for others.
Does not count: unapproved uploads, own downloads, bursts from new accounts, taken-down items. Takedowns and strikes
count against you.

## 3. Projects and study groups
"I'm doing my master's, here's my project, I need people": open projects (roadmap step 5) plus study groups and
meetups through communities and events. The profile's "looking for" line makes people findable.

## 4. Highway ties it together
Questions and discussion happen on Highway; a good answer can become a Library resource; a discussion can become a
project; helping earns recognition. Admin side of Highway is an **editor's desk** (weekly seeded question, save a
thread as a resource, mark advice outdated), not a list of all posts. Moderation stays report-based.

## Open decisions
1. Names: Elder and Knowledge Keeper (liked by founder), or others.
2. Library submissions: anyone with review (recommended) vs verified only at first.
3. Peer review by Elders with Etivio as fallback after ~5 days: confirm.
4. Link-only sharing for brand-new accounts: held back until a few approved items (recommended).
5. Malware scanning service: pick one after pricing.
6. Content Creator role meaning; Sub Admin powers.
7. Order: 3a recognition + roles/badges, 3b Library, 3c Highway Q&A, then search (recommended).
