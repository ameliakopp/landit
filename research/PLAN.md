# Career intelligence build: execution plan

Goal: turn the career quiz into an adaptive, research-backed match that narrows from a field to a real
specialization, explains itself, and shows sourced facts about the work. Started 2026-12-05.

Checkpoint before any change: branch `backup/pre-career-intel` (commit cde5b10) on origin.
(Tags can't be pushed from this environment, so the checkpoint is a branch.)

## Phases and status

| # | Phase | Status | Where |
|---|---|---|---|
| 1 | Audit app, checkpoint | done | research/ARCHITECTURE.md, backup branch |
| 2–3 | Research every app field into specializations with full profiles | in batches of ~8 fields (see below); brand done | data/careers/<field>.json |
| 4 | Discover missing career families | 9 families found (research/discovery.json), queued for research | data/careers/new-<family>.json |
| 5 | Normalized database | done (schema + validator + build) | research/SCHEMA.md, tools/validate-field.mjs, tools/build-careers.mjs, data/careers-index.json |
| 6 | Differentiation engine | done in code; cross-field clusters after phase 2 | career-engine.js, data/careers/_cross.json |
| 7 | Adaptive quiz intelligence | done in code | career-engine.js + index.html (#spec, #spec-r, #sp-<id>) |
| 8 | Implementation in the app | done, ships when data lands | index.html, sw.js |
| 9 | Tests | engine unit tests pass; data tests run after research | tests/ |
| 10 | Tracking | ongoing | research/*.md |

Live per-field status is in research/TRACKER.md (generated).

## How the research is run
- One agent per field reads research/SCHEMA.md and the shared taxonomies, searches the web, and writes
  only its own file. It must pass `node tools/validate-field.mjs` before finishing.
- A second agent per field fact-checks every "sourced" pay figure and projection by searching again,
  downgrades what it can't confirm, removes unconfirmable sources, and tightens filler.
- Shared ids (15 dimensions, 25 motivations, the skill vocabulary) are fixed up front so parallel agents
  can't invent incompatible taxonomies. New skills go into each file's `new_skills` and are merged by the build.
- Results of each fact-check are recorded in research/factcheck.json.

## Batching (why the research is paced)
Web search is capped at 200 searches per turn, shared by every agent in that turn. The first attempt to
research all fields at once used up the cap with only brand finished. Now each turn runs one batch of about
8 fields with tools/research-workflow.js, which caps each research agent at 14 searches and each fact-check
agent at 7, and tells agents not to write a file once their searches run out. The work queue is
research/queue.json (62 remaining app fields + 9 new families). After each batch: collect results, build,
test, commit, push, then a scheduled message starts the next turn and batch.

## How to resume
1. `node tools/build-careers.mjs` shows which fields have files and which fail validation (research/TRACKER.md).
2. For fields with no file, run `Workflow({scriptPath:"tools/research-workflow.js", args:{date, fields:[...]}})`
   with up to 8 items from research/queue.json (items whose id has no file in data/careers/), or fix by hand.
3. Rebuild, run `node --test tests/*.test.mjs`, then commit and push to main (GitHub Pages deploys).
