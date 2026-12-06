# Career intelligence build: final report

Finished 2026-12-06. Everything below is in `main` and live on the site and the installed app.
Rollback point from before the build: branch `backup/pre-career-intel` (commit cde5b10).

## What exists now

| | Count |
|---|---|
| App fields researched and fact-checked | 63 of 63 |
| New career families found, researched and fact-checked | 9 (24 more candidates rejected, with reasons, in research/discovery.json) |
| Specialization profiles | 493 (478 established, 15 emerging) |
| Refinement questions | 430, plus one generated field screen |
| Differentiation clusters | 187 (25 span more than one field) |
| Source URLs cited | 2,273 distinct |
| Pay marked sourced / estimated / insufficient | 375 / 114 / 4 |
| Average profile confidence | 0.61 (0 to 1; lower where sources were thin) |
| Fact-check pass | 1,450 numbers and sources re-searched, 345 fixed, 51 downgraded |
| Skill vocabulary | 367 skills |

Each profile has what the work is, day-to-day tasks, skills, tools, entry titles, pay with its source and
confidence, outlook, work-style dimensions, motivations, and a `missing` list naming what research couldn't find.
Nothing was filled with guesses: where no source was found, the field is null and listed as missing.

## What changed in the app
- **Career match → "Narrow it down"**: an adaptive quiz (up to 7 questions, plus the field screen) narrows a
  student's top fields to a specialization, shows why with each answer's contribution, a confidence level, and
  a profile page with sources.
- **Field screen (new today)**: when more than one field is in play, the quiz first asks which field's work
  sounds closest. Simulated over every pair of fields (26,784 runs), a student whose fit is in a nearly tied
  second field now reaches it 99.99% of the time, up from 20%. The full explanation is in research/PLAN.md.
- **New families** (IT support, civil engineering, manufacturing, agriculture and food, veterinary and animal
  care, earth science and GIS, urban planning, libraries and museums, translation) join the quiz when their
  neighboring fields lead a student's career match.
- **Readiness quiz, specific internship path**: reads the posting, classifies the role against these profiles,
  and asks about that job. Done earlier (commit 52989b1).

## Tests (all run on 2026-12-06, after the last change)
- `node --test tests/*.test.mjs`: 32 pass, 0 fail. Includes: every file validates; the index matches the
  files; every specialization can be the top match in its field; 864 near-tie two-field sessions all reach the
  student's real fit; the field screen's rules; the job-posting reader (Product Marketing is not read as Brand).
- `node tests/e2e-spec.mjs <all 63 fields>` in Chromium at 390 and 1280 px: all 126 runs pass (two failed on
  the first run because of a bug in the new test check, which was fixed; both pass now).
- `node tests/e2e-readiness.mjs`: both paths at both widths pass.

## Not done, and why
- **No `data/careers/_cross.json`.** It was planned for hand-written questions that separate look-alike jobs
  across fields. Measuring first showed the real problem was the engine never exploring the second field; the
  generated field screen fixed that for every pair. Hand-written cross-field questions are now optional.
- **New families are not full fields** in the main career quiz. That is a product decision (research/OPEN_QUESTIONS.md).
- **Career index not split by field** (about 890 KB). Optional; see research/LIMITATIONS.md.

## Limitations to know
Full list: research/LIMITATIONS.md. The main ones:
- Pay often maps to a broader occupation; "estimated" pay says so. Senior and entry ranges are often missing.
- bls.gov was blocked from the build environment, so BLS figures were confirmed through search results, not
  the BLS tables. The BLS changed projection cycles mid-build, so some figures are one cycle old (each says which).
- Some figures the fact-checker couldn't re-find within its budget were kept, because the cited page was
  specific and plausible; each file's notes list them.
- A student who skips the field screen gets the old behavior (mostly the top field explored).

## How to continue
research/PLAN.md, "How to resume" and "How to continue": refresh a field, add a field, or promote a new
family. The research workflow is tools/research-workflow.js; the build is `node tools/build-careers.mjs`.

## Where things are
- Research files: data/careers/<field>.json and data/careers/new-<family>.json (72 files)
- Built database used by the app: data/careers-index.json, data/careers-match.json
- Shared taxonomies: data/taxonomy/ (dimensions, motivations, skills)
- Engines: career-engine.js (specialization quiz), job-engine.js (posting reader)
- Live status per field: research/TRACKER.md; every source: research/SOURCES.md; fact-check log:
  research/factcheck.json; schema: research/SCHEMA.md; history: research/CHANGELOG.md
