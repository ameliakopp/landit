# Architecture and audit (2026-12-05)

## What existed before this build
- **One static page**: `index.html` (about 4,000 lines; HTML, CSS and JS in one file), served by GitHub
  Pages; the same file is the installed phone/desktop app via `sw.js` + `manifest.webmanifest`.
- **State**: one object `S` saved to localStorage and, when signed in, to Supabase (`cloudSave`). No server code.
- **Routing**: hash routes (`#r-career`, `#me`, …) handled by `render0()`.
- **Career quiz** (`QUIZ.career`): track, self-knowledge, work environment, team-role pairs, energy,
  "kind of days" pairs, three rounds of task ratings (`BROAD_TASKS`, `QTASKS`, `adaptTasks`), wants,
  relocation, exposure, dream job.
- **Career scoring** (`careerResult`): for each of 63 fields (`DIRS`), task-rating score + RIASEC cosine
  against O*NET interest profiles (`FIELD_OCC`) + resume keywords + environment/track/pay bonuses.
  Returns the top 6 fields with a percentage. Field facts (pay band, hours, skills, titles) are short
  hand-written maps in `index.html`.
- **Limits found**: results stop at the field level (e.g. "Brand marketing"), no notion of specializations,
  no explanation beyond the top loved tasks, pay is a 4-step band without sources, no adaptive questioning.

## What this build adds (nothing existing was removed)
```
data/taxonomy/*.json        shared ids: 15 work dimensions, 25 motivations, skill vocabulary
data/careers/<field>.json   one research file per field (profiles, clusters, questions, sources)
data/careers-index.json     GENERATED compact index the app loads on demand
career-engine.js            pure scoring/question-selection engine (browser + Node tests)
tools/validate-field.mjs    schema validator for one file
tools/build-careers.mjs     validates everything, merges new skills, writes the index + trackers
tests/*.test.mjs            node:test unit + data tests
research/*.md               plan, schema, tracker, sources, changelog, open questions, limitations
```
- **Database technology**: kept as static JSON files in the repo (the app has no server; GitHub Pages
  serves files). The "database" is normalized by id: profiles reference skills/motivations/dimensions by
  id, questions reference profiles by id, sources are per file and referenced by id from pay, projections
  and claims. The build script is the integrity check (unique ids, every reference resolves).
- **Loading**: the index (~hundreds of KB) is fetched only when a student opens the specialization step,
  and a field's full research file only when they open a profile. The page load is unchanged.
  `sw.js` serves `data/` and `career-engine.js` network-first with an offline fallback.

## The specialization step (new screens)
- Entry: a link on the career result page under the hero ("Narrow it down…").
- `#spec`: adaptive questions. Candidates are the specializations of the student's top 3 fields (plus
  near ties). Before any question, each candidate already has a score from the existing quiz:
  field rank, the student's work-style answers mapped to the 15 dimensions, their motivations, and
  "things I don't want". Each step asks the unasked question that best separates the current top 4,
  preferring follow-ups. It stops at 7 questions, or after 3+ answers when the leader is 3+ points
  clear, or when no remaining question separates the leaders. Every question can be skipped.
- `#spec-r`: best fit, confidence (strong/likely/early read and why), why it fits, what might not,
  conflicting answers, what we'd still want to know, two alternatives (one from another field when
  close), and the full ranked list with each score broken down.
- `#spec-<field>`: the same flow for one field (from the chips at the bottom of the results).
- `#sp-<profile id>`: the profile page: the work, a normal day, how you're judged, skills (must-have vs
  nice to have, day-one vs builds over time), who it suits, the hard parts, pay with sources and
  confidence, outlook and AI exposure, how to get in, sources and what we couldn't verify.
- Saved in `S.spec` (engine state: candidates, answers). Answers to questions that disappear in a data
  update reset the session instead of crashing.

## Scoring, in one place
`career-engine.js` → `W` holds every weight. Each point is recorded as a "part" with a label, so the
total always equals the sum of visible reasons (tested).
