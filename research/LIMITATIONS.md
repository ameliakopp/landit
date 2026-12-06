# Known limitations

Plain list of what this build does not do, or does with less certainty than it may look.

## Research coverage
- All 72 app fields are researched (63 original, plus 9 families added on 2026-12-06). Each file is a snapshot from 2026-12-05/06; pay and
  outlook figures age, and the BLS moved from its 2024-2034 to its 2025-2035 cycle during the build, so some
  files cite one-cycle-old figures (each figure says which release it is from).
- Pay is "sourced" for 421 of 539 specializations and "estimated" for 118 (usually a broader occupation's median,
  or salary sites that disagree); none is "insufficient" any more, but about 50 "sourced" profiles have ranges and no median
  (for example policy.tech_policy and sports.college_roster_management, built from a few job postings), and online
  coaching and virtual production rest only on a broader occupation or converted hourly pay.
- The 2026-12-06 pay pass could not open bls.gov, O*NET OnLine or the salary sites either (the BLS site refuses
  scripted clients and the BLS API's shared daily limit was used up). Its new figures were read from search-result
  text of the cited pages, and each profile's pay notes say so. The O*NET 31.0 task statements were downloaded
  directly from onetcenter.org. Senior pay and entry pay are often
  missing; each profile's `missing` list names the gaps.
- The fact-check pass re-searched 1,450 numbers and sources, fixed 345 and downgraded 51. Figures it could not
  re-find within its search budget were kept only when the cited page was specific and plausible, and the
  file's notes list them as not re-checked.
- Pay comes from public sources (mainly the BLS Occupational Employment and Wage Statistics and posted pay
  ranges). bls.gov is blocked from this build environment, so agents cite it through search results and the
  fact-check pass re-confirms figures by search, not by opening the BLS tables directly.
- Where a specialization has no reliable pay source, its pay is marked "insufficient" and no number is shown.
  That is deliberate, not a gap to fill with estimates.
- Specialization pay often maps to a broader occupation (one SOC code covers several specializations). The
  profile says which occupation the number is for.

## Matching
- The specialization step narrows within the student's top fields using the 15 work dimensions and
  motivations. It is a structured guess from a handful of answers, shown with a confidence level and its
  reasons, not a measurement.
- When more than one field is in play, the first question asks which field sounds closest. If the student skips
  it, the engine falls back to the old behavior and mostly explores the top-ranked field.
- In simulation, about 1.4% of students who answer with the closest-sounding choice (rather than only choices
  that name their job) end on a different specialization in the right field.

## Job postings (readiness quiz, specific internship)
- Links are read only for Greenhouse, Lever and Ashby, through their public posting APIs. Whether those APIs
  answer requests from a browser on another site was not confirmed (blocked from the build environment).
  If a request fails, the student is asked to paste the description. Every other site always asks for a paste.
- Role type uses the research profiles. If no profile matches well, it falls back to the field level from
  the title and duties, and the student confirms or corrects it.
- Skills are found with a fixed vocabulary of about 70 skills. Skills outside it are not picked up.
- The resume check compares words, so a skill described in different words may not count as shown.

## Size
- data/careers-index.json is about 890 KB and data/careers-match.json about 790 KB. Both load only when a
  student opens their career results (the index) or adds a job posting (the match file), not on first visit. The
  service worker always fetches them fresh and keeps a copy for offline use. Splitting the index by field would
  cut that load if it becomes a problem.
