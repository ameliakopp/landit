// Tests on the REAL research data and the generated index.
// Run: node tools/build-careers.mjs && node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CE = require("../career-engine.js");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const I = JSON.parse(fs.readFileSync(path.join(root, "data/careers-index.json"), "utf8"));
const files = fs.readdirSync(path.join(root, "data/careers")).filter(f => f.endsWith(".json"));

test("every research file passes validation and cross-file checks", () => {
  const out = execFileSync("node", [path.join(root, "tools/build-careers.mjs"), "--check"], { encoding: "utf8" });
  assert.match(out, / 0 errors/);
});

test("the generated index is in sync with the research files", () => {
  let n = 0;
  for (const f of files) n += (JSON.parse(fs.readFileSync(path.join(root, "data/careers", f), "utf8")).specializations || []).length;
  assert.equal(I.profiles.length, n, "rebuild with node tools/build-careers.mjs");
});

test("ids are unique and every reference resolves", () => {
  const ids = new Set();
  for (const p of I.profiles) { assert.ok(!ids.has(p.id), "dup " + p.id); ids.add(p.id); }
  const qids = new Set();
  for (const q of I.questions) {
    assert.ok(!qids.has(q.id), "dup question " + q.id); qids.add(q.id);
    assert.ok(q.ch.length >= 2, q.id);
    for (const c of q.ch) for (const [k, v] of Object.entries(c.e)) { assert.ok(ids.has(k), `${q.id} -> ${k}`); assert.ok(Number.isInteger(v) && v >= -3 && v <= 3); }
    for (const list of Object.values(q.fu || {})) for (const x of list) assert.ok(qids.has(x) || I.questions.some(z => z.id === x), `${q.id} follow-up ${x}`);
  }
  for (const c of I.clusters) for (const m of c.members) assert.ok(ids.has(m), `cluster ${c.id} member ${m}`);
  for (const p of I.profiles) {
    assert.equal(p.dims.length, 15); p.dims.forEach(v => assert.ok(Number.isInteger(v) && v >= -2 && v <= 2, p.id));
    assert.ok(I.fields[p.f], `field ${p.f} for ${p.id}`);
    assert.ok(["sourced", "estimated", "insufficient"].includes(p.pay.c), p.id);
  }
});

test("pay marked sourced always cites a source; insufficient never shows numbers", () => {
  for (const f of files) {
    const j = JSON.parse(fs.readFileSync(path.join(root, "data/careers", f), "utf8"));
    for (const p of j.specializations || []) {
      if (p.pay.confidence === "sourced") assert.ok((p.pay.source_ids || []).length, p.id);
      if (p.pay.confidence === "insufficient") assert.ok(p.pay.median == null, `${p.id} insufficient but has a median`);
    }
  }
});

// Can a student who truly fits a specialization actually reach it? Simulate one who always picks the
// choice that is best for the target (or skips if no choice helps) and check the target ends up #1.
test("every specialization is reachable as the top match within its field", () => {
  const unreachable = [];
  for (const f of Object.keys(I.fields)) {
    for (const p of I.profiles.filter(x => x.f === f)) {
      const st = CE.start(I, [], null, { fields: [f] });
      let q, n = 0;
      while ((q = CE.next(I, st)) && n++ < 20) {
        const best = q.ch.slice().sort((a, b) => (b.e[p.id] || 0) - (a.e[p.id] || 0))[0];
        CE.answer(st, q.id, (best.e[p.id] || 0) > 0 ? best.id : null);
      }
      if (CE.result(I, st).primary.id !== p.id) unreachable.push(p.id);
    }
  }
  assert.deepEqual(unreachable, [], "unreachable: " + unreachable.join(", "));
});

test("each flow ends within the question limit for every field, with skips", () => {
  for (const f of Object.keys(I.fields)) {
    const st = CE.start(I, [], null, { fields: [f] });
    let q, n = 0;
    while ((q = CE.next(I, st)) && n < 50) { CE.answer(st, q.id, n % 2 ? null : q.ch[n % q.ch.length].id); n++; }
    assert.ok(n <= CE.MAX_Q, f);
    assert.ok(CE.result(I, st).primary, f);
  }
});

test("a multi-field session (top 3 fields) works for many field combinations", () => {
  const F = Object.keys(I.fields).filter(f => !f.startsWith("_"));
  for (let i = 0; i < F.length; i++) {
    const fs3 = [F[i], F[(i + 7) % F.length], F[(i + 19) % F.length]].map((id, k) => ({ id, pct: 90 - k * 3 }));
    const st = CE.start(I, fs3, CE.studentFromAnswers({ t1: "people", t2: "numbers", qval: ["money"], qnot: ["code"] }));
    let q, n = 0;
    while ((q = CE.next(I, st)) && n < 50) { CE.answer(st, q.id, q.ch[0].id); n++; }
    const R = CE.result(I, st);
    assert.ok(R.primary && n <= CE.MAX_Q);
    const e = CE.explain(I, st, R.primary.id, R.ranked);
    assert.ok(Array.isArray(e.why) && Array.isArray(e.against));
  }
});
