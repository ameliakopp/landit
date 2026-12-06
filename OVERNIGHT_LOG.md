# Overnight log

## Where things stand (summary, final for tonight)
- **Loop stopped:** goal 1 is done (everything passes, including after merging the pay helper). Goal 2 is blocked until the job boards are allowed (checked again at the end of the night; still refused). Nothing else can move tonight.
- **Tests:** everything passes; nothing needed fixing:
  - unit tests: 55 of 55
  - journeys A, B and C at phone and desktop widths, plus the cloud-restore journey
  - readiness, careers explorer and live jobs
- **Jobs database:** the collector is built and tested on saved sample data, but **0 jobs are collected**. This container's network blocks every job board (Greenhouse, Lever and Ashby all fail to resolve). Opening them needs a network change only you can approve.
- **Branch:** all work is on `claude/overnight-jobs`. Nothing was pushed to `main` or deployed.
- **Pay helper merged into this branch:**
  - 0 profiles with missing pay (was 4); 421 sourced, 118 estimated.
  - All 10 flagged data issues fixed. The validator now shows only the 10 known coverage gaps.
  - The new pay figures came from web search summaries, not the BLS or salary pages, because those sites are blocked here. Each pay note says so.
  - One merge conflict in `data/careers/sports.json`: both sides had added sources, so I kept both.
  - The helper also added `www.bls.gov` and `api.bls.gov` to the `landit` environment's allowed hosts; it says it did this itself. Worth a check, since environment changes normally ask you first.

## Fixed
- No failing tests to fix.
- Bug in my own new code: the early-career filter dropped "Associate Product Manager, New Grad" because the title contains "Manager". Fixed. "Manager" or "Lead" now counts as early career when the title also says intern, new grad, associate, junior, entry or apprentice.

## Jobs added, per role category
None yet. The network block is explained above.

What's ready:
- **`tools/collect-jobs.mjs`** reads public Greenhouse, Lever and Ashby boards only. It never logs in and never touches LinkedIn or Indeed.
- **Which jobs it keeps:** internships and entry-level jobs only. Every job needs a title, a company and an https link.
- **Role labels:** each job is labeled with one of the app's 547 roles by the existing posting classifier, using the title plus the full job description. Low-confidence labels are skipped.
- **Fields per job:**
  - title, company, location or remote, role, function, field
  - season (e.g. "Summer 2027", or "season not stated")
  - opens (the board's publish date), closes (only when the posting states a deadline)
  - apply link, source, date added
- **Clean-up:**
  - Duplicates (same company + title + location, or the same link) are dropped.
  - Listings past their deadline are dropped.
  - A job that disappears from a board it can reach is dropped as expired.
  - Every apply link is checked live, including Greenhouse's "job closed" redirect.
- **Safety:**
  - If no board is reachable, it leaves `data/jobs.json` untouched.
  - Boards it can't reach keep their existing jobs.
- **Commands:**
  - Run: `node tools/collect-jobs.mjs`
  - Show which roles have the fewest jobs: `node tools/collect-jobs.mjs --coverage`
- **Boards to read:** `data/jobs/boards.json` lists 48 boards. The board names come from memory, so the first run will show which are wrong; bad ones are reported and skipped. Most of these boards are tech companies, so marketing, finance, design and engineering roles will fill first. Nursing, teaching and law will stay nearly empty, because those employers mostly use Workday or their own sites, which have no public feed.
- **Test:** `tests/jobs.test.mjs` (2 tests, saved sample data).

## Couldn't do / double-check
- **Job boards are blocked here** (DNS fails for boards-api.greenhouse.io, api.lever.co and api.ashbyhq.com). Asking for a network change means an approval prompt, and nobody was awake, so I didn't ask. I also didn't put in jobs from web-search results, because I couldn't check that their links work, which breaks your quality rule.
- **Posting reader, title only:** given only "Software Engineering Intern, Summer 2027", it guesses campus recruiting, with low confidence. With a job description it gets it right. The collector always passes the description, so this doesn't affect the jobs database. But if a student pastes only a job title into the specific-internship path, they could get the wrong role. I didn't change it, because it's part of the quiz flow.
- **Decision:** "when applications open" = the date the board first published the job. Most boards don't give a close date, so `closes` is usually empty.

## Questions for the morning
1. Can I add `boards-api.greenhouse.io`, `api.lever.co` and `api.ashbyhq.com` to this environment's network? Then I can run the collector and fill the database.
2. Or would you rather it run on GitHub's servers on a schedule (a weekly GitHub Action that commits `data/jobs.json`)? It needs no network change, but it does commit to `main`, so I didn't add it.
3. For nursing, teaching, law and government roles: should I look for employers in those fields that use Greenhouse, Lever or Ashby? Or would you accept a source like USAJOBS? Its API needs a free key, which I didn't sign up for.
