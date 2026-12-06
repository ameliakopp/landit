// Unit tests for career-engine.js on a small hand-made fixture (test data only, never shipped).
// Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const CE = require("../career-engine.js");

const D = (o = {}) => CE.DIMS.map(k => o[k] || 0);
function fixture() {
  return {
    dims: CE.DIMS,
    fields: { a: { title: "Alpha" }, b: { title: "Beta" }, c: { title: "Gamma" } },
    profiles: [
      { id: "a.one", f: "a", name: "A one", sum: "", dims: D({ mode: 2, collab: -2 }), mp: ["data"], ms: [], sk: ["sql"], pay: {}, conf: 0.8 },
      { id: "a.two", f: "a", name: "A two", sum: "", dims: D({ mode: -2, collab: 2 }), mp: ["creativity"], ms: ["people"], sk: ["copywriting", "writing"], pay: {}, conf: 0.8 },
      { id: "a.three", f: "a", name: "A three", sum: "", dims: D({ audience: 2, competition: 2 }), mp: ["money"], ms: [], sk: ["prospecting"], pay: {}, conf: 0.4, burn: "high" },
      { id: "b.one", f: "b", name: "B one", sum: "", dims: D({ physical: 2 }), mp: ["tangible"], ms: [], sk: ["hand_tools"], pay: {}, conf: 0.7 },
      { id: "b.two", f: "b", name: "B two", sum: "", dims: D({ physical: -2, mode: 1 }), mp: ["data"], ms: [], sk: ["python", "software_dev"], pay: {}, conf: 0.7 },
      { id: "c.solo", f: "c", name: "C solo", sum: "", dims: D(), mp: ["ideas"], ms: [], sk: [], pay: {}, conf: 0.6 },
    ],
    questions: [
      { id: "a.q1", f: "a", p: "Pick", ch: [{ id: "x", l: "Numbers", e: { "a.one": 3, "a.two": -1 } }, { id: "y", l: "Words", e: { "a.two": 3 } }, { id: "z", l: "Selling", e: { "a.three": 3 } }], fu: { x: ["a.q2"] } },
      { id: "a.q2", f: "a", p: "Pick2", ch: [{ id: "x", l: "Solo", e: { "a.one": 2 }, d: { collab: -2 } }, { id: "y", l: "Team", e: { "a.two": 2 }, d: { collab: 2 } }] },
      { id: "a.q3", f: "a", p: "Pick3", ch: [{ id: "x", l: "Quota", e: { "a.three": 2, "a.one": -1 } }, { id: "y", l: "Craft", e: { "a.two": 1, "a.one": 1 }, m: ["mastery"] }] },
      { id: "b.q1", f: "b", p: "Hands", ch: [{ id: "x", l: "Hands", e: { "b.one": 3 } }, { id: "y", l: "Screen", e: { "b.two": 3 } }] },
      { id: "x.q1", f: "_cross", p: "Cross", ch: [{ id: "x", l: "Data", e: { "a.one": 2, "b.two": 2 } }, { id: "y", l: "Make", e: { "b.one": 2, "a.two": 1 } }] },
    ],
    clusters: [],
  };
}
const top = (I, st) => CE.rank(I, st)[0].id;

test("studentFromAnswers maps quiz answers to dims, motivations and avoids", () => {
  const s = CE.studentFromAnswers({ t2: "numbers", t1: "alone", qval: ["money", "learn"], q_val1: "money", qnot: ["sales"], c_kenv: ["heads", "mission"] });
  assert.ok(s.dims.mode > 0, "numbers -> analytical");
  assert.ok(s.dims.collab < 0, "alone + heads-down -> independent");
  assert.equal(s.mots.money, 2, "the one thing they'd keep counts double");
  assert.ok(s.mots.social_impact > 0);
  assert.deepEqual(s.avoid, ["sales"]);
  for (const k of Object.keys(s.dims)) assert.ok(s.dims[k] >= -2 && s.dims[k] <= 2);
});

test("empty answers produce an empty, valid student", () => {
  const s = CE.studentFromAnswers(undefined);
  assert.deepEqual(s.dims, {}); assert.deepEqual(s.avoid, []);
});

test("start uses top 3 fields and near ties, and explicit field lists", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "a", pct: 90 }, { id: "b", pct: 80 }, { id: "c", pct: 70 }], CE.studentFromAnswers({}));
  assert.deepEqual(st.fields, ["a", "b", "c"]);
  assert.equal(st.cands.length, 6);
  const one = CE.start(I, [], null, { fields: ["b"] });
  assert.deepEqual(one.cands, ["b.one", "b.two"]);
  const none = CE.start(I, [], null, { fields: ["nope"] });
  assert.equal(none.cands.length, 0);
  assert.equal(CE.next(I, none), null, "no candidates -> no questions");
});

test("field prior favors the top-ranked field before any answers", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "b", pct: 95 }, { id: "a", pct: 70 }], CE.studentFromAnswers({}));
  assert.equal(CE.rank(I, st)[0].p.f, "b");
});

test("answers move the ranking, including negative alignment", () => {
  const I = fixture();
  const st = CE.start(I, [], null, { fields: ["a"] });
  CE.answer(st, "a.q1", "y");
  assert.equal(top(I, st), "a.two");
  const one = CE.rank(I, st).find(x => x.id === "a.one");
  assert.ok(!one.parts.some(p => p.kind === "answer"), "a.one gains nothing from 'Words'");
  CE.answer(st, "a.q1", "x"); // changing an answer replaces it
  assert.equal(st.asked.filter(q => q === "a.q1").length, 1);
  assert.equal(top(I, st), "a.one");
  const two = CE.rank(I, st).find(x => x.id === "a.two");
  assert.equal(two.parts.find(p => p.kind === "answer").v, -1, "negative effect applied");
  assert.ok(two.total < CE.rank(I, st).find(x => x.id === "a.three").total, "a negative answer ranks it below a neutral one");
});

test("every point is explained: total equals the sum of parts", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "a", pct: 88 }, { id: "b", pct: 84 }], CE.studentFromAnswers({ t2: "numbers", qval: ["money"], qnot: ["code"] }));
  CE.answer(st, "a.q1", "z"); CE.answer(st, "a.q3", "y");
  for (const r of CE.rank(I, st)) assert.ok(Math.abs(r.total - r.parts.reduce((s, x) => s + x.v, 0)) < 0.01, r.id);
  const b2 = CE.rank(I, st).find(x => x.id === "b.two");
  assert.ok(b2.parts.some(p => p.kind === "avoid"), "no-coding avoid hit on a coding profile");
});

test("next() follows up, never repeats, and asks only relevant questions", () => {
  const I = fixture();
  const st = CE.start(I, [], null, { fields: ["a"] });
  const seen = new Set();
  let q, n = 0;
  while ((q = CE.next(I, st)) && n < 20) {
    assert.ok(!seen.has(q.id), "no repeats"); seen.add(q.id);
    assert.ok(q.id.startsWith("a.") || q.f === "_cross", "relevant to candidates");
    if (n === 0) CE.answer(st, q.id, q.id === "a.q1" ? "x" : q.ch[0].id); else CE.answer(st, q.id, q.ch[0].id);
    n++;
  }
  assert.ok(n <= CE.MAX_Q);
  assert.ok(!seen.has("b.q1"), "field b question never asked when b isn't a candidate");
});

test("skipping every question still ends and gives a low-confidence result", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "a", pct: 90 }, { id: "b", pct: 89 }], CE.studentFromAnswers({}));
  let q, n = 0;
  while ((q = CE.next(I, st)) && n < 20) { CE.answer(st, q.id, null); n++; }
  assert.ok(n <= CE.MAX_Q);
  const R = CE.result(I, st);
  assert.ok(R.primary);
  assert.equal(R.confidence.level, "low");
  assert.equal(R.confidence.answered, 0);
  assert.ok(R.confidence.why.some(w => /skipped/.test(w)));
});

test("ties break deterministically", () => {
  const I = fixture();
  const st1 = CE.start(I, [], null, { fields: ["a", "b"] });
  const st2 = CE.start(I, [], null, { fields: ["b", "a"] });
  assert.deepEqual(CE.rank(I, st1).map(x => x.id), CE.rank(I, st2).map(x => x.id));
});

test("stops early when the leader is clear", () => {
  const I = fixture();
  const st = CE.start(I, [], null, { fields: ["a"] });
  CE.answer(st, "a.q1", "x"); CE.answer(st, "a.q2", "x"); CE.answer(st, "x.q1", "x");
  assert.equal(CE.stop(I, st), true);
  assert.equal(CE.result(I, st).primary.id, "a.one");
  assert.equal(CE.result(I, st).confidence.level, "high");
});

test("explain gives reasons, conflicts and missing info", () => {
  const I = fixture();
  const st = CE.start(I, [], CE.studentFromAnswers({ qval: ["creative"] }), { fields: ["a"] });
  CE.answer(st, "a.q1", "y"); CE.answer(st, "a.q3", "x");
  const e = CE.explain(I, st, "a.two");
  assert.ok(e.why.length >= 1);
  assert.ok(e.why.some(w => /Words/.test(w)));
  const e1 = CE.explain(I, st, "a.one");
  assert.ok(e1.against.length >= 1, "a.one has reasons against");
  assert.ok(Array.isArray(e.missing));
  assert.equal(CE.explain(I, st, "zzz"), null);
});

test("undo removes the last answer", () => {
  const I = fixture();
  const st = CE.start(I, [], null, { fields: ["a"] });
  CE.answer(st, "a.q1", "y"); CE.undo(st);
  assert.deepEqual(st.asked, []); assert.deepEqual(st.answers, {});
  CE.undo(st); // undo on empty is safe
});

test("secondary prefers a different field when close", () => {
  const I = fixture();
  const st = CE.start(I, [], null, { fields: ["a", "b"] });
  CE.answer(st, "x.q1", "x");
  const R = CE.result(I, st);
  assert.ok(R.secondary.length >= 1);
  assert.ok(!R.secondary.some(x => x.id === R.primary.id));
});

test("unknown question/choice ids are ignored safely", () => {
  const I = fixture();
  const st = CE.start(I, [], null, { fields: ["a"] });
  CE.answer(st, "gone.q9", "x"); CE.answer(st, "a.q1", "nope");
  assert.doesNotThrow(() => CE.result(I, st));
});

test("new career families join through their adjacent fields, starting behind", () => {
  const I = fixture();
  I.fields["new-z"] = { title: "Zeta", isNew: true, adj: ["a"] };
  I.profiles.push({ id: "new-z.one", f: "new-z", name: "Z one", sum: "", dims: D({ mode: 2 }), mp: ["data"], ms: [], sk: [], pay: {}, conf: 0.6 });
  I.questions.push({ id: "new-z.q1", f: "new-z", p: "Z?", ch: [{ id: "x", l: "Zed", e: { "new-z.one": 3 } }, { id: "y", l: "Not zed", e: { "a.one": 1 } }] });
  const st = CE.start(I, [{ id: "a", pct: 90 }, { id: "b", pct: 80 }], CE.studentFromAnswers({}));
  assert.deepEqual(st.adj, ["new-z"]);
  assert.ok(st.cands.includes("new-z.one"));
  assert.ok(st.fieldPrior["new-z"] < st.fieldPrior.a);
  const st2 = CE.start(I, [{ id: "b", pct: 90 }, { id: "c", pct: 80 }], CE.studentFromAnswers({}));
  assert.ok(!st2.cands.includes("new-z.one"), "not adjacent -> not included");
  const only = CE.start(I, [], null, { fields: ["a"] });
  assert.ok(!only.cands.includes("new-z.one"), "single-field exploration stays in that field");
});

test("a multi-field session opens with a field screen; a single field does not", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "a", pct: 90 }, { id: "b", pct: 88 }], CE.studentFromAnswers({}));
  const q = CE.next(I, st);
  assert.equal(q.id, CE.SCREEN_ID);
  assert.deepEqual(q.ch.map(c => c.id), ["a", "b"]);
  assert.deepEqual(q.ch.map(c => c.l), ["Alpha", "Beta"]);
  assert.equal(CE.maxQ(I, st), CE.MAX_Q + 1, "the screen doesn't use up a field question");
  const one = CE.start(I, [], null, { fields: ["a"] });
  assert.notEqual(CE.next(I, one).id, CE.SCREEN_ID);
  assert.equal(CE.maxQ(I, one), CE.MAX_Q);
});

test("picking a field on the screen lifts that whole field equally and is explained", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "a", pct: 90 }, { id: "b", pct: 88 }], CE.studentFromAnswers({}));
  const before = Object.fromEntries(CE.rank(I, st).map(x => [x.id, x.total]));
  CE.answer(st, CE.SCREEN_ID, "b");
  const after = Object.fromEntries(CE.rank(I, st).map(x => [x.id, x.total]));
  for (const id of Object.keys(before)) {
    const lift = Math.round((after[id] - before[id]) * 1000) / 1000;
    assert.equal(lift, id.startsWith("b.") ? 2 * CE.W.effect : 0, id);
  }
  assert.equal(CE.rank(I, st)[0].p.f, "b");
  const e = CE.explain(I, st, "b.one");
  assert.ok(e.why.some(w => w.includes("Beta")), "the reason names the field the student picked");
  assert.notEqual(CE.next(I, st).id, CE.SCREEN_ID, "never asked twice");
});

test("skipping the field screen is safe", () => {
  const I = fixture();
  const st = CE.start(I, [{ id: "a", pct: 90 }, { id: "b", pct: 88 }], CE.studentFromAnswers({}));
  CE.answer(st, CE.SCREEN_ID, null);
  let q, n = 1;
  while ((q = CE.next(I, st)) && n < 50) { assert.notEqual(q.id, CE.SCREEN_ID); CE.answer(st, q.id, null); n++; }
  assert.ok(n <= CE.maxQ(I, st));
  assert.ok(CE.result(I, st).primary);
});
