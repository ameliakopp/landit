// Validates the career taxonomy and the research data against it.
// Usage: node tools/validate-taxonomy.mjs [--list]   (exit 1 on any ERROR; --list prints every warning)
// Also imported by tools/build-careers.mjs (the build refuses to write when this has errors) and tests/taxonomy.test.mjs.
//
// What it catches (see research/TAXONOMY.md):
//  structure   every profile has one function, the function's family exists, industries are normalized ids,
//              cross-listed areas exist, nothing points at a removed (alias) id
//  parent      profile.parent_field = its file; areas.json kind/families match the profiles they hold
//  duplicate   pairs of profiles whose titles, summary, name and skills overlap enough to be the same job must be
//              documented look-alikes (in one cluster, each with a "distinct" line), or merged
//  broad       a profile named like its whole function / area / family, or like an industry, is a category, not a job
//  title       a profile whose titles only fit another function's title signals sits under the wrong function
//  missing     functions with no profile; coverage.json careers that map to nothing
//  skills      a profile sharing none of its core skills with the rest of its function
//  motivation  primary motivations that contradict the profile's own work-style dimensions
//  thin        research below the minimum (description, day-to-day, sourced claims)
//  pay         non-US/non-annual pay, ranges out of order, entry pay above the occupation median with no note
//  confidence  profile.confidence above what its sourced evidence supports (see confCap)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const rd = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

export function loadAll() {
  const dir = path.join(root, "data/careers");
  const docs = fs.readdirSync(dir).filter(f => f.endsWith(".json")).sort().map(f => ({ name: f, j: JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) }));
  const tax = {
    families: rd("data/taxonomy/families.json").families,
    functions: rd("data/taxonomy/functions.json").functions,
    industries: rd("data/taxonomy/industries.json").industries,
    areas: rd("data/taxonomy/areas.json").areas,
    aliases: rd("data/taxonomy/aliases.json").aliases,
    seniority: rd("data/taxonomy/seniority.json").levels,
    coverage: fs.existsSync(path.join(root, "data/taxonomy/coverage.json")) ? rd("data/taxonomy/coverage.json") : null,
    dims: rd("data/taxonomy/dimensions.json").dimensions.map(d => d.id),
  };
  return { docs, tax };
}

/* ---------- similarity (used for duplicate detection) ---------- */
const STOP = new Set("and or the of a an in for to with on at by de you your who what".split(" "));
const tk = s => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));
const jac = (a, b) => { a = new Set(a); b = new Set(b); if (!a.size || !b.size) return 0; let n = 0; a.forEach(x => b.has(x) && n++); return n / (a.size + b.size - n); };
const GENERIC_TITLE = /^\s*((senior|junior|summer|lead|principal|associate|assistant)\s+)*(analyst|associate|manager|director|consultant|intern|research (intern|analyst|associate)|program (associate|assistant|officer|manager)|project (associate|manager)|senior associate|associate director|managing director|partner|officer|coordinator|specialist)\b[^,;]*$/i;
const GENERIC_NAME = new Set("work careers career roles role general jobs job k-12 classroom".split(" "));
const LEVELW = /\b(i|ii|iii|iv|intern|internship|junior|jr|senior|sr|associate|assistant|lead|principal|staff|trainee|apprentice|entry|level)\b/g;
export const titleSet = p => [...new Set([...(p.titles.entry || []), ...(p.titles.common || [])].map(t => t.toLowerCase().replace(/\(.*?\)/g, " ").replace(LEVELW, " ").replace(/[^a-z& ]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean))];
export function similarity(a, b) {
  const sk = jac(a.skills.map(s => s.id), b.skills.map(s => s.id));
  const nm = jac(tk(a.name), tk(b.name));
  const ti = jac(titleSet(a), titleSet(b));
  const sm = jac(tk(a.summary + " " + a.work.description), tk(b.summary + " " + b.work.description));
  const dd = Object.keys(a.dims).reduce((n, k) => n + Math.abs(a.dims[k] - b.dims[k]), 0);
  const score = sk * 1.2 + nm + ti * 1.5 + sm * 1.5 + Math.max(0, 12 - dd) / 12 * 0.5;
  return { score: Math.round(score * 100) / 100, sk, nm, ti, sm, dd };
}
// Two profiles look like the same job when their overall overlap is high, or their titles overlap a lot AND the work does too.
export const DUP_SCORE = 1.45, DUP_TITLE = 0.34;
export const looksDuplicate = s => s.score >= DUP_SCORE || (s.ti >= DUP_TITLE && s.sk >= 0.3);

/* ---------- evidence-based confidence cap ---------- */
// A profile's research confidence can't exceed what its sourced evidence supports.
export function confCap(p, srcIds) {
  const sc = (p.claims || []).filter(c => c.source_id && srcIds.has(c.source_id)).length;
  const pay = (p.pay || {}).confidence;
  const proj = p.outlook && p.outlook.projection && p.outlook.projection.source_id && srcIds.has(p.outlook.projection.source_id);
  return Math.round((0.45 + (pay === "sourced" ? 0.15 : pay === "estimated" ? 0.07 : 0) + 0.04 * Math.min(5, sc) + (proj ? 0.05 : 0)) * 100) / 100;
}

// Motivation <-> work-style consistency rules: [motivation, dim, test, why]
const MOT_RULES = [
  ["data", "mode", v => v >= 0, "draws people who love data, but the work is rated creative (mode < 0)"],
  ["creativity", "mode", v => v <= 1, "draws creative people, but the work is rated purely analytical (mode 2)"],
  ["people", "collab", v => v >= -1, "draws people-people, but the work is rated very solitary"],
  ["helping", "audience", v => v >= -1, "draws helpers, but the work never faces the people it helps"],
  ["autonomy", "autonomy", v => v >= 0, "draws people who want autonomy, but the work is closely directed"],
  ["competition", "competition", v => v >= 0, "draws competitive people, but the work is rated cooperative"],
  ["security", "stability", v => v <= 1, "draws people who want security, but the work is rated very unstable"],
  ["adventure", "variability", v => v >= 0, "draws adventurers, but the work is rated very predictable"],
  ["tangible", "physical", v => v >= -1 || true, ""],
];

export function validateTaxonomy({ docs, tax }, opts = {}) {
  const errors = [], warnings = [], lists = { dupPairs: [], documented: [], broad: [], wrongTitle: [], skills: [], mots: [], thin: [], pay: [], conf: [], coverageGaps: [] };
  const E = (code, m) => errors.push(`[${code}] ${m}`), W = (code, m) => warnings.push(`[${code}] ${m}`);
  const FAM = new Map(tax.families.map(f => [f.id, f]));
  const FN = new Map(tax.functions.map(f => [f.id, f]));
  const IND = new Map(tax.industries.map(i => [i.id, i]));
  const areaIds = new Set(docs.map(d => d.j.field_id).filter(x => x !== "_cross"));
  const P = new Map(), owner = new Map(), srcOf = new Map();
  for (const d of docs) {
    const src = new Set((d.j.sources || []).map(s => s.id));
    for (const p of d.j.specializations || []) { P.set(p.id, p); owner.set(p.id, d.j); srcOf.set(p.id, src); }
  }
  const alias = tax.aliases || {};

  // --- taxonomy files themselves
  tax.functions.forEach(f => { if (!FAM.has(f.family)) E("structure", `function ${f.id} has unknown family ${f.family}`); if (!f.desc || f.desc.length < 25) E("structure", `function ${f.id} needs a plain description of the work`); try { new RegExp(f.title_signals, "i"); } catch (e) { E("structure", `function ${f.id} title_signals is not a valid regex`); } });
  tax.industries.forEach(i => { try { new RegExp(i.match, "i"); } catch (e) { E("structure", `industry ${i.id} match is not a valid regex`); } });
  const famNames = new Set(tax.families.map(f => f.name.toLowerCase())), indNames = [...new Set(tax.industries.flatMap(i => {
    // "Fashion & beauty" also covers a career called just "Fashion" or "Beauty"
    const n = i.name.toLowerCase(); return [n, ...n.split(/\s*(?:&|,|\band\b)\s*/).map(x => x.trim()).filter(x => x.length > 2)];
  }))];
  const indFull = tax.industries.map(i => i.name.toLowerCase());
  tax.functions.forEach(f => { if (indFull.includes(f.name.toLowerCase())) E("broad", `function ${f.id} is named like an industry (${f.name})`); });
  Object.entries(alias).forEach(([old, a]) => {
    if (P.has(old)) E("duplicate", `${old} is listed in aliases.json but still exists as a profile`);
    (a.to || []).forEach(t => { if (!P.has(t)) E("structure", `alias ${old} points to missing profile ${t}`); });
  });

  // --- profiles
  const byFn = new Map();
  for (const [id, p] of P) {
    const j = owner.get(id);
    if (p.parent_field !== j.field_id) E("parent", `${id}: parent_field ${p.parent_field} is not its file's area ${j.field_id}`);
    const fn = FN.get(p.function);
    if (!fn) { E("structure", `${id}: function "${p.function}" is not in functions.json`); continue; }
    (byFn.get(fn.id) || byFn.set(fn.id, []).get(fn.id)).push(p);
    if (!Array.isArray(p.industry_ids) || !p.industry_ids.length) E("structure", `${id}: industry_ids is empty (normalize its industries)`);
    (p.industry_ids || []).forEach(i => { if (!IND.has(i)) E("structure", `${id}: unknown industry id ${i}`); });
    (p.also_areas || []).forEach(a => { if (!areaIds.has(a)) E("structure", `${id}: also_areas has unknown area ${a}`); if (a === j.field_id) E("structure", `${id}: also_areas repeats its own area`); });
    (p.related || []).forEach(r => { if (alias[r]) E("structure", `${id}: related points at removed profile ${r}`); });
    (p.seniority || []).forEach(s => { if (!tax.seniority.some(l => l.id === s.level)) E("structure", `${id}: seniority level "${s.level}" is not in seniority.json`); });
    // broad category presented as a specific job: the name adds nothing to its function's / area's / family's name,
    // and its titles cover two or more sibling specializations (it bundles them).
    const nm = tk(p.name).filter(w => !GENERIC_NAME.has(w));
    const sibs = [...P.values()].filter(q => q.function === p.function && q.id !== id);
    const myT = new Set(titleSet(p));
    const covered = sibs.filter(q => titleSet(q).some(t => myT.has(t))).length;
    for (const [what, label] of [["function", fn.name], ["family", (FAM.get(fn.family) || {}).name]]) {
      const L = new Set(tk(label));
      if (!label || !nm.length || !nm.every(w => L.has(w)) || !covered) continue;
      lists.broad.push({ id, what, label, covered });
      (covered >= 2 ? E : W)("broad", `${id} "${p.name}" is named like its whole ${what} ("${label}")${covered ? ` and shares titles with ${covered} sibling specialization${covered > 1 ? "s" : ""}` : ""}: a category, not a job?`);
      break;
    }
    if (indNames.includes(p.name.toLowerCase()) || famNames.has(p.name.toLowerCase())) E("broad", `${id} is named like an industry or family ("${p.name}"), not a job`);
    // titles that only fit another function
    const titles = [...(p.titles.entry || []), ...(p.titles.common || [])];
    const own = new RegExp(fn.title_signals, "i");
    const others = tax.functions.filter(f => f.id !== fn.id).map(f => [f, new RegExp(f.title_signals, "i")]);
    const foreign = {}; let ownHits = 0;
    titles.forEach(t => { if (own.test(t)) ownHits++; else others.forEach(([f, re]) => { if (re.test(t)) foreign[f.id] = (foreign[f.id] || 0) + 1; }); });
    const top = Object.entries(foreign).sort((a, b) => b[1] - a[1])[0];
    if (titles.length && !ownHits && top && top[1] >= Math.ceil(titles.length / 2)) {
      lists.wrongTitle.push({ id, fn: fn.id, other: top[0], titles });
      E("title", `${id} (${fn.id}): none of its titles fit its function, but ${top[1]}/${titles.length} fit ${top[0]} (${titles.slice(0, 3).join("; ")})`);
    } else if (titles.length >= 3 && !ownHits && titles.some(t => !GENERIC_TITLE.test(t))) W("title", `${id} (${fn.id}): no entry/common title matches its function's title signals; add the signal or check the function`);
    // motivations vs dims
    const di = k => p.dims[k];
    ((p.motivations || {}).primary || []).forEach(m => MOT_RULES.filter(r => r[0] === m && r[3]).forEach(([mm, k, ok, why]) => { if (!ok(di(k))) { lists.mots.push({ id, m, k, v: di(k) }); W("motivation", `${id}: primary motivation "${m}" ${why} (${k}=${di(k)})`); } }));
    // thin research
    const src = srcOf.get(id), sourced = (p.claims || []).filter(c => c.source_id && src.has(c.source_id)).length;
    const thin = [];
    if ((p.work.description || "").length < 250) thin.push("short description");
    if ((p.work.day_to_day || []).length < 4) thin.push("fewer than 4 day-to-day items");
    if ((p.work.responsibilities || []).length < 4) thin.push("fewer than 4 responsibilities");
    if (sourced < 2) thin.push(`${sourced} sourced claims`);
    if ((p.skills || []).length < 6) thin.push("fewer than 6 skills");
    if (thin.length) { lists.thin.push({ id, thin }); (sourced < 1 ? E : W)("thin", `${id}: thin research (${thin.join(", ")})`); }
    // pay
    const pay = p.pay || {};
    if (pay.region !== "US" || pay.currency !== "USD") E("pay", `${id}: pay must be US / USD (got ${pay.region} / ${pay.currency})`);
    if (!pay.geography || pay.geography.length < 10) E("pay", `${id}: pay.geography must say how pay varies by place`);
    const lows = ["entry", "mid", "senior"].map(k => pay[k] && pay[k].low);
    const vals = ["entry", "mid", "senior"].flatMap(k => pay[k] ? [pay[k].low, pay[k].high] : []).concat([pay.median]).filter(x => x != null);
    vals.forEach(v => { if (v < 10000 || v > 3e6) E("pay", `${id}: pay value ${v} is not an annual USD figure`); });
    const mids = ["entry", "mid", "senior"].map(k => pay[k] && pay[k].low != null && pay[k].high != null ? (pay[k].low + pay[k].high) / 2 : null);
    for (let i = 0; i < 2; i++) if (mids[i] != null && mids[i + 1] != null && mids[i] > mids[i + 1] * 1.02) { lists.pay.push({ id, issue: "order" }); W("pay", `${id}: ${["entry", "mid"][i]} pay range sits above the ${["mid", "senior"][i]} range (mixed bases, e.g. total comp vs base?)`); }
    if (pay.median != null && lows[0] != null && lows[0] > pay.median * 1.15 && !/broad|closest|all |overall|not specific|national|metro|new york|nyc|differ|bls/i.test((pay.median_basis || "") + " " + (pay.notes || "") + " " + (pay.geography || ""))) {
      lists.pay.push({ id, issue: "basis" }); E("pay", `${id}: entry pay (${lows[0]}) is above the median (${pay.median}) with no note on the different basis or geography`);
    }
    if (pay.confidence === "sourced" && !(pay.source_ids || []).length) E("pay", `${id}: pay marked sourced with no source`);
    // confidence
    const cap = confCap(p, src);
    if (p.confidence > cap + 1e-9) { lists.conf.push({ id, conf: p.confidence, cap }); E("confidence", `${id}: confidence ${p.confidence} is above what its sourced evidence supports (${cap})`); }
  }

  // --- missing specializations: every function needs a profile
  tax.functions.forEach(f => { if (!byFn.has(f.id)) E("missing", `function ${f.id} (${f.name}) has no specialization`); });
  tax.families.forEach(f => { const n = tax.functions.filter(x => x.family === f.id).length; if (!n) E("missing", `family ${f.id} has no functions`); });
  if (tax.coverage) for (const c of tax.coverage.careers || []) {
    if (c.profile) { const t = alias[c.profile] ? alias[c.profile].to[0] : c.profile; if (!P.has(t)) E("missing", `coverage: "${c.career}" maps to ${c.profile}, which does not exist`); }
    else { lists.coverageGaps.push(c); W("missing", `coverage gap: "${c.career}" (${c.function || "?"}) has no specialization yet${c.note ? " (" + c.note + ")" : ""}`); }
  }

  // --- skills consistency inside a function
  for (const [fid, ps] of byFn) if (ps.length >= 3) ps.forEach(p => {
    const mine = new Set(p.skills.filter(s => s.importance >= 2).map(s => s.id));
    const shared = ps.filter(q => q !== p && q.skills.some(s => mine.has(s.id))).length;
    if (!shared) { lists.skills.push({ id: p.id, fn: fid }); W("skills", `${p.id}: shares none of its core skills with the other ${ps.length - 1} ${fid} specializations (wrong function, or skills mis-tagged?)`); }
  });

  // --- areas.json in sync with the profiles it describes
  for (const d of docs) {
    const id = d.j.field_id; if (id === "_cross") continue;
    const a = tax.areas[id];
    if (!a) { E("parent", `area ${id} is missing from areas.json`); continue; }
    const fams = [...new Set((d.j.specializations || []).map(p => (FN.get(p.function) || {}).family).filter(Boolean))];
    const want = fams.length > 1 ? (a.industry ? "industry" : "mixed") : "function";
    if (a.kind !== want) E("parent", `area ${id} is marked ${a.kind} but its profiles span ${fams.length} famil${fams.length > 1 ? "ies" : "y"} (${fams.join(", ")}): should be ${want}`);
    if (fams.some(f => !(a.families || []).includes(f))) E("parent", `area ${id}: areas.json families out of date (${fams.join(", ")})`);
  }

  // --- duplicates: high-overlap pairs must be documented look-alikes (same cluster, both with a distinct line)
  const distinct = new Map(); // id -> Set(cluster ids where it has a distinct line)
  const coMember = new Map();
  for (const d of docs) for (const c of d.j.clusters || []) {
    const ds = new Set((c.differences || []).filter(x => x.distinct && x.distinct.length > 15).map(x => x.id));
    (c.members || []).forEach(m => { if (ds.has(m)) (distinct.get(m) || distinct.set(m, new Set()).get(m)).add(c.id); });
    (c.members || []).forEach(m => { if (alias[m]) E("structure", `cluster ${c.id} still lists removed profile ${m}`); });
  }
  const ids = [...P.keys()];
  for (let i = 0; i < ids.length; i++) for (let k = i + 1; k < ids.length; k++) {
    const a = P.get(ids[i]), b = P.get(ids[k]);
    const s = similarity(a, b);
    if (!looksDuplicate(s)) continue;
    const ca = distinct.get(a.id) || new Set(), cb = distinct.get(b.id) || new Set();
    const shared = [...ca].some(x => cb.has(x));
    const rec = { a: a.id, b: b.id, ...s };
    if (shared) lists.documented.push(rec);
    else { lists.dupPairs.push(rec); E("duplicate", `${a.id} and ${b.id} look like the same job (score ${s.score}, titles ${s.ti.toFixed(2)}, skills ${s.sk.toFixed(2)}): merge them, or put both in one cluster with a "distinct" line each`); }
  }
  // every profile should say what separates it from its look-alikes
  for (const id of ids) if (!distinct.has(id)) W("distinct", `${id} has no "distinct" line in any cluster`);

  const stats = { profiles: P.size, functions: tax.functions.length, families: tax.families.length, industries: tax.industries.length, aliases: Object.keys(alias).length, documentedLookalikes: lists.documented.length, errors: errors.length, warnings: warnings.length };
  return { errors, warnings, lists, stats };
}

if (process.argv[1] && process.argv[1].endsWith("validate-taxonomy.mjs")) {
  const r = validateTaxonomy(loadAll());
  const byCode = {};
  [...r.errors, ...r.warnings].forEach(m => { const c = m.slice(1, m.indexOf("]")); byCode[c] = (byCode[c] || 0) + 1; });
  r.errors.forEach(e => console.log("ERROR " + e));
  if (process.argv.includes("--list")) r.warnings.forEach(w => console.log("warn  " + w));
  console.log(JSON.stringify(r.stats), JSON.stringify(byCode));
  process.exit(r.errors.length ? 1 : 0);
}
