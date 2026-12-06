# Open questions for the owner

1. Search cap. Research runs about 8 fields per turn because of the 200-searches-per-turn limit. Raising
   CLAUDE_CODE_MAX_WEB_SEARCHES_PER_SESSION would let bigger batches run.
2. New families. Nine families were found and queued (IT support, civil engineering, manufacturing,
   agriculture, veterinary, geoscience, urban planning, museums, translation). Should any of them become
   full fields in the main career quiz, or stay reachable only through the specialization step?
3. Job-board links. If Greenhouse/Lever/Ashby block browser requests, reading links would need a small
   server-side fetch (for example a Supabase edge function). Today the app falls back to pasting.
4. Readiness labels. Implemented as: <50 Developing your foundation, 50–74 Building your fit,
   75–89 Strong candidate potential, 90–99 Almost ready, 100 Ready to apply. Change the wording if wanted.
