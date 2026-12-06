# Open questions for the owner

1. Pictures for the nine new fields (FIELD_IMG in index.html). They show the default picture until added.
2. Field screen wording. The first multi-field question reads "Which of these sounds closest to the work you
   want?" with the field names as choices. Change the wording if wanted.
3. Job-board links. If Greenhouse/Lever/Ashby block browser requests, reading links would need a small
   server-side fetch (for example a Supabase edge function). Today the app falls back to pasting.
4. Readiness labels. Implemented as: <50 Developing your foundation, 50–74 Building your fit,
   75–89 Strong candidate potential, 90–99 Almost ready, 100 Ready to apply. Change the wording if wanted.
5. Data size. The career index is about 890 KB. Split it by field if first loads feel slow on phones.
