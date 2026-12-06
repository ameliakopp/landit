// Builds the career intelligence index from the research files.
//   node tools/build-careers.mjs            validate + write data/careers-index.json, research/TRACKER.md, research/SOURCES.md
//   node tools/build-careers.mjs --check    validate only (exit 1 on any error), write nothing
// Inputs : data/careers/*.json (see research/SCHEMA.md), data/taxonomy/*.json, research/factcheck.json (optional)
// Outputs: data/careers-index.json (compact, loaded by the app), new skills merged into data/taxonomy/skills.json,
//          research/TRACKER.md, research/SOURCES.md
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { validateField } from "./validate-field.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const P = (...a) => path.join(root, ...a);
const CHECK = process.argv.includes("--check");
const readJ = p => JSON.parse(fs.readFileSync(p, "utf8"));

const DIMS = readJ(P("data/taxonomy/dimensions.json")).dimensions.map(d => d.id);
const motT = readJ(P("data/taxonomy/motivations.json")).motivations;
const skillsDoc = readJ(P("data/taxonomy/skills.json"));
const factcheck = fs.existsSync(P("research/factcheck.json")) ? readJ(P("research/factcheck.json")) : {};
// Short "what you do" labels (2-5 words) for this-or-that cards, keyed by profile id.
const SHORT = fs.existsSync(P("data/careers-short.json")) ? readJ(P("data/careers-short.json")) : {};

// The app's 63 fields, read from index.html so the tracker always matches the live app.
const html = fs.readFileSync(P("index.html"), "utf8");
// DIRS starts with one array and later blocks add more with DIRS.push(...), so read every block.
const dirBlocks = [];
for (const start of ["const DIRS=[", "DIRS.push("]) {
  let i = -1;
  while ((i = html.indexOf(start, i + 1)) !== -1) dirBlocks.push(html.slice(i, html.indexOf(start === "DIRS.push(" ? ");" : "];", i)));
}
const dirsSrc = dirBlocks.join("\n");
const APP_FIELDS = [...dirsSrc.matchAll(/\{id:"([a-z]+)",t:"([^"]+)"/g)].map(m => ({ id: m[1], title: m[2] }));

const dir = P("data/careers");
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".json")).sort() : [];
const docs = files.map(f => ({ file: path.join(dir, f), name: f, j: readJ(path.join(dir, f)) }));

// Pass 1: all ids, so cross-file references can be checked.
const allIds = new Set(), owner = {}, errors = [], warns = [];
for (const d of docs) for (const p of d.j.specializations || []) {
  if (owner[p.id]) errors.push(`duplicate profile id ${p.id} in ${d.name} and ${owner[p.id]}`);
  owner[p.id] = d.name; allIds.add(p.id);
}
const qOwner = {};
for (const d of docs) for (const q of d.j.questions || []) {
  if (qOwner[q.id]) errors.push(`duplicate question id ${q.id} in ${d.name} and ${qOwner[q.id]}`);
  qOwner[q.id] = d.name;
}
// Pass 2: per-file schema validation.
const perFile = {};
for (const d of docs) {
  const r = validateField(d.file, { allIds });
  perFile[d.name] = r;
  errors.push(...r.errs); warns.push(...r.warns);
}
// Cross-file: question effects and cluster members must point to real profiles.
for (const d of docs) {
  for (const q of d.j.questions || []) for (const c of q.choices || []) for (const k of Object.keys(c.effects || {}))
    if (!allIds.has(k)) errors.push(`${d.name}: question ${q.id} effect target ${k} does not exist`);
  for (const c of d.j.clusters || []) for (const m of c.members || [])
    if (!allIds.has(m)) errors.push(`${d.name}: cluster ${c.id} member ${m} does not exist`);
  for (const p of d.j.specializations || []) for (const r of p.related || [])
    if (!allIds.has(r) && !/^[a-z]+$/.test(r)) warns.push(`${d.name}: ${p.id} related ${r} not found`);
}
// New career families must point at real app fields, so the quiz can reach them.
for (const d of docs) if (d.j.is_new_family) {
  const adj = d.j.adjacent_fields || [];
  if (!adj.length) errors.push(`${d.name}: new family needs adjacent_fields (ids of existing app fields)`);
  adj.forEach(a => { if (!APP_FIELDS.some(f => f.id === a)) errors.push(`${d.name}: adjacent field ${a} is not an app field`); });
  if (APP_FIELDS.some(f => f.id === d.j.field_id)) errors.push(`${d.name}: new family id collides with an app field`);
}
// Near-duplicate names across files (possible artificial or duplicate records).
const norm = s => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\b(and|the|of|specialist|management)\b/g, "").replace(/\s+/g, " ").trim();
const seenName = {};
for (const d of docs) for (const p of d.j.specializations || []) {
  const k = norm(p.name);
  if (seenName[k] && seenName[k].split(".")[0] !== p.id.split(".")[0]) warns.push(`possible duplicate across fields: ${p.id} and ${seenName[k]} ("${p.name}")`);
  seenName[k] = p.id;
}

// Merge new skills into the taxonomy (first definition wins; conflicts reported).
const skillIds = new Map(skillsDoc.skills.map(s => [s.id, s]));
const added = [];
for (const d of docs) for (const s of d.j.new_skills || []) {
  if (!skillIds.has(s.id)) { const rec = { id: s.id, name: s.name, category: s.category, definition: s.definition, added_by: d.j.field_id }; skillIds.set(s.id, rec); skillsDoc.skills.push(rec); added.push(s.id); }
}

errors.forEach(e => console.log("ERROR " + e));
console.log(`${docs.length} files, ${allIds.size} profiles, ${Object.keys(qOwner).length} questions, ${errors.length} errors, ${warns.length} warnings, ${added.length} new skills`);
if (CHECK) process.exit(errors.length ? 1 : 0);
if (errors.length) { console.log("Not writing outputs: fix errors first."); process.exit(1); }

/* ---------- compact index for the app ---------- */
// Common industries and employers across a field's specializations, most frequent first (for the results page).
function topInd(specs) {
  const tally = (lists, key) => { const m = new Map(); lists.forEach((L, si) => (L || []).forEach((x, i) => { const n = String(typeof x === "string" ? x : (x && x.name) || "").replace(/\s*\(.*?\)\s*/g, " ").trim(); if (!n) return; const k = key(n); const e = m.get(k) || { n, c: 0, o: si * 10 + i }; e.c++; m.set(k, e); })); return [...m.values()].sort((a, b) => b.c - a.c || a.o - b.o).map(e => e.n); };
  const ind = tally(specs.map(p => p.industries), n => n.toLowerCase().split(/[\s,&]+/)[0]).slice(0, 6);
  const emp = tally(specs.map(p => p.employers), n => n.toLowerCase()).slice(0, 8);
  return ind.length ? { ind, emp } : {};
}
const fields = {}, profiles = [], questions = [], clusters = [];
for (const d of docs) {
  const j = d.j;
  if (j.field_id !== "_cross") fields[j.field_id] = { title: j.field_title, family: j.family, isNew: !!j.is_new_family, n: (j.specializations || []).length, ...(j.is_new_family ? { adj: j.adjacent_fields || [] } : {}), ...topInd(j.specializations || []) };
  for (const p of j.specializations || []) {
    const pay = p.pay || {}, txt = JSON.stringify([p.work && p.work.environment, p.experience]).toLowerCase();
    profiles.push({
      id: p.id, f: j.field_id, name: p.name, sum: p.summary, ...(SHORT[p.id] ? { do: SHORT[p.id] } : {}), status: p.status, nga: p.new_grad_access,
      dims: DIMS.map(k => p.dims[k]),
      mp: (p.motivations || {}).primary || [], ms: (p.motivations || {}).secondary || [],
      sk: (p.skills || []).slice().sort((a, b) => b.importance - a.importance).map(s => s.id),
      title: ((p.titles || {}).entry || [])[0] || ((p.titles || {}).common || [])[0] || p.name,
      pay: { m: pay.median ?? null, e: pay.entry && pay.entry.low != null ? [pay.entry.low, pay.entry.high] : null, c: pay.confidence },
      dem: (p.outlook || {}).demand, ai: (p.outlook || {}).ai_exposure, burn: (p.experience || {}).burnout_risk,
      travel: /\btravel(s|ing)?\b/.test(txt) && /(frequent|heavy|lots of|extensive|constant|weekly|often|regular)[^.]{0,30}travel|travel[^.]{0,20}(\d+%|frequent|heavy|weekly|often)/.test(txt),
      conf: p.confidence,
    });
  }
  for (const q of j.questions || []) questions.push({
    id: q.id, f: j.field_id, stage: q.stage, p: q.prompt,
    ch: q.choices.map(c => ({ id: c.id, l: c.label, e: c.effects || {}, ...(c.dims && Object.keys(c.dims).length ? { d: c.dims } : {}), ...(c.motivations && c.motivations.length ? { m: c.motivations } : {}) })),
    ...(q.follow_up && Object.keys(q.follow_up).length ? { fu: q.follow_up } : {}),
  });
  for (const c of j.clusters || []) clusters.push({ id: c.id, name: c.name, members: c.members, q: c.question_ids || [] });
}
const usedSkills = new Set(profiles.flatMap(p => p.sk));
const index = {
  schema: 1,
  dims: DIMS,
  fields, profiles, questions, clusters,
  skills: Object.fromEntries([...skillIds.values()].filter(s => usedSkills.has(s.id)).map(s => [s.id, s.name])),
  mots: Object.fromEntries(motT.map(m => [m.id, m.name])),
};
/* ---------- matching data for reading job postings (data/careers-match.json) ---------- */
// Per profile: normalized title cores and its most distinctive terms (TF-IDF over the research text:
// titles, responsibilities, day-to-day, projects, tools, KPIs). Used by job-engine.js classify().
{
  const JE = createRequire(import.meta.url)("../job-engine.js");
  const docsT = [];
  for (const d of docs) for (const p of d.j.specializations || []) {
    const w = p.work || {}, T = p.titles || {};
    const text = [p.name, ...(T.entry || []), ...(T.common || []), ...(T.alternative || []), w.description, ...(w.responsibilities || []), ...(w.day_to_day || []), ...(w.projects || []), ...(w.tools || []), ...(w.kpis || []), ...(p.skills || []).map(s => s.usage || "")].join(" \n ");
    const tf = {}; JE.grams(text).forEach(g => tf[g] = (tf[g] || 0) + 1);
    docsT.push({ p, f: d.j.field_id, tf, titles: [...new Set([p.name, ...(T.entry || []), ...(T.common || []), ...(T.alternative || [])].map(JE.titleCore).filter(Boolean))] });
  }
  // Shared title cores tell specializations apart less. One-word cores shared by 3+ profiles (plain "marketing")
  // and any core shared by 7+ are dropped; the rest keep a weight that falls as more profiles share them
  // ("brand marketing" still says brand, even if three brand profiles use it).
  const tcount = {}; docsT.forEach(x => x.titles.forEach(t => tcount[t] = (tcount[t] || 0) + 1));
  docsT.forEach(x => {
    x.titles = x.titles.filter(t => !(tcount[t] >= 3 && !t.includes(" ")) && tcount[t] < 7);
    x.tw = x.titles.map(t => Math.round(100 / (1 + 0.25 * (tcount[t] - 1))) / 100);
  });
  const df = {}; docsT.forEach(x => Object.keys(x.tf).forEach(t => df[t] = (df[t] || 0) + 1));
  const N = docsT.length;
  const profilesM = docsT.map(x => {
    const terms = Object.entries(x.tf).map(([t, n]) => [t, (1 + Math.log(n)) * Math.log(1 + N / df[t]) * (t.includes(" ") ? 1.3 : 1)]).sort((a, b) => b[1] - a[1]).slice(0, 60);
    return { id: x.p.id, f: x.f, name: x.p.name, titles: x.titles, tw: x.tw, terms: Object.fromEntries(terms.map(([t, w]) => [t, Math.round(w * 100) / 100])) };
  });
  fs.writeFileSync(P("data/careers-match.json"), JSON.stringify({ schema: 1, profiles: profilesM }));
}
const body = JSON.stringify(index);
index.v = crypto.createHash("sha1").update(body).digest("hex").slice(0, 10);
fs.writeFileSync(P("data/careers-index.json"), JSON.stringify(index));
if (added.length) fs.writeFileSync(P("data/taxonomy/skills.json"), JSON.stringify(skillsDoc, null, 1) + "\n");

/* ---------- research/TRACKER.md ---------- */
const byField = Object.fromEntries(docs.map(d => [d.j.field_id, d]));
const lines = [];
const tally = { discovered: 0, researched: 0, structured: 0, validated: 0, integrated: 0 };
const row = (id, title, d) => {
  if (!d) { tally.discovered++; return `| ${id} | ${title} | discovered | – | – | – | – | – |`; }
  const S = d.j.specializations || [], r = perFile[d.name];
  const sourced = S.filter(p => (p.pay || {}).confidence === "sourced").length, est = S.filter(p => (p.pay || {}).confidence === "estimated").length;
  const avg = S.length ? (S.reduce((s, p) => s + (p.confidence || 0), 0) / S.length).toFixed(2) : "–";
  const fc = factcheck[d.j.field_id];
  const st = r.errs.length ? "researched (fails validation)" : fc ? "validated, integrated" : "structured, integrated (not fact-checked)";
  tally.researched++; if (!r.errs.length) { tally.structured++; tally.integrated++; } if (fc) tally.validated++;
  return `| ${id} | ${d.j.field_title || title} | ${st} | ${S.length} | ${sourced} / ${est} / ${S.length - sourced - est} | ${(d.j.sources || []).length} | ${avg} | ${(d.j.questions || []).length} |`;
};
lines.push("# Research tracker", "", "Generated by `node tools/build-careers.mjs`. Do not edit by hand.", "",
  "Status ladder: discovered → researched (file exists) → structured (passes schema validation) → validated (fact-check pass recorded in research/factcheck.json) → integrated (in data/careers-index.json, used by the app) → tested (covered by `node --test tests/`).", "");
lines.push("## Original app fields", "", "| id | field | status | specializations | pay sourced / estimated / insufficient | sources | avg confidence | questions |", "|---|---|---|---|---|---|---|---|");
APP_FIELDS.forEach(f => lines.push(row(f.id, f.title, byField[f.id])));
const extra = docs.filter(d => !APP_FIELDS.some(f => f.id === d.j.field_id));
if (extra.length) {
  lines.push("", "## New career families and cross-field files", "", "| id | title | status | specializations | pay sourced / estimated / insufficient | sources | avg confidence | questions |", "|---|---|---|---|---|---|---|---|");
  extra.forEach(d => lines.push(row(d.j.field_id, d.j.field_title, d)));
}
lines.push("", `Totals: ${APP_FIELDS.length} app fields; ${docs.length} research files; ${profiles.length} specialization profiles; ${questions.length} questions; ${clusters.length} clusters.`);
lines.push("", "## Warnings", "", ...(warns.length ? warns.slice(0, 300).map(w => "- " + w) : ["None."]));
if (warns.length > 300) lines.push(`- …and ${warns.length - 300} more`);
fs.writeFileSync(P("research/TRACKER.md"), lines.join("\n") + "\n");

/* ---------- research/SOURCES.md ---------- */
const reg = new Map();
for (const d of docs) for (const s of d.j.sources || []) {
  const k = s.url.replace(/[#?].*$/, "").replace(/\/$/, "");
  const e = reg.get(k) || { ...s, used: [] };
  e.used.push(`${d.j.field_id}:${s.id}`); reg.set(k, e);
}
const src = ["# Source registry", "", "Generated by `node tools/build-careers.mjs` from the `sources` of every research file. Each URL was returned by a web search during research; fact-check notes are in research/factcheck.json.", "", `${reg.size} unique sources.`, "", "| publisher | title | type | published | accessed | used by | url |", "|---|---|---|---|---|---|---|"];
[...reg.values()].sort((a, b) => (a.publisher || "").localeCompare(b.publisher || "") || a.url.localeCompare(b.url)).forEach(s =>
  src.push(`| ${(s.publisher || "").replace(/\|/g, "/")} | ${(s.title || "").replace(/\|/g, "/")} | ${s.type || ""} | ${s.published || ""} | ${s.accessed || ""} | ${s.used.join(", ")} | ${s.url} |`));
fs.writeFileSync(P("research/SOURCES.md"), src.join("\n") + "\n");
console.log(`wrote data/careers-index.json (${(fs.statSync(P("data/careers-index.json")).size / 1024).toFixed(0)} KB, v=${index.v}), research/TRACKER.md, research/SOURCES.md`);
