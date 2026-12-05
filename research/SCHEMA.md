# Career intelligence data schema (v1)

All career research lives in `data/` as JSON. Nothing is hand-copied into `index.html`:
`node tools/build-careers.mjs` validates everything and generates `data/careers-db.js`, the compact
bundle the app loads.

```
data/
  taxonomy/dimensions.json   15 work dimensions, scale -2..+2 (shared, fixed ids)
  taxonomy/motivations.json  25 motivations (shared, fixed ids)
  taxonomy/skills.json       standardized skill vocabulary (shared; grows via new_skills merges)
  careers/<field_id>.json    one file per original app field (63), e.g. careers/brand.json
  careers/new-<family>.json  one file per NEW career family discovered in Phase 4
  careers/_cross.json        cross-field differentiation clusters + questions
  careers-db.js              GENERATED bundle for the app. Never edit by hand.
```

## Field file (`data/careers/<field_id>.json`)

```jsonc
{
  "schema": 1,
  "field_id": "brand",                 // matches DIRS id in index.html; new families use "new-<slug>"
  "field_title": "Brand marketing",
  "family": "Marketing & communications", // broad career family used for grouping
  "is_new_family": false,
  "adjacent_fields": ["data", "swe"],  // NEW families only: 2-4 existing app field ids whose students should also see this family
  "researched_at": "2026-12-06",
  "researcher_notes": "how the breakdown was decided; what was merged and why",
  "specializations": [ /* Profile, see below */ ],
  "clusters": [ /* Differentiation cluster, see below */ ],
  "questions": [ /* Refinement question, see below */ ],
  "new_skills": [ { "id": "snake_case", "name": "", "category": "technical|functional|analytical|creative|communication|interpersonal|strategic|operational|personal|knowledge", "definition": "" } ],
  "sources": [ { "id": "s1", "title": "", "publisher": "", "url": "", "accessed": "2026-12-06", "published": "2025-04", "scope": "US", "type": "government|association|employer_posting|salary_database|industry_research|academic|publication" } ]
}
```

## Profile (one per specialization)

Ids are `<field_id>.<slug>`, e.g. `brand.brand_strategy`. Every enum value below is exact.

```jsonc
{
  "id": "brand.brand_management",
  "name": "Brand management",
  "parent_field": "brand",
  "subcategory": "Consumer brand marketing",
  "status": "established",                 // established | emerging
  "summary": "One plain sentence a 19-year-old understands.",
  "titles": { "entry": ["Assistant Brand Manager"], "common": ["Brand Manager"], "alternative": ["Marketing Manager, Brand"] },
  "industries": ["CPG", "Beauty"],
  "employers": ["Procter & Gamble", "L'Oréal"],     // real, commonly cited examples
  "seniority": [ { "level": "entry", "title": "Assistant Brand Manager", "years": "0-2" } ],
  "progression": "ABM -> Brand Manager -> Senior BM -> Director -> VP/CMO",
  "related": ["brand.product_marketing"],            // other profile ids (any field)
  "education": { "typical": "Bachelor's (business, marketing, communications); MBA common for P&G-style ABM track", "certifications": [], "pathways": ["Marketing internship", "Rotational program"] },
  "new_grad_access": "medium",                       // high | medium | low  (how realistic straight out of undergrad)
  "work": {
    "description": "3-6 sentences, concrete: what data, what decisions, what outcome.",
    "responsibilities": ["..."],
    "day_to_day": ["Specific activities: 'Pull weekly Nielsen/Circana scan data and explain why share dropped in one retailer'"],
    "weekly": ["..."],
    "projects": ["..."],
    "problems_solved": ["..."],
    "stakeholders": ["..."],
    "collaboration": "who you work with and how",
    "environment": "office/hybrid/field/on-site; team shape",
    "tools": ["..."],
    "kpis": ["..."],
    "strategic_vs_exec": "how the mix shifts",
    "entry_vs_senior": "what juniors actually do vs seniors"
  },
  "skills": [ { "id": "brand_strategy", "importance": 3, "essential": true, "level": "entry", "trainable": true, "usage": "how THIS role uses it" } ],
       // importance 1-3; level entry|advanced; ids MUST exist in taxonomy/skills.json or this file's new_skills. 6-14 skills.
  "differentiating_skills": ["skill ids that separate this from its nearest neighbours"],
  "motivations": { "primary": ["influence", "creativity"], "secondary": ["data"], "why_rewarding": "", "drawn_to": "", "not_for": "who tends to dislike it" },
       // ids from taxonomy/motivations.json. 2-3 primary, 1-3 secondary.
  "dims": { "collab": 2, "structure": 0, "mode": 0, "level": -1, "pace": 1, "variability": 1, "audience": 0, "autonomy": 0, "breadth": 1, "horizon": 0, "stability": -1, "competition": 0, "schedule": -1, "location": 0, "physical": -2 },
       // ALL 15 dimensions, integers -2..+2 (see taxonomy/dimensions.json for poles)
  "experience": {
    "stressors": [], "frustrations": [], "burnout_risk": "medium",  // low | medium | high
    "hours": "typical weekly hours and pattern, e.g. '45-55; spikes before launches'",
    "work_life": "", "loves": [], "dislikes": []
  },
  "pay": {
    "region": "US",
    "currency": "USD",
    "entry": { "low": 55000, "high": 75000 },     // annual; null when unknown
    "mid":   { "low": null, "high": null },
    "senior":{ "low": null, "high": null },
    "median": 76950,                              // null when unknown
    "median_basis": "BLS OEWS May 2024, SOC 13-1161 Market research analysts and marketing specialists (closest SOC; not specific to this specialty)",
    "confidence": "sourced",                      // sourced (number appears in a cited source) | estimated (derived/triangulated, say how) | insufficient
    "source_ids": ["s1"],
    "structure": "base + annual bonus 5-15%",     // bonus / commission / equity / tips / overtime
    "variability": "low",                          // low | medium | high
    "factors": ["company size", "metro area"],
    "geography": "how it varies by US region/metro",
    "notes": "what is and is not known"
  },
  "outlook": {
    "demand": "growing",                           // growing | stable | declining | mixed | unknown
    "projection": { "pct": 7, "period": "2024-2034", "basis": "BLS SOC 13-1161", "source_id": "s1" },  // or null
    "trends": [], "emerging": [],
    "ai_exposure": "medium",                       // low | medium | high
    "ai_notes": "what AI changes in the actual tasks",
    "stability": "", "advancement": "", "future_specializations": []
  },
  "confidence": 0.7,                               // 0-1 overall research confidence for this profile
  "missing": ["pay.senior", "outlook.projection"],  // dotted paths you could NOT source. Be honest.
  "claims": [ { "text": "short factual claim", "source_id": "s2", "kind": "verified" } ],  // kind: verified | common_pattern | inference
  "researched_at": "2026-12-06"
}
```

### Research rules
- Only cite URLs that a search or fetch actually returned. Never invent a URL, number, or employer.
- Pay: US only, annual USD, dated. Use BLS OEWS / OOH for the closest SOC; use dated salary databases
  (e.g. Levels.fyi, Glassdoor, Payscale, association salary surveys) for specialty ranges. If the only
  number is for a broader occupation, keep it but say so in `median_basis` and use confidence `estimated`.
  If you cannot find anything, use nulls + `insufficient` and list it in `missing`.
- `dims`, `motivations` and `experience` are informed judgments: base them on job descriptions and
  practitioner accounts, record supporting sources in `claims` with kind `common_pattern` or `inference`.
- Avoid artificial distinctions: two titles that are the same work are ONE profile (put the other
  title in `titles.alternative`).
- Be specific. Not "analyzes consumer behavior" but what data, what tool, what decision, what outcome.

## Differentiation cluster

```jsonc
{
  "id": "brand.c1",
  "name": "Brand-side marketing roles",
  "members": ["brand.brand_management", "brand.product_marketing", "creator.creator_partnerships"],
  "common": "what they share",
  "differences": [ { "id": "brand.brand_management", "distinct": "the one-line essence of what makes this one different",
                     "responsibilities": "", "skills": ["skill ids"], "motivations": ["ids"], "preferences": "dims that separate it" } ],
  "question_ids": ["brand.q1", "brand.q2"],
  "fit_patterns": [ { "id": "brand.brand_management", "pattern": "answer pattern that signals a stronger fit" } ]
}
```

## Refinement question

Behavioral or situational. Never "Are you creative?". Each choice should point to a *kind of work*.

```jsonc
{
  "id": "brand.q1",
  "stage": "refine",                    // screen (broad, cross-family) | refine (within a field/cluster)
  "prompt": "Your campaign launched. Which part of the post-mortem do you want to own?",
  "choices": [
    { "id": "a", "label": "Why sales moved in Target but not Walmart",
      "effects": { "brand.brand_management": 2, "brand.consumer_insights": 1 },   // profile id -> -3..+3
      "dims": { "mode": 1 }, "motivations": ["data"] }                            // optional extra signals
  ],
  "differentiates": ["brand.brand_management", "brand.consumer_insights"],
  "dimensions": ["mode", "level"],
  "follow_up": { "a": ["brand.q3"] },   // optional: ask these next if this choice is picked
  "why": "what this question separates and why"
}
```
Every specialization must appear with a positive effect in at least one choice of at least one question.
