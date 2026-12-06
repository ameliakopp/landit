export const meta = {
  name: 'career-field-research-batch',
  description: 'Research each career field into sourced specialization profiles (one agent per field), then fact-check each file',
  phases: [
    { title: 'Research', detail: 'one agent per field writes data/careers/<id>.json' },
    { title: 'Fact-check', detail: 'one agent per field re-verifies pay, projections and sources' },
  ],
}

const SUMMARY = {
  type: 'object',
  properties: {
    field_id: { type: 'string' },
    spec_ids: { type: 'array', items: { type: 'string' } },
    n_sources: { type: 'number' },
    n_sourced_pay: { type: 'number' },
    validation_passed: { type: 'boolean' },
    notes: { type: 'string' },
    blockers: { type: 'string' },
  },
  required: ['field_id', 'spec_ids', 'n_sources', 'n_sourced_pay', 'validation_passed', 'notes', 'blockers'],
}
const CHECK = {
  type: 'object',
  properties: {
    field_id: { type: 'string' },
    checked: { type: 'number' },
    fixed: { type: 'array', items: { type: 'string' } },
    downgraded: { type: 'array', items: { type: 'string' } },
    validation_passed: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['field_id', 'checked', 'fixed', 'downgraded', 'validation_passed', 'notes'],
}

const researchPrompt = f => `You are a career researcher building one data file for a career-matching app used by US college students (Hirable, repo at /home/user/landit). Today is ${args.date}.

YOUR FIELD (from the app's existing data):
${JSON.stringify(f, null, 1)}
("occ" are O*NET-SOC codes the app already maps this field to; "titles" are internship titles it shows.)

${f.new ? `THIS IS A NEW CAREER FAMILY the app doesn't cover yet (from research/discovery.json): ${JSON.stringify(f.new)}. Use "field_id": "${f.id}", "is_new_family": true, "adjacent_fields": ${JSON.stringify(f.new.adjacent_fields)} (existing app field ids). Glance at existing files in /home/user/landit/data/careers/ so you don't duplicate a specialization that belongs to an existing field.
` : ""}TASK: write exactly one file, /home/user/landit/data/careers/${f.id}.json, following /home/user/landit/research/SCHEMA.md EXACTLY. Read these first:
- /home/user/landit/research/SCHEMA.md  (the schema, enums, research rules)
- /home/user/landit/data/taxonomy/dimensions.json  (the 15 dims and their -2..+2 poles)
- /home/user/landit/data/taxonomy/motivations.json (allowed motivation ids)
- /home/user/landit/data/taxonomy/skills.json (allowed skill ids; reuse these. Only add a new skill in the file's "new_skills" when nothing existing fits, and never a near-duplicate of an existing id.)

WHAT TO PRODUCE
1. Break the field into its REAL functional specializations: usually 4-8. A specialization must be meaningfully different work (different day-to-day, skills, stakeholders, or outcome). Do NOT split titles that are the same job; put the other names in titles.alternative. Include genuinely emerging specializations only if there is real evidence (job postings, industry reports) and mark status "emerging". Explain merge/split decisions in researcher_notes.
2. A full Profile for each (every schema section). Be concrete and specific: tools by name, real deliverables, real decisions, real KPIs. Write summaries a 19-year-old understands. No filler like "collaborates with stakeholders to drive results".
3. 1-3 clusters (groups of specializations in this field that students confuse) with differences and fit_patterns.
4. 4-7 refine questions ("stage":"refine", ids "${f.id}.q1".."${f.id}.qN"). Behavioral or situational ("Your team has two days left before X. What do you take?"), never self-labels like "Are you creative?". Each choice points to a kind of work and has effects on this file's profile ids (integers -3..+3; use negatives where a choice signals a poor fit), plus optional dims/motivations. Every specialization must get a positive effect somewhere. Choices should be roughly balanced so no profile wins every question. Use follow_up only for questions in this file.
5. sources[]: every URL you cite.

RESEARCH RULES (strict, the owner audits these)
- Use the WebSearch tool (load it with ToolSearch "select:WebSearch" if it is not already available). Direct fetches of bls.gov/onetonline may be blocked; rely on search results. Only cite URLs that a search actually returned to you. Never invent a URL, statistic, employer, or projection.
- Pay is US only, annual USD. Prefer BLS OEWS/Occupational Outlook Handbook for the closest SOC (say which SOC and year in median_basis). Specialty ranges may come from dated salary sources (Levels.fyi, Glassdoor, Payscale, association surveys) that your searches returned. If a number is for a broader occupation, mark confidence "estimated" and say so. If nothing is found, nulls + "insufficient" + list the path in "missing". Never present a guess as "sourced".
- BLS projections (outlook.projection) only when a search result shows the figure; cite it. Otherwise projection null and list "outlook.projection" in missing.
- dims, motivations, experience are informed judgment: base them on job descriptions/practitioner accounts and record supporting claims with kind "common_pattern" or "inference" (source_id optional for inference).
- SEARCH BUDGET: at most 14 WebSearch calls for this whole field (the budget is shared by many agents). Plan them: BLS OEWS/OOH pay + projection for the 1-3 closest SOCs first, then salary-site ranges for the most distinct specializations, then 2-4 searches on what the work actually is. Use what you already know to choose the split, but every number and URL must come from a search result.
- If WebSearch says the search budget is used up BEFORE you have enough to support pay for most profiles: do NOT write the file. Return validation_passed false and blockers "search budget exhausted". Never write a file whose sourced facts you did not actually find.
- confidence (0-1) per profile should honestly reflect how much is sourced.

DO NOT edit any other file in the repo (not the taxonomy, not index.html, not other careers files). Do not commit or push. Do not create other files.

VALIDATE: run  node /home/user/landit/tools/validate-field.mjs /home/user/landit/data/careers/${f.id}.json  and fix every ERROR until it prints "ok". Warnings are acceptable but fix the easy ones. Write the JSON with a script or the Write tool; make sure it is valid JSON (no comments).

Return the summary object: field_id, spec_ids, n_sources, n_sourced_pay (profiles with pay.confidence "sourced"), validation_passed, notes (1-3 sentences on how you split the field), blockers (anything you could not find; "" if none).`

const checkPrompt = (f, r) => `You are the fact-checker for one career data file in the repo at /home/user/landit: /home/user/landit/data/careers/${f.id}.json (schema: /home/user/landit/research/SCHEMA.md). Today is ${args.date}. The researcher reported: ${JSON.stringify(r)}.

Your job is to catch fabrication and overstatement, not to rewrite the file. SEARCH BUDGET: at most 7 WebSearch calls (shared budget). Spend them on the 'sourced' pay figures and projections first. Anything you could not re-confirm stays as-is only if the researcher's source is specific and plausible; otherwise downgrade it. If WebSearch reports the budget is used up, stop searching and say exactly what was not re-checked in notes.
1. For every profile whose pay.confidence is "sourced", and every non-null outlook.projection, re-check the number with the WebSearch tool (load it via ToolSearch "select:WebSearch" if needed). The cited source must plausibly contain that number for that occupation. If you cannot confirm it: correct it if a search gives the right figure (update the source entry), otherwise downgrade pay.confidence to "estimated" (if the figure is a reasonable derivation, explain in pay.notes) or set nulls + "insufficient", and add the path to "missing".
2. Check every source URL looks like a real page from a real publisher (not an invented path). Search for any that look suspicious; remove sources and claims you cannot confirm, and fix references.
3. Look for generic filler in work.description/day_to_day ("collaborate with stakeholders to drive results") and for two profiles that are really the same job. Tighten wording where weak; merge duplicates only if clearly identical (and then fix question effects and clusters).
4. Lower a profile's "confidence" if much of it is unsourced.
Edit only that one file. Do not commit. Then run  node /home/user/landit/tools/validate-field.mjs /home/user/landit/data/careers/${f.id}.json  and make sure it prints ok.
Return: field_id, checked (number of numbers/sources checked), fixed (short descriptions), downgraded (profile ids whose pay/projection confidence you lowered), validation_passed, notes.`

phase('Research')
const out = await pipeline(
  args.fields,
  f => agent(researchPrompt(f), { label: `research:${f.id}`, phase: 'Research', schema: SUMMARY }),
  (r, f) => r ? agent(checkPrompt(f, r), { label: `check:${f.id}`, phase: 'Fact-check', schema: CHECK }).then(c => ({ research: r, check: c })) : { research: null, check: null, field_id: f.id },
)
return out.map((o, i) => o || { field_id: args.fields[i].id, failed: true })
