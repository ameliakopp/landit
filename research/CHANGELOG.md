# Changelog

## 2026-12-06 (nine new fields)
- The nine researched families are now full app fields (72 total): itsupport, civileng, manufact, agri, vet,
  geo, planning, museum, translate. Each has career-quiz tags and tasks, skills, titles, title keywords, pay
  band, hours, O*NET occupations (36 occupations added to the embedded O*NET table) and the specialization
  research. Their keywords are checked before broad ones (KW_FIRST). Field pictures still use the default.
- Research files renamed from new-<slug> to <slug>.

## 2026-12-06 (research complete)
- Research batches 2 to 10: all 63 app fields and 9 new career families researched and fact-checked
  (72 files, 493 specializations, 430 questions, 2,273 source URLs).
- Career quiz: multi-field sessions now open with a field screen. It doesn't count toward the question limit
  or the minimum answers, and it can be skipped. See PLAN.md, "Cross-field differentiation".
- Build: reads every DIRS.push block in index.html (it had read only the first, so the tracker filed 39 app
  fields under new families and new families couldn't name those fields as adjacent).
- Build: shared titles are weighted instead of dropped, so a posting titled like a common role still
  matches (fixed the brand fixture reading as visual design).
- Data fixes where a specialization could never be the top match: realestate.asset_management,
  fundraise.planned_giving, insure.cat_modeling, wealth.trust_administration (one separating choice each).
- research.competitive_intelligence merged into strategy.market_intelligence (same job in two files).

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
