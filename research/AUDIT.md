# Career database audit (overnight project, parts A–H)

Run 2026-12-06 on `main`. Every number below came from running the tools named next to it, not from memory.

## Short version
- 547 specializations, up from 493. The growth is the smaller part of the work. Most of it went into putting every role under one structure: family → function → specialization, with industry as a separate tag.
- 0 structure errors. There are 20 warnings, listed below, and none were hidden.
- The coverage checklist has 296 real careers. 286 are mapped and 10 are open gaps, each with its reason.
- The job-posting classifier scores 97% on the main test set. Its held-out score (100%) is optimistic, because it was tuned after the held-out set's first run. See "Accuracy" below.
- **This is not comprehensive coverage.** It covers jobs with salaried or hourly employers that a college student could aim for. Performing careers, several engineering branches, physics, optometry, home health, school administration and faculty careers are not in it.

## What was done to the original 63 fields and 493 specializations
| | |
|---|---|
| Original app fields audited | 63 of 63, all kept. The app now has 77 fields, including 9 new families added earlier and 5 new areas from this project. |
| Specializations audited | 493 of 493, each remapped to a function in the new taxonomy |
| Duplicates or umbrella profiles fixed | 16: 15 merged or split in the taxonomy commit, plus `research.competitive_intelligence` merged into `strategy.market_intelligence` |
| Specializations that could never be the top match, fixed | 4 (`realestate.asset_management`, `fundraise.planned_giving`, `insure.cat_modeling`, `wealth.trust_administration`) |
| New specializations researched | 69: 61, then 8 more that closed coverage gaps |
| New areas | ad agencies, growth marketing, medicine, engineering, video games |

## The structure now (from `tools/validate-taxonomy.mjs --list`)
| Level | Count |
|---|---|
| Families | 28 |
| Functions (kinds of work) | 162 |
| Specializations | 547 (531 established, 16 emerging) |
| Industries (a tag, not a career) | 34 |
| Look-alike clusters, each with a line on how its members differ | 258 |
| Refinement questions | 511 |
| Title aliases | 15 |

Every profile has: what the work is, day-to-day work, skills, entry titles, pay with source and confidence, outlook, work-style dimensions, motivations, AI exposure, burnout, travel, and a `missing` list naming what research couldn't find.

## Validation (all passing after the last change)
- `node --test tests/*.test.mjs`: 53 pass, 0 fail. The checks include:
  - Each taxonomy rule is tested with a deliberately broken copy that must fail: wrong parent, duplicate, umbrella-as-job, industry-as-career, misfiled titles, thin research, pay geography, unsupported confidence.
  - Every specialization can be the top match in its field.
  - Near-tie two-field students reach their real fit.
  - The split data files rebuild the full index.
- End-to-end in Chromium:
  - The three journeys, at phone and desktop widths and on a simulated slow network.
  - The readiness quiz.
  - The careers explorer.
  - The spec pages.
  - Live job openings (with mocked job boards).

## Accuracy
| Test | Result | How much to trust it |
|---|---|---|
| Classifier, main set (35 look-alike postings) | 97% specialization, 97% function | Written alongside the classifier, so it's optimistic. 1 miss: an ops-analyst posting reads as product ops with **low** confidence and the right answer as its second pick. |
| Classifier, held-out set (30 postings) | First run: 88% specialization, 87% function. Now: 100% / 97%. | **Trust the first run more.** Fixes came after seeing those failures, so it's no longer truly held out. 1 miss: a deliberately vague "operations intern" posting, flagged low confidence. |
| Wrong answers given with high confidence | 0 on both sets | |
| Quiz reachability | Every one of 547 specializations can be reached | Simulation only, not real students |

A fair accuracy number needs about 50 real postings the system has never seen, scored once. Not done yet.

## Remaining gaps and warnings
**10 coverage gaps** (in `data/taxonomy/coverage.json`):
- actor and musician (out of scope)
- petroleum engineer, nuclear engineer, physicist, optometrist, home health aide, school principal, professor, massage therapist

**20 validator warnings:**
- 10 are the gaps above.
- 3 have thin research (1 sourced claim): `events.venue_events`, `recruit.high_volume`, `supply.retail_buying`.
- 3 have pay issues. For example, `swe.backend`'s entry range sits above its mid range, probably total pay vs base salary.
- 2 are too broad.
- 1 is a motivation mismatch.
- 1 is a skills mismatch: `firstresp.fire_prevention` shares no core skills with its function.

**Pay:**
- 415 sourced, 128 estimated, 4 insufficient.
- "Estimated" usually means mapped to a broader occupation.
- bls.gov was blocked from the build machine, so BLS figures were confirmed through search results, not the tables.
- A helper was set to fill these with BLS tables. It is waiting for permission to reach bls.gov.

**Confidence:** the median profile confidence is 0.6, and 35 profiles are below 0.5.

## What shipped alongside (items 1, 4–8)
- **Learning from outcomes:**
  - Check-ins log anonymous score snapshots.
  - Once 200 students report, area weights shift toward what predicts interviews (needs `supabase/outcomes.sql` run once).
  - Until then the weights are unchanged and the app says so.
- **Fewer questions:** answers already in the resume (work authorization, experience, links) are pre-filled and marked as such.
- **Progress saved everywhere:** the quiz position syncs to the account. The newest copy with real progress wins across devices.
- **Live openings:**
  - "Open roles" reads public Greenhouse, Lever and Ashby job boards for about 30 employers, filtered to internships and new-grad roles for the matched role near the user's city.
  - Only the company's board name is sent, never anything about the user.
  - Those boards were blocked from the build machine, so the live fetch was tested against mocked boards only. In a real browser, if a board refuses, the search links still show.
  - Most of those employers are tech companies, so roles in nursing, law or teaching usually fall back to the links.
- **Specific to-dos:** plan items name the target company, role, employers from the career file, and the posting date.
- **Load speed:**
  - The app loads a core file first (194KB compressed, down from 329KB).
  - It then loads only the user's area questions (about 12KB each), and waits for them before the role questions so nothing is scored on missing data.
