# Jobs database log

## Where things stand (2026-12-07)
- **Jobs database: 512 live jobs** in `data/jobs.json`:
  - from 56 companies across 105 public job boards
  - covering 117 of the app's 547 roles, in 40 of its 77 fields
  - every apply link checked today; no duplicates, no expired listings
- **Tests:** all pass: 55 unit tests, every journey at phone and desktop widths, readiness, careers explorer and live jobs.
- **Branch:** everything is on `claude/overnight-jobs`. Nothing went to `main` and nothing was deployed. The app doesn't read `data/jobs.json` yet (see the questions at the bottom).
- **Network (you said yes):** I added the public Greenhouse, Lever and Ashby job-board hosts to the `landit` environment: 3 API hosts and 4 job-page hosts.
- **Pay helper (merged overnight):**
  - 0 profiles with missing pay (421 sourced, 118 estimated).
  - All 10 data warnings fixed.
  - Its new pay figures come from web search summaries, because the BLS and salary sites block scripts.

## Jobs per field
| Field | Jobs | Field | Jobs | Field | Jobs |
|---|---|---|---|---|---|
| Software engineering | 130 | Supply chain | 10 | Events | 3 |
| Operations | 55 | People/HR | 10 | Film | 3 |
| Hardware engineering | 32 | Legal | 9 | Civil engineering | 3 |
| Veterinary | 31 | Social media | 9 | Brand, partnerships, strategy, comms, sales | 3 each |
| AI | 30 | IT support | 9 | Policy, visual design, creator, music | 2 each |
| Recruiting | 28 | Engineering | 8 | VC, growth, program, fashion, agency, HVAC | 1 each |
| Medicine | 23 | Cybersecurity | 7 | | |
| Data | 20 | Journalism | 6 | | |
| UX/design | 14 | Games | 6 | | |
| Product management | 12 | Lab science | 4 | | |
| Finance | 11 | | | | |
| Accounting | 10 | | | | |

**Fields with 0 jobs (37):**
- advocacy, agri, arch, auto, aviation, bank, beauty, campaign, construct, consult, edu
- elec, firstresp, fitness, fundraise, geo, health, hosp, insure, intl, legis, manufact
- military, museum, nursing, planning, plumb, polcomms, polling, realestate, research
- socwork, sports, sustain, teaching, translate, wealth

Most of these fields hire through Workday, government portals or their own sites, which have no public feed (see below).

**Seasons:**
- Internships: 164 with a stated season (e.g. "Summer 2027") and 112 "season not stated".
- Full-time entry-level jobs: 236.
- **Close dates:** none of the boards give one, so `closes` is empty for every job. `opens` is the date the board first published the job.

## What I fixed in the collector
Before committing, I read through every job it kept. That found:

- **"Internal" and "International" counted as internships.** A missing word boundary let in jobs like "Internal Controls Specialist II". Fixed.
- **Wrong role labels.** Long company descriptions outvoted the title ("Software Engineer Intern" was labeled sales engineering). Fixed:
  - When a title names a kind of work, the label must be in that function.
  - The most specific title match wins ("Sales Development" goes to sales, not film development).
- **Industry roles given to generic jobs:**
  - **Examples:** a fintech "Applied Scientist" labeled computational biology, a Pinterest "UX Research" labeled campaign research, a "Collections Analyst" labeled museum collections.
  - **Fix:** a role tied to one industry now needs the description to mention that industry at least 3 times.
- **Program titles.** Jobs like "General Summer Internship" or "Fellowship" were pulled to HR or recruiting by the boilerplate about the internship program. Fix:
  - Titles that name only a program are skipped.
  - HR and recruiting labels need the title to say so.
- **Jobs that aren't for students.** Now excluded:
  - executive assistants
  - physicians
  - nurse practitioners and physician assistants, except new-grad and post-graduate programs
  - per-diem and relief shifts
- **Entry-level titles in non-tech fields.** "Assistant…" and "Coordinator…" now count as entry level, which is how media, events, fashion and veterinary jobs are titled.
- **http links.** Some boards publish `http://` links; they're upgraded to https.
- **Links on company sites.** Many apply links are on the company's own site (e.g. stripe.com), which this machine can't reach.
  - For those, the check uses the job's own entry in the board API, which answers 200 while the job is open and 404 once it closes.
  - Each job records which check it passed (`linkCheck`: "direct" for 281 jobs, "board" for 231).
- **Boards that answer 404** (7 of the first list) are marked `inactive` instead of being deleted.

## Known limits / double-check
- **The specific role within the right function is sometimes off.** Examples: a Patreon "Product Design Intern" labeled creator partnerships, some veterinary assistants labeled animal shelter work, frontend internships labeled embedded systems. Each job records `labelBy` ("title+description" or "description") and `confidence`.
- **Coverage skews to tech.** Greenhouse, Lever and Ashby are mostly used by tech, media and startups. Nursing, teaching, trades and government jobs need other sources (questions below).
- **Locations are as the company wrote them.** Some say "In-Office", and the city then appears only in the title.
- **Posting reader, title only:** given only the title "Software Engineering Intern, Summer 2027", the app's posting reader guesses campus recruiting. It needs the job description to get it right. I didn't change it, because it's part of the quiz flow.

## Questions for you
1. **Show these jobs in the app?** I can make the "Open roles" tab show matching jobs from `data/jobs.json` first, before the live board fetch and the search links. That changes the app, so I held off.
2. **Keep it fresh?** Run `NODE_USE_ENV_PROXY=1 node tools/collect-jobs.mjs` here any time. Or I can add a weekly GitHub Action that runs it and commits to `main`.
3. **Nursing, teaching and government:** USAJOBS has a free public API that needs a key (you'd sign up, not me). Hospital and school-district jobs mostly sit on Workday, which has no public feed I'm allowed to use.
