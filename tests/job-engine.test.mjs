// Unit tests for job-engine.js: reading a pasted job posting and deciding what kind of role it is.
// Fixtures in tests/fixtures are made-up test postings, never shipped.
// Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const JE = require("../job-engine.js");
const match = require("../data/careers-match.json");
const fx = f => fs.readFileSync(new URL("./fixtures/" + f, import.meta.url), "utf8");
// the app's old keyword rule for brand, which used to catch every marketing posting
const FIELDS = [{ id: "brand", t: "Brand marketing", kw: /brand|marketing|campaign/i }, { id: "nursing", t: "Nursing", kw: /nurs|patient care/i }];

test("reads the TikTok product marketing posting", () => {
  const J = JE.parse(fx("jd-product-marketing.txt"), {});
  assert.equal(J.ok, true);
  assert.equal(J.short, "Product Marketing Manager Intern");
  assert.equal(J.company, "TikTok");
  assert.equal(J.location, "Los Angeles, CA");
  assert.equal(J.level, "internship");
  assert.deepEqual([J.pay.lo, J.pay.hi, J.pay.unit], [45, 50, "hour"]);
  assert.ok(J.resp.length >= 5, "responsibilities: " + J.resp.length);
  assert.ok(J.req.length >= 3, "requirements: " + J.req.length);
  const ids = J.skills.map(s => s.id);
  for (const k of ["gtm", "positioning", "enable", "compete"]) assert.ok(ids.includes(k), k + " missing from " + ids);
  assert.ok(!ids.includes("code"), "go-to-market must not read as coding");
});

test("product marketing is not classified as brand marketing", () => {
  const J = JE.parse(fx("jd-product-marketing.txt"), {});
  const c = JE.classify(J, match, FIELDS);
  assert.equal(c.spec, "brand.product_marketing");
  assert.notEqual(c.spec, "brand.brand_management");
  assert.equal(c.conf, "high");
  assert.ok(c.cands[0].score > c.cands[1].score * 1.5, "clear margin over the next candidate");
});

test("a brand marketing posting still reads as brand work", () => {
  const J = JE.parse(fx("jd-brand-marketing.txt"), {});
  assert.equal(J.ok, true);
  assert.equal(J.company, "Fictional Coffee Co.");
  const c = JE.classify(J, match, FIELDS);
  assert.ok(["brand.brand_management", "brand.integrated_campaigns"].includes(c.spec), "got " + c.spec);
  assert.notEqual(c.spec, "brand.product_marketing");
});

test("a posting outside the researched fields falls back to the field, not a brand specialization", () => {
  const t = `Nursing Assistant Intern\nSunny Health · Austin, TX\n\nResponsibilities\n- Help nurses with patient care on a busy medical floor\n- Take vital signs and record them in the patient chart\n- Restock supplies and keep rooms clean and safe\n\nQualifications\n- Current CNA certification or enrolled in a nursing program\n- Calm under pressure and kind to patients and families\n- Able to stand for long shifts`;
  const J = JE.parse(t, {});
  assert.equal(J.ok, true);
  const c = JE.classify(J, match, FIELDS);
  assert.equal(c.field, "nursing");
  assert.ok(!String(c.spec || "").startsWith("brand."), "got " + c.spec);
});

test("too little text is not treated as a posting", () => {
  const J = JE.parse("Marketing intern at Spotify. Apply now!", {});
  assert.equal(J.ok, false);
});

test("evidence marks what the resume and answers show", () => {
  const J = JE.parse(fx("jd-product-marketing.txt"), {});
  const ev = JE.evidence(J, { resume: "Built a go-to-market plan and launch messaging for a campus app", answer: "" });
  const gtm = ev.find(e => e.id === "gtm");
  assert.ok(gtm && gtm.resume && gtm.shown);
  assert.ok(ev.some(e => !e.shown), "some requirements are still unshown");
});
