// Jobs database: internships and entry-level roles from public job boards (Greenhouse, Lever, Ashby),
// each labeled with one of the app's roles (a specialization id from data/careers-index.json).
//
// Run:  node tools/collect-jobs.mjs                 fetch every board in data/jobs/boards.json, check links, write data/jobs.json
//       node tools/collect-jobs.mjs --fixtures DIR  read saved board responses (DIR/<ats>-<token>.json) instead of the network
//       node tools/collect-jobs.mjs --coverage      print job counts per role, emptiest first (no fetching)
//
// Rules: early-career only; title, company and apply link required; the role must classify with medium or high
// confidence; duplicates dropped; listings gone from their board are dropped as expired; every link is checked.
// Only public board endpoints are read. No logins, no LinkedIn or Indeed.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const JE = require("../job-engine.js");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const P = p => path.join(root, p);
const readJ = (p, d) => { try { return JSON.parse(fs.readFileSync(P(p), "utf8")); } catch { return d; } };

export const EARLY = /\b(intern|internship|co-?op|new grad(uate)?|graduate (program|scheme|analyst|associate)|entry[- ]level|junior|early[- ]career|university (grad|hire)|campus|apprentice(ship)?|fellowship|summer analyst|associate i\b|analyst i\b|level 1\b)/i;
export const SENIOR = /\b(senior|sr\.?|staff|principal|director|head of|vp|vice president|chief)\b/i;
// "Manager" or "Lead" is fine in an early-career title ("Associate Product Manager, New Grad"), not otherwise
const MID = /\b(manager|lead|architect)\b/i, ENTRY_WORD = /\b(intern|new grad|associate|junior|entry|apprentice|rotational)\b/i;
export const isEarly = t => EARLY.test(t) && !SENIOR.test(t) && (!MID.test(t) || ENTRY_WORD.test(t));
const strip = h => String(h || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/\n\s*\n+/g, "\n").trim();

export function boardUrl(b) {
  return b.ats === "greenhouse" ? `https://boards-api.greenhouse.io/v1/boards/${b.token}/jobs?content=true`
    : b.ats === "lever" ? `https://api.lever.co/v0/postings/${b.token}?mode=json`
    : b.ats === "ashby" ? `https://api.ashbyhq.com/posting-api/job-board/${b.token}?includeCompensation=false` : null;
}
// one shape for all three boards
export function normalize(b, j) {
  const L = b.ats === "greenhouse" ? (j.jobs || []).map(x => ({ title: x.title, location: x.location && x.location.name, url: x.absolute_url, text: strip(x.content), posted: x.first_published || x.updated_at, extId: String(x.id) }))
    : b.ats === "lever" ? (Array.isArray(j) ? j : []).map(x => ({ title: x.text, location: (x.categories && (x.categories.location || (x.categories.allLocations || [])[0])) || (x.workplaceType === "remote" ? "Remote" : ""), url: x.hostedUrl, text: strip(x.descriptionPlain || x.description) + "\n" + (x.lists || []).map(l => l.text + "\n" + strip(l.content)).join("\n"), posted: x.createdAt ? new Date(x.createdAt).toISOString() : null, extId: x.id }))
    : (j.jobs || []).map(x => ({ title: x.title, location: x.isRemote && !x.location ? "Remote" : x.location, url: x.jobUrl || x.applyUrl, text: strip(x.descriptionHtml || x.descriptionPlain), posted: x.publishedAt, extId: x.id }));
  return L.map(x => ({ ...x, company: b.company, ats: b.ats, token: b.token }));
}
export function season(title, text) {
  const s = (title + " " + (text || "").slice(0, 3000)).match(/\b(summer|fall|autumn|winter|spring)\s*(?:of\s*)?'?(20\d\d|\d\d)\b/i);
  if (s) return s[1][0].toUpperCase() + s[1].slice(1).toLowerCase().replace("Autumn", "Fall") + " " + (s[2].length === 2 ? "20" + s[2] : s[2]);
  return /\b(intern|internship|co-?op|summer analyst)\b/i.test(title) ? "Internship (season not stated)" : "Full-time (entry level)";
}
// "apply by June 1, 2027" / "deadline: 2027-03-15"; most boards don't say, so null is normal
export function closeDate(text) {
  const m = String(text || "").match(/\b(?:apply by|applications? (?:close|due|deadline)|deadline(?: to apply)?)[:\s]+(?:on\s+)?([A-Z][a-z]+\.? \d{1,2},? 20\d\d|20\d\d-\d\d-\d\d|\d{1,2}\/\d{1,2}\/20\d\d)/i);
  if (!m) return null; const d = new Date(m[1].replace(".", "")); return isNaN(d) ? null : d.toISOString().slice(0, 10);
}
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const dupKey = j => [norm(j.company), norm(j.title), norm(j.location)].join("|");

// turn normalized board rows into database rows (no network here)
export function build(rows, match, today) {
  const out = [], seen = new Set(), skipped = { missing: 0, notEarly: 0, unclassified: 0, duplicate: 0, closed: 0 };
  for (const r of rows) {
    if (!r.title || !r.company || !/^https:\/\//.test(r.url || "")) { skipped.missing++; continue; }
    if (!isEarly(r.title)) { skipped.notEarly++; continue; }
    const c = JE.classify(JE.parse(r.title + "\n" + (r.text || "")), match, []);
    if (!c.spec || c.conf === "low") { skipped.unclassified++; continue; }
    const k = dupKey(r);
    if (seen.has(k) || seen.has(r.url)) { skipped.duplicate++; continue; }
    const closes = closeDate(r.text);
    if (closes && closes < today) { skipped.closed++; continue; }
    seen.add(k); seen.add(r.url);
    out.push({ id: `${r.ats}:${r.token}:${r.extId}`, title: r.title.trim(), company: r.company, location: (r.location || "").trim() || "Not stated",
      remote: /remote/i.test(r.location || ""), role: c.spec, roleName: c.name, function: c.fn, field: c.field, confidence: c.conf,
      season: season(r.title, r.text), opens: r.posted ? String(r.posted).slice(0, 10) : null, closes,
      apply: r.url, source: `${r.ats} public job board (${r.token})`, added: today });
  }
  return { jobs: out, skipped };
}

async function linkOk(u) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const r = await fetch(u, { method, redirect: "follow", signal: AbortSignal.timeout(15000) });
      // Greenhouse sends closed jobs back to the board with ?error=true
      if (r.ok && !/[?&]error=true/.test(r.url)) return true;
      if (r.status !== 405 && r.status !== 403) return false;
    } catch { /* try GET */ }
  }
  return false;
}
export function coverage(jobs) {
  const I = readJ("data/careers-index.json", { profiles: [] }), n = {};
  jobs.forEach(j => n[j.role] = (n[j.role] || 0) + 1);
  return I.profiles.map(p => ({ role: p.id, name: p.name, jobs: n[p.id] || 0 })).sort((a, b) => a.jobs - b.jobs || a.role.localeCompare(b.role));
}

async function main() {
  const args = process.argv.slice(2), fx = args.includes("--fixtures") ? args[args.indexOf("--fixtures") + 1] : null;
  const db = readJ("data/jobs.json", { jobs: [] });
  if (args.includes("--coverage")) { const C = coverage(db.jobs); console.log(`${C.filter(x => x.jobs).length} of ${C.length} roles have jobs`); C.slice(0, 40).forEach(x => console.log(String(x.jobs).padStart(3), x.role)); return; }
  const boards = readJ("data/jobs/boards.json", { boards: [] }).boards, match = readJ("data/careers-match.json"), today = new Date().toISOString().slice(0, 10);
  const rows = [], report = [];
  for (const b of boards) {
    let j = null, err = null;
    try {
      if (fx) j = JSON.parse(fs.readFileSync(path.join(fx, `${b.ats}-${b.token}.json`), "utf8"));
      else { const r = await fetch(boardUrl(b), { signal: AbortSignal.timeout(20000) }); if (!r.ok) err = "HTTP " + r.status; else j = await r.json(); }
    } catch (e) { err = String(e.cause && e.cause.code || e.message); }
    const L = j ? normalize(b, j) : [];
    report.push({ board: `${b.ats}/${b.token}`, ok: !!j, err, listed: L.length });
    rows.push(...L);
  }
  const reached = new Set(report.filter(x => x.ok).map(x => x.board));
  if (!reached.size) { console.log(JSON.stringify({ boards: report, note: "No board reached; data/jobs.json left as it was." }, null, 1)); process.exitCode = 1; return; }
  const { jobs: fresh, skipped } = build(rows, match, today);
  // keep the first-added date for jobs we already had
  const old = Object.fromEntries((db.jobs || []).map(j => [j.id, j]));
  fresh.forEach(j => { if (old[j.id]) j.added = old[j.id].added; });
  // a job that was in the database but is gone from a board we reached is expired; boards we couldn't reach keep their jobs
  const kept = (db.jobs || []).filter(j => !fresh.some(f => f.id === j.id) && !reached.has(j.id.split(":").slice(0, 2).join("/")) && !(j.closes && j.closes < today));
  let jobs = [...fresh, ...kept], dead = 0;
  if (!fx) { const ok = await Promise.all(jobs.map(j => linkOk(j.apply))); dead = ok.filter(x => !x).length; jobs = jobs.filter((_, i) => ok[i]); }
  const expired = (db.jobs || []).length - kept.length - fresh.filter(j => old[j.id]).length;
  fs.mkdirSync(P("data/jobs"), { recursive: true });
  fs.writeFileSync(P(fx ? "data/jobs/jobs.fixture-run.json" : "data/jobs.json"), JSON.stringify({ updated: today, count: jobs.length, jobs }, null, 1) + "\n");
  console.log(JSON.stringify({ boards: report, skipped, deadLinks: dead, expired, total: jobs.length }, null, 1));
}
if (import.meta.url === `file://${process.argv[1]}`) main();
