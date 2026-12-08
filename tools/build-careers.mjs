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
import { validateTaxonomy, loadAll } from "./validate-taxonomy.mjs";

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

// Taxonomy: families -> functions -> specializations, industries kept separate (research/TAXONOMY.md).
const TAX = loadAll().tax;
const taxR = validateTaxonomy({ docs: docs.map(d => ({ name: d.name, j: d.j })), tax: TAX });
taxR.errors.forEach(e => errors.push("taxonomy " + e));
warns.push(...taxR.warnings.map(w => "taxonomy " + w));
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
const FNS = new Map(TAX.functions.map(f => [f.id, f]));
// One "what makes this different" line per profile: from a cluster of its own area first (vs. its nearest siblings), else any.
const distinctOf = {};
for (const pass of [0, 1]) for (const d of docs) for (const c of d.j.clusters || []) for (const x of c.differences || [])
  if (x.distinct && !distinctOf[x.id] && (pass === 1 || (x.id.split(".")[0] === d.j.field_id && c.kind !== "lookalike"))) distinctOf[x.id] = x.distinct;
// What a career gives you, from its own data (for "priorities" filters and explanations). Deterministic.
function priorities(p) {
  const d = k => (p.dims || {})[k] || 0, pay = p.pay || {}, mot = [...((p.motivations || {}).primary || []), ...((p.motivations || {}).secondary || [])];
  const m = pay.median ?? (pay.mid && pay.mid.low != null && pay.mid.high != null ? (pay.mid.low + pay.mid.high) / 2 : null);
  const out = [];
  if (m != null && m >= 95000) out.push("pay");
  if (d("stability") <= -1 && ["growing", "stable"].includes((p.outlook || {}).demand)) out.push("stability");
  if (d("schedule") >= 1 || d("location") >= 1) out.push("flexibility");
  if (mot.includes("social_impact") || mot.includes("helping")) out.push("impact");
  if ((p.outlook || {}).demand === "growing") out.push("growth");
  if (mot.includes("status") || mot.includes("recognition")) out.push("prestige");
  if ((p.experience || {}).burnout_risk === "low") out.push("balance");
  if (mot.includes("creativity")) out.push("creativity");
  return out;
}
for (const d of docs) {
  const j = d.j;
  const AR = TAX.areas[j.field_id] || {};
  if (j.field_id !== "_cross") fields[j.field_id] = { title: j.field_title, family: j.family, kind: AR.kind || "function", fams: AR.families || [], ...(AR.industry ? { ind: AR.industry } : {}), isNew: !!j.is_new_family, n: (j.specializations || []).length, ...(j.is_new_family ? { adj: j.adjacent_fields || [] } : {}), ...topInd(j.specializations || []) };
  for (const p of j.specializations || []) {
    const pay = p.pay || {}, txt = JSON.stringify([p.work && p.work.environment, p.experience]).toLowerCase();
    profiles.push({
      id: p.id, f: j.field_id, fn: p.function, ind: p.industry_ids || [], ...((p.also_areas || []).length ? { a: [j.field_id, ...p.also_areas] } : {}),
      ...(distinctOf[p.id] ? { dx: distinctOf[p.id] } : {}), pri: priorities(p), name: p.name, sum: p.summary, ...(SHORT[p.id] ? { do: SHORT[p.id] } : {}), status: p.status, nga: p.new_grad_access,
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
  for (const c of j.clusters || []) clusters.push({ id: c.id, name: c.name, members: c.members, q: c.question_ids || [], ...(c.kind ? { kind: c.kind } : {}), ...(c.differences ? { dx: Object.fromEntries(c.differences.filter(x => x.distinct).map(x => [x.id, x.distinct])) } : {}) });
}
const usedSkills = new Set(profiles.flatMap(p => p.sk));
const index = {
  schema: 1,
  dims: DIMS,
  fields, profiles, questions, clusters,
  families: TAX.families.map(f => ({ id: f.id, name: f.name, desc: f.desc, img: f.area_img })),
  functions: Object.fromEntries(TAX.functions.map(f => [f.id, { fam: f.family, name: f.name, desc: f.desc }])),
  industries: Object.fromEntries(TAX.industries.map(i => [i.id, i.name])),
  alias: Object.fromEntries(Object.entries(TAX.aliases).map(([k, v]) => [k, v.to])),
  skills: Object.fromEntries([...skillIds.values()].filter(s => usedSkills.has(s.id)).map(s => [s.id, s.name])),
  mots: Object.fromEntries(motT.map(m => [m.id, m.name])),
};
/* ---------- matching data for reading job postings (data/careers-match.json) ---------- */
// Per profile, one TF-IDF term vector per KIND of evidence, so job-engine.js classify() can weigh them in the
// required order: responsibilities (r) > competencies (c) > outcomes (o) > team / reporting (t) > title > industry.
//   r: description, responsibilities, day-to-day, weekly, projects      c: skills (+ how used), tools, certifications
//   o: KPIs and problems solved                                          t: stakeholders, collaboration
// Titles are kept as normalized cores with a weight that falls when many profiles share them.
{
  const JE = createRequire(import.meta.url)("../job-engine.js");
  const SK = new Map(skillsDoc.skills.map(s => [s.id, s.name]));
  // [single words, two-word phrases] kept per kind. Separate quotas so rare phrases cannot crowd out the plain
  // words ("process", "metrics", "bugs") that most postings actually use.
  const KINDS = { r: [40, 40], c: [30, 25], o: [12, 10], t: [10, 8] };
  // Profile text is written conversationally ("anyone else designs anything"); postings are not. Grams built on
  // filler words never match a posting, they only take slots from real signals, so they are left out.
  const FILLER = new Set(("like else anyone they them then than should could would feel before after start say says one two three four five " +
    "every many much why where when which while next behind keep pick turn choose whether lands land time times also just get gets got make makes " +
    "made want wants need needs way ways lot lots thing things often usually mostly really very most some same day days week weeks year years " +
    "person people someone something whole first last part parts kind kinds sure good great big small real actually still even going goes").split(" "));
  const okGram = g => !g.split(" ").some(w => FILLER.has(w));
  const docsT = [];
  for (const d of docs) for (const p of d.j.specializations || []) {
    const w = p.work || {}, T = p.titles || {}, E = p.education || {};
    const txt = {
      r: [w.description, ...(w.responsibilities || []), ...(w.day_to_day || []), ...(w.weekly || []), ...(w.projects || [])],
      c: [...(p.skills || []).flatMap(s => [SK.get(s.id) || s.id, s.usage || ""]), ...(w.tools || []), ...(E.certifications || [])],
      o: [...(w.kpis || []), ...(w.problems_solved || [])],
      t: [...(w.stakeholders || []), w.collaboration || ""],
    };
    const tf = {};
    for (const k of Object.keys(KINDS)) { tf[k] = {}; JE.grams(txt[k].join(" \n ")).filter(okGram).forEach(g => tf[k][g] = (tf[k][g] || 0) + 1); }
    docsT.push({ p, f: d.j.field_id, tf, titles: [...new Set([p.name, ...(T.entry || []), ...(T.common || []), ...(T.alternative || [])].map(JE.titleCore).filter(Boolean))] });
  }
  const tcount = {}; docsT.forEach(x => x.titles.forEach(t => tcount[t] = (tcount[t] || 0) + 1));
  docsT.forEach(x => {
    x.titles = x.titles.filter(t => !(tcount[t] >= 3 && !t.includes(" ")) && tcount[t] < 7);
    x.tw = x.titles.map(t => Math.round(100 / (1 + 0.25 * (tcount[t] - 1))) / 100);
  });
  const N = docsT.length, vec = {};
  for (const k of Object.keys(KINDS)) {
    const df = {}; docsT.forEach(x => Object.keys(x.tf[k]).forEach(t => df[t] = (df[t] || 0) + 1));
    docsT.forEach(x => {
      const all = Object.entries(x.tf[k]).map(([t, n]) => [t, (1 + Math.log(n)) * Math.log(1 + N / df[t]) * (t.includes(" ") ? 1.3 : 1)]).sort((a, b) => b[1] - a[1]);
      const terms = [...all.filter(([t]) => !t.includes(" ")).slice(0, KINDS[k][0]), ...all.filter(([t]) => t.includes(" ")).slice(0, KINDS[k][1])];
      (vec[x.p.id] = vec[x.p.id] || {})[k] = Object.fromEntries(terms.map(([t, w]) => [t, Math.round(w * 10) / 10]));
    });
  }
  const profilesM = docsT.map(x => ({ id: x.p.id, f: x.f, fn: x.p.function, ind: x.p.industry_ids || [], name: x.p.name, titles: x.titles, tw: x.tw, ...vec[x.p.id] }));
  fs.writeFileSync(P("data/careers-match.json"), JSON.stringify({ schema: 2,
    functions: Object.fromEntries(TAX.functions.map(f => [f.id, { fam: f.family, name: f.name, sig: f.title_signals }])),
    families: Object.fromEntries(TAX.families.map(f => [f.id, f.name])),
    industries: TAX.industries.map(i => [i.id, i.name, i.match]),
    seniority: TAX.seniority.map(l => [l.id, l.name, l.match, l.rank]),
    profiles: profilesM }));
}
const body = JSON.stringify(index);
index.v = crypto.createHash("sha1").update(body).digest("hex").slice(0, 10);
fs.writeFileSync(P("data/careers-index.json"), JSON.stringify(index));
// The app loads a core file first, then only the questions for the user's area (data/careers-q/<field>.json).
// A field's file holds every question that can move one of its roles, so it works on its own.
{
  const pf = {}; index.profiles.forEach(p => { pf[p.id] = [p.f, ...(p.a || [])]; });
  const qs = {}; index.questions.forEach(q => { const fs2 = new Set([q.f]); q.ch.forEach(c => Object.keys(c.e).forEach(id => (pf[id] || []).forEach(f => fs2.add(f)))); fs2.forEach(f => (qs[f] = qs[f] || []).push(q)); });
  const dir = P("data/careers-q"); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  Object.entries(qs).forEach(([f, L]) => fs.writeFileSync(path.join(dir, f + ".json"), JSON.stringify(L)));
  const { questions, ...core } = index;
  // ph: roles that have a photo in img/r/ (the quiz shows it on answer tiles)
  const ph = index.profiles.map(p => p.id).filter(id => fs.existsSync(P("img/r/" + id + ".jpg"))).sort();
  // cph: answer photos (img/c/<question>.<choice>.jpg) and kind-of-work photos (img/fn/<function>.jpg) that exist
  const ls = d => fs.existsSync(P(d)) ? fs.readdirSync(P(d)).filter(f => f.endsWith(".jpg")).map(f => f.slice(0, -4)).sort() : [];
  const cph = { c: ls("img/c"), fn: ls("img/fn") };
  // ccred: quiz photos whose license needs a visible credit (needs_credit = yes in img/credits/*.csv)
  const csvRows = t => { const out = []; let row = [], f = "", q = false; t = t.replace(/^\uFEFF/, "");
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
      else if (c === '"') q = true; else if (c === ",") { row.push(f); f = "" } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); out.push(row); row = []; f = "" } else f += c }
    if (f || row.length) { row.push(f); out.push(row) }
    const [h, ...r] = out; return r.filter(x => x.length > 1).map(x => Object.fromEntries(h.map((k, i) => [k, x[i] || ""]))) };
  const ccred = {};
  (fs.existsSync(P("img/credits")) ? fs.readdirSync(P("img/credits")).filter(f => f.endsWith(".csv")).sort() : []).forEach(f =>
    csvRows(fs.readFileSync(P("img/credits/" + f), "utf8")).forEach(r => { if (String(r.needs_credit).trim().toLowerCase() !== "yes") return;
      const key = r.file.replace(/^img\//, "").replace(/\.jpg$/, ""); ccred[key] = [r.photographer || r.credit, r.credit_url || r.source_page, r.license] }));
  fs.writeFileSync(P("data/careers-core.json"), JSON.stringify({ ...core, questions: [], qf: Object.keys(qs).sort(), ph, cph, ccred }));
}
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
