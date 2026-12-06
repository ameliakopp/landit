// Scores the job-posting classifier on tests/fixtures/postings.mjs (look-alike roles).
// node tools/eval-classifier.mjs [-v]   prints one line per posting and the accuracy totals.
import fs from "node:fs";
import { createRequire } from "node:module";
import { POSTINGS } from "../tests/fixtures/postings.mjs";
const require = createRequire(import.meta.url);
const JE = require("../job-engine.js");
const P = p => new URL("../" + p, import.meta.url).pathname;

export function evaluate(match, set) {
  set = set || POSTINGS;
  match = match || JSON.parse(fs.readFileSync(P("data/careers-match.json"), "utf8"));
  const fnOf = Object.fromEntries(match.profiles.map(p => [p.id, p.fn]));
  const rows = set.map(c => {
    const J = JE.parse(c.text), r = JE.classify(J, match, []);
    const okFns = new Set([...(c.fn || []), ...(c.spec || []).map(s => fnOf[s])]);
    const specOk = c.spec && c.spec.length ? c.spec.includes(r.spec) : null;
    // a mixed or vague posting is read right when an acceptable function is among the alternatives it shows
    const fnOk = okFns.has(r.fn) || (!!c.ambiguous && r.alts.some(a => okFns.has(a.fn)));
    const wrong = (c.not || []).includes(r.spec);
    // ambiguous postings must say so: not "high", or more than one function on the table
    const honest = c.ambiguous ? r.conf !== "high" || r.alts.length > 1 : true;
    // a confident answer must be right
    const calibrated = r.conf === "high" ? fnOk : true;
    return { id: c.id, got: r.spec, fn: r.fn, conf: r.conf, p: r.fnConf, alts: r.alts.map(a => a.fn + ":" + a.p), specOk, fnOk, wrong, honest, calibrated, cands: r.cands };
  });
  const withSpec = rows.filter(r => r.specOk !== null);
  const sum = {
    n: rows.length,
    spec: withSpec.filter(r => r.specOk).length / withSpec.length,
    fn: rows.filter(r => r.fnOk).length / rows.length,
    wrong: rows.filter(r => r.wrong).map(r => r.id),
    dishonest: rows.filter(r => !r.honest).map(r => r.id),
    overconfident: rows.filter(r => !r.calibrated).map(r => r.id),
  };
  return { rows, sum };
}

if (process.argv[1] && process.argv[1].endsWith("eval-classifier.mjs")) {
  const i = process.argv.indexOf("--set");
  const set = i > 0 ? Object.values(await import(new URL(process.argv[i + 1], "file://" + process.cwd() + "/").href))[0] : undefined;
  const { rows, sum } = evaluate(undefined, set);
  for (const r of rows) {
    const mark = r.specOk === false || !r.fnOk || r.wrong || !r.honest ? "✗" : "✓";
    console.log(`${mark} ${r.id.padEnd(20)} ${String(r.got).padEnd(34)} ${String(r.fn).padEnd(20)} ${r.conf.padEnd(6)} ${r.alts.join(" ")}`);
    if (process.argv.includes("-v") && mark === "✗") console.log("     ", r.cands.map(c => c.id + " " + c.score + " " + JSON.stringify(c.e) + " t" + c.ts).join("\n       "));
  }
  console.log(`\nspecialization ${(sum.spec * 100).toFixed(0)}%  function ${(sum.fn * 100).toFixed(0)}%  of ${sum.n}  wrong:${sum.wrong.join(",") || "-"}  not-flagged-ambiguous:${sum.dishonest.join(",") || "-"}  overconfident:${sum.overconfident.join(",") || "-"}`);
}
