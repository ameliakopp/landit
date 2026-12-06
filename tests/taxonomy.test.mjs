// Taxonomy + database + classifier checks. Run: node --test tests/
// 1. the real data passes the validator with no errors
// 2. the validator really catches each kind of mistake (synthetic broken copies of the data)
// 3. app areas, data files and taxonomy agree
// 4. the job classifier on look-alike postings (tests/fixtures/postings.mjs)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadAll, validateTaxonomy } from "../tools/validate-taxonomy.mjs";
import { evaluate } from "../tools/eval-classifier.mjs";
import { HELDOUT } from "./fixtures/postings-heldout.mjs";

const fresh = () => JSON.parse(JSON.stringify(loadAll()));
const prof = (D, id) => { for (const d of D.docs) { const p = d.j.specializations.find(x => x.id === id); if (p) return { d, p }; } throw new Error("no " + id); };
const codes = r => new Set(r.errors.map(e => e.slice(1, e.indexOf("]"))));
const has = (r, code, text) => r.errors.some(e => e.startsWith("[" + code + "]") && (!text || e.includes(text)));

test("the career database passes the taxonomy validator", () => {
  const r = validateTaxonomy(loadAll());
  assert.deepEqual(r.errors, [], r.errors.join("\n"));
  assert.ok(r.stats.profiles >= 500, "profiles: " + r.stats.profiles);
});

test("catches a specialization under a function that does not exist (wrong parent)", () => {
  const D = fresh(); prof(D, "brand.brand_management").p.function = "mkt.nope";
  assert.ok(has(validateTaxonomy(D), "structure", "brand.brand_management"));
});

test("catches a function placed in a family that does not exist", () => {
  const D = fresh(); D.tax.functions.find(f => f.id === "mkt.brand").family = "nope";
  assert.ok(has(validateTaxonomy(D), "structure", "mkt.brand"));
});

test("catches a file whose profiles claim another area (parent_field)", () => {
  const D = fresh(); prof(D, "brand.brand_management").p.parent_field = "social";
  assert.ok(has(validateTaxonomy(D), "parent", "brand.brand_management"));
});

test("catches a duplicate: the same job researched twice under two ids", () => {
  const D = fresh(); const { d, p } = prof(D, "growth.seo");
  d.j.specializations.push({ ...JSON.parse(JSON.stringify(p)), id: "growth.seo_copy", name: "Search engine optimization" });
  D.tax.functions.find(f => f.id === p.function); // same function
  assert.ok(has(validateTaxonomy(D), "duplicate", "growth.seo_copy"));
});

test("catches a broad category presented as one job", () => {
  const D = fresh(); const { d, p } = prof(D, "brand.brand_strategy");
  // an umbrella "Brand management & strategy" profile whose titles are its children's titles
  const kid = prof(D, "brand.brand_management").p;
  d.j.specializations.push({ ...JSON.parse(JSON.stringify(p)), id: "brand.umbrella", name: "Brand management & strategy",
    titles: { entry: [...kid.titles.entry, ...p.titles.entry], common: [...kid.titles.common, ...p.titles.common], alternative: [] } });
  const r = validateTaxonomy(D);
  assert.ok(has(r, "broad", "brand.umbrella") || has(r, "duplicate", "brand.umbrella"), [...codes(r)].join(","));
});

test("catches a profile named like an industry (an industry is not a career)", () => {
  const D = fresh(); prof(D, "fashion.buying").p.name = "Fashion";
  assert.ok(has(validateTaxonomy(D), "broad", "fashion.buying"));
});

test("catches job titles filed under the wrong function", () => {
  const D = fresh(); const { p } = prof(D, "brand.consumer_insights");
  p.titles = { entry: ["Software Engineer", "Backend Developer"], common: ["Software Engineer"], alternative: [] };
  assert.ok(has(validateTaxonomy(D), "title", "brand.consumer_insights"));
});

test("catches thin research (no sourced claims)", () => {
  const D = fresh(); prof(D, "brand.brand_management").p.claims = [];
  assert.ok(has(validateTaxonomy(D), "thin", "brand.brand_management"));
});

test("catches inconsistent salary geography and currency", () => {
  const D = fresh(); const { p } = prof(D, "brand.brand_management");
  p.pay.region = "UK"; p.pay.currency = "GBP";
  assert.ok(has(validateTaxonomy(D), "pay", "brand.brand_management"));
});

test("catches confidence the evidence does not support", () => {
  const D = fresh(); const { p } = prof(D, "brand.brand_management");
  p.confidence = 0.99; p.claims = p.claims.map(c => ({ ...c, kind: "inference" })); p.pay.confidence = "insufficient";
  assert.ok(has(validateTaxonomy(D), "confidence", "brand.brand_management"));
});

test("flags motivations that contradict the profile's own work style", () => {
  const D = fresh(); const { p } = prof(D, "ai.ai_training_data");
  p.motivations.primary = ["autonomy", "curiosity"]; p.dims.autonomy = -1; // wants autonomy, but closely directed work
  const r = validateTaxonomy(D);
  assert.ok(r.warnings.some(w => w.startsWith("[motivation]") && w.includes(p.id)));
});

test("catches a coverage entry pointing at a career that does not exist (missing specialization)", () => {
  const D = fresh(); D.tax.coverage.careers.push({ career: "Imaginary job", profile: "nope.imaginary" });
  assert.ok(has(validateTaxonomy(D), "missing", "Imaginary job"));
});

test("old ids that were merged or split still resolve (aliases)", () => {
  const D = loadAll(), ids = new Set(D.docs.flatMap(d => d.j.specializations.map(p => p.id)));
  for (const [old, a] of Object.entries(D.tax.aliases)) {
    assert.ok(!ids.has(old), old + " still exists as a profile");
    for (const t of a.to) assert.ok(ids.has(t), `${old} -> ${t} does not exist`);
  }
});

test("app areas, data files and the taxonomy agree", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const dirs = [...html.matchAll(/\{id:"([a-z]+)",t:"/g)].map(m => m[1]);
  const files = fs.readdirSync(new URL("../data/careers/", import.meta.url)).filter(f => f.endsWith(".json")).map(f => f.replace(".json", ""));
  const areas = Object.keys(JSON.parse(fs.readFileSync(new URL("../data/taxonomy/areas.json", import.meta.url), "utf8")).areas);
  for (const f of files) assert.ok(dirs.includes(f), `data/careers/${f}.json has no quiz area`);
  for (const d of dirs) assert.ok(files.includes(d), `quiz area ${d} has no data file`);
  assert.deepEqual([...areas].sort(), [...files].sort());
});

test("every function has at least one specialization and every family at least one function", () => {
  const D = loadAll(), fns = new Set(D.docs.flatMap(d => d.j.specializations.map(p => p.function)));
  for (const f of D.tax.functions) assert.ok(fns.has(f.id), f.id + " is empty");
  for (const fam of D.tax.families) assert.ok(D.tax.functions.some(f => f.family === fam.id), fam.id + " is empty");
});

test("industry is kept apart from function: no profile is named after an industry", () => {
  const D = loadAll(), ind = new Set(D.tax.industries.map(i => i.name.toLowerCase()));
  for (const d of D.docs) for (const p of d.j.specializations) assert.ok(!ind.has(p.name.toLowerCase()), p.id);
});

test("coverage checklist: every mapped career exists, gaps are explained", () => {
  const D = loadAll(), ids = new Set(D.docs.flatMap(d => d.j.specializations.map(p => p.id)));
  const C = D.tax.coverage.careers;
  assert.ok(C.length >= 250);
  for (const c of C) {
    if (c.profile) assert.ok(ids.has(c.profile), c.career + " -> " + c.profile);
    else assert.ok(c.note && c.note.length > 20, c.career + " gap has no reason");
  }
  const covered = C.filter(c => c.profile).length / C.length;
  assert.ok(covered >= 0.9, "coverage " + covered);
});

test("job classifier: look-alike postings land on the right function and specialization", () => {
  const { rows, sum } = evaluate();
  const bad = rows.filter(r => r.specOk === false || !r.fnOk).map(r => `${r.id} -> ${r.got}`);
  assert.ok(sum.fn >= 0.95, "function accuracy " + sum.fn + ": " + bad.join(", "));
  assert.ok(sum.spec >= 0.9, "specialization accuracy " + sum.spec + ": " + bad.join(", "));
  assert.deepEqual(sum.wrong, [], "answers listed as wrong");
  assert.deepEqual(sum.overconfident, [], "confident but wrong");
  assert.deepEqual(sum.dishonest, [], "mixed postings must not look certain");
});

test("job classifier: second, separately written posting set (industry vs function, look-alike titles, vague postings)", () => {
  const { rows, sum } = evaluate(undefined, HELDOUT);
  const bad = rows.filter(r => r.specOk === false || !r.fnOk).map(r => `${r.id} -> ${r.got}`);
  assert.ok(sum.fn >= 0.9, "function accuracy " + sum.fn + ": " + bad.join(", "));
  assert.ok(sum.spec >= 0.9, "specialization accuracy " + sum.spec + ": " + bad.join(", "));
  assert.deepEqual(sum.overconfident, [], "confident but wrong");
  assert.deepEqual(sum.dishonest, [], "mixed postings must not look certain");
});
