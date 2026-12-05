// Validates one or more career field files against research/SCHEMA.md.
// Usage: node tools/validate-field.mjs data/careers/brand.json [more files...]
// Exit code 1 if any ERROR. Warnings are printed but don't fail.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const load = p => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const DIMS = load("data/taxonomy/dimensions.json").dimensions.map(d => d.id);
const MOTS = new Set(load("data/taxonomy/motivations.json").motivations.map(m => m.id));
const baseSkills = new Set(load("data/taxonomy/skills.json").skills.map(s => s.id));

export function validateField(file, { allIds = null } = {}) {
  const errs = [], warns = [];
  let f;
  try { f = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return { errs: [`${file}: not valid JSON: ${e.message}`], warns }; }
  const E = m => errs.push(`${path.basename(file)}: ${m}`), W = m => warns.push(`${path.basename(file)}: ${m}`);
  if (f.schema !== 1) E("schema must be 1");
  if (!f.field_id) E("missing field_id");
  const skills = new Set([...baseSkills, ...(f.new_skills || []).map(s => s.id)]);
  (f.new_skills || []).forEach(s => { if (!/^[a-z][a-z0-9_]*$/.test(s.id || "")) E(`bad new_skill id ${s.id}`); if (!s.name || !s.definition || !s.category) E(`new_skill ${s.id} needs name, category, definition`); });
  const srcIds = new Set((f.sources || []).map(s => s.id));
  (f.sources || []).forEach(s => { if (!s.url || !/^https?:\/\//.test(s.url)) E(`source ${s.id} needs a real url`); if (!s.title) W(`source ${s.id} has no title`); });
  const specs = f.specializations || [];
  if (!specs.length) E("no specializations");
  const ids = new Set();
  for (const p of specs) {
    const P = m => E(`${p.id || "?"}: ${m}`), PW = m => W(`${p.id || "?"}: ${m}`);
    if (!p.id || !p.id.startsWith(f.field_id + ".")) P(`id must start with "${f.field_id}."`);
    if (ids.has(p.id)) P("duplicate id"); ids.add(p.id);
    if (p.parent_field !== f.field_id) P("parent_field must equal field_id");
    for (const k of ["name", "summary", "status"]) if (!p[k]) P(`missing ${k}`);
    if (!["established", "emerging"].includes(p.status)) P("status must be established|emerging");
    if (!["high", "medium", "low"].includes(p.new_grad_access)) P("new_grad_access must be high|medium|low");
    const w = p.work || {};
    if (!w.description || w.description.length < 120) P("work.description missing or too thin (<120 chars)");
    if ((w.day_to_day || []).length < 3) P("work.day_to_day needs 3+ specific items");
    if ((w.responsibilities || []).length < 3) P("work.responsibilities needs 3+ items");
    if (!(p.titles && (p.titles.entry || []).length + (p.titles.common || []).length)) P("titles.entry/common empty");
    const sk = p.skills || [];
    if (sk.length < 5) P("needs 5+ skills");
    sk.forEach(s => { if (!skills.has(s.id)) P(`unknown skill id "${s.id}" (add it to new_skills)`); if (![1, 2, 3].includes(s.importance)) P(`skill ${s.id} importance must be 1-3`); if (!["entry", "advanced"].includes(s.level)) P(`skill ${s.id} level must be entry|advanced`); });
    (p.differentiating_skills || []).forEach(s => { if (!skills.has(s)) P(`differentiating skill "${s}" unknown`); });
    const m = p.motivations || {};
    if (!(m.primary || []).length) P("motivations.primary empty");
    [...(m.primary || []), ...(m.secondary || [])].forEach(x => { if (!MOTS.has(x)) P(`unknown motivation "${x}"`); });
    const d = p.dims || {};
    DIMS.forEach(k => { if (!Number.isInteger(d[k]) || d[k] < -2 || d[k] > 2) P(`dims.${k} must be an integer -2..2`); });
    Object.keys(d).forEach(k => { if (!DIMS.includes(k)) P(`unknown dim ${k}`); });
    const pay = p.pay || {};
    if (!["sourced", "estimated", "insufficient"].includes(pay.confidence)) P("pay.confidence must be sourced|estimated|insufficient");
    if (pay.confidence === "sourced" && !(pay.source_ids || []).length) P("pay is 'sourced' but has no source_ids");
    (pay.source_ids || []).forEach(s => { if (!srcIds.has(s)) P(`pay source ${s} not in sources`); });
    ["entry", "mid", "senior"].forEach(k => { const r = pay[k]; if (r && r.low != null && r.high != null && r.low > r.high) P(`pay.${k} low > high`); if (r && r.low != null && (r.low < 10000 || r.low > 2e6)) PW(`pay.${k}.low ${r.low} looks odd (annual USD expected)`); });
    const o = p.outlook || {};
    if (!["growing", "stable", "declining", "mixed", "unknown"].includes(o.demand)) P("outlook.demand enum");
    if (!["low", "medium", "high"].includes(o.ai_exposure)) P("outlook.ai_exposure enum");
    if (o.projection && o.projection.source_id && !srcIds.has(o.projection.source_id)) P("outlook.projection.source_id not in sources");
    if (!["low", "medium", "high"].includes((p.experience || {}).burnout_risk)) P("experience.burnout_risk enum");
    if (typeof p.confidence !== "number" || p.confidence < 0 || p.confidence > 1) P("confidence must be 0-1");
    if (!Array.isArray(p.missing)) P("missing must be an array (can be empty)");
    (p.claims || []).forEach(c => { if (c.source_id && !srcIds.has(c.source_id)) P(`claim source ${c.source_id} not in sources`); if (!["verified", "common_pattern", "inference"].includes(c.kind)) P("claim.kind enum"); });
    if (!(p.claims || []).length) PW("no claims recorded");
    if (allIds) (p.related || []).forEach(r => { if (!allIds.has(r)) PW(`related id ${r} not found (ok if that field is not researched yet)`); });
  }
  const qids = new Set((f.questions || []).map(q => q.id));
  const covered = new Set();
  for (const q of f.questions || []) {
    const Q = m => E(`question ${q.id}: ${m}`);
    if (!q.prompt) Q("missing prompt");
    if (!["screen", "refine"].includes(q.stage)) Q("stage must be screen|refine");
    if ((q.choices || []).length < 2) Q("needs 2+ choices");
    (q.choices || []).forEach(c => {
      if (!c.id || !c.label) Q("choice needs id and label");
      Object.entries(c.effects || {}).forEach(([k, v]) => { if (!(ids.has(k) || (allIds && allIds.has(k)) || /\./.test(k))) Q(`effect target ${k} unknown`); if (!Number.isInteger(v) || v < -3 || v > 3) Q(`effect ${k} must be integer -3..3`); if (v > 0) covered.add(k); });
      Object.entries(c.dims || {}).forEach(([k, v]) => { if (!DIMS.includes(k)) Q(`choice dim ${k} unknown`); if (!Number.isInteger(v) || v < -2 || v > 2) Q(`choice dim ${k} must be -2..2`); });
      (c.motivations || []).forEach(x => { if (!MOTS.has(x)) Q(`choice motivation ${x} unknown`); });
    });
    Object.values(q.follow_up || {}).flat().forEach(x => { if (!qids.has(x)) Q(`follow_up ${x} not a question in this file`); });
  }
  if (f.field_id !== "_cross") ids.forEach(id => { if (!covered.has(id)) E(`${id} is never positively scored by any question choice`); });
  (f.clusters || []).forEach(c => { (c.members || []).forEach(m => { if (!ids.has(m) && !(allIds && allIds.has(m)) && !/\./.test(m)) E(`cluster ${c.id} member ${m} unknown`); }); (c.question_ids || []).forEach(x => { if (!qids.has(x)) W(`cluster ${c.id} question ${x} not in this file`); }); });
  return { errs, warns, specs: specs.length };
}

if (process.argv[1] && process.argv[1].endsWith("validate-field.mjs")) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    const r = validateField(f);
    r.warns.forEach(w => console.log("warn  " + w));
    r.errs.forEach(e => console.log("ERROR " + e));
    console.log(`${r.errs.length ? "FAIL" : "ok  "} ${f} (${r.specs || 0} specializations, ${r.errs.length} errors, ${r.warns.length} warnings)`);
    if (r.errs.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
