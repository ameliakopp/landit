# Changelog

## 2026-12-06
- Readiness quiz, specific internship path: reads job postings (pasted, or Greenhouse/Lever/Ashby links),
  classifies the role from its duties against the research profiles (Product Marketing is no longer read as
  Brand), and asks fit, application and network questions about that posting and company. The exploration
  questions stay on the type-of-role path only.
- LinkedIn is one question. Labels follow the score; only 100% is "Ready to apply". Results are one overview
  with no click-through and a note that the score doesn't predict hiring.
- Added data/careers-match.json (title and term index per profile, built by tools/build-careers.mjs),
  job-engine.js, tests/job-engine.test.mjs and tests/e2e-readiness.mjs.
- Research moved to batches (tools/research-workflow.js, research/queue.json) after the search cap.

## 2026-12-05
- Taxonomies, schema, validator and build (research/SCHEMA.md, tools/).
- career-engine.js: adaptive specialization step with explained scoring, confidence and stop rules.
- App: "Narrow it down" from a career result, specialization results and profile pages.
- Brand marketing researched: 6 specializations, 39 sources, fact-checked.
- Discovery of missing career families: 9 established families queued, 24 rejected (research/discovery.json).
