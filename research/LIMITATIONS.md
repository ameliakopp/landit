# Known limitations

Plain list of what this build does not do, or does with less certainty than it may look.

## Research coverage
- Fields are researched in batches because web search is capped per turn (see PLAN.md). Until a field has a
  file in data/careers/, its career result has no "Narrow it down" step and no sourced profile pages.
  research/TRACKER.md is the live count.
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
- New career families only join through an adjacent app field, so a student whose top fields aren't
  adjacent to a new family won't see it.

## Job postings (readiness quiz, specific internship)
- Links are read only for Greenhouse, Lever and Ashby, through their public posting APIs. Whether those APIs
  answer requests from a browser on another site was not confirmed (blocked from the build environment).
  If a request fails, the student is asked to paste the description. Every other site always asks for a paste.
- Role type uses the research profiles. For fields without research yet, it falls back to the field level
  from the title and duties, and the student confirms or corrects it.
- Skills are found with a fixed vocabulary of about 70 skills. Skills outside it are not picked up.
- The resume check compares words, so a skill described in different words may not count as shown.
