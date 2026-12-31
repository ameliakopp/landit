// End-to-end check of the 3 journeys in a real browser (Chromium via Playwright).
// Run: node tests/e2e-journeys.mjs [A|B|C ...]      (screenshots go to tests/out)
//
//   A  "Yes, a specific role"  hirable quiz (full) -> career diagnostic -> specific diagnostic
//   B  "I know the area"       career diagnostic (in marketing) -> specific diagnostic -> hirable quiz (full)
//   C  "No idea yet"           career diagnostic -> specific diagnostic -> hirable quiz (short: where, when, who you know)
//
// For each type it clicks from the start screen to the results and checks:
//   - all 3 checkpoints happen, in that type's order, and results only unlock after the last one
//   - type C's hirable quiz is exactly the 3 short questions
//   - nothing is asked twice: no answer id, and no two questions about the same thing (location, network, resume...)
//   - the role from the checkpoints carries into the hirable quiz (B, C), and type A's checkpoints are about their role
//   - the Share button: both card sizes, colors, hiding stats, download, copy link; then the invite link opened
//     in a second browser shows "<name> found their career fit", lets them start, and is credited to the sender
//     (Supabase is replaced by a small fake that runs the same invite functions as supabase/setup.sql)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs")); }

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
// fake Supabase: the invite functions from supabase/setup.sql, kept in memory
const DB = { invites: {}, events: [] };
const RPC = {
  invite_save: ({ p_code, p_first }) => { const c = DB.invites[p_code] || (DB.invites[p_code] = { first: null }); if (p_first) c.first = p_first; return null; },
  invite_name: ({ p_code }) => (DB.invites[p_code] || {}).first || null,
  invite_log: ({ p_code, p_kind, p_visitor }) => { if (DB.invites[p_code] && !DB.events.some(e => e.code === p_code && e.kind === p_kind && e.visitor === p_visitor)) DB.events.push({ code: p_code, kind: p_kind, visitor: p_visitor }); return null; },
  invite_stats: ({ p_code }) => { const n = k => new Set(DB.events.filter(e => e.code === p_code && e.kind === k).map(e => e.visitor)).size; return [{ opened: n("open"), started: n("start"), finished: n("finish") }]; },
};
const SB_STUB = `window.supabase={createClient:()=>{const q=()=>{const p=Promise.resolve({data:null,error:null});return new Proxy(()=>{},{get:(t,k)=>k==="then"?p.then.bind(p):k==="catch"?p.catch.bind(p):q,apply:()=>q()})};
  return {auth:{getSession:()=>Promise.resolve({data:{session:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>Promise.resolve({})},from:q,
    rpc:(n,a)=>fetch("/__rpc/"+n,{method:"POST",body:JSON.stringify(a)}).then(r=>r.json()).then(data=>({data,error:null}))}}};`;
const srv = http.createServer((req, res) => {
  if (req.url.startsWith("/__rpc/")) { let b = ""; req.on("data", d => b += d); req.on("end", () => { const f = RPC[req.url.slice(7)]; res.writeHead(f ? 200 : 404, { "content-type": "application/json" }); res.end(JSON.stringify(f ? f(JSON.parse(b || "{}")) : null)); }); return; }
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(root, u === "/" ? "index.html" : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port;
fs.mkdirSync(path.join(root, "tests/out"), { recursive: true });

const WHY = "I ran our club’s Instagram and grew it 3x by testing what made people stop scrolling, because I love figuring out why people buy things.";
// answers by id; anything missing gets the first sensible choice
const ANS = {
  c_g: "x", c_track: "job", c_self: 60, c_mode: "type",
  c_line: "Customer Insights Intern at a beauty brand, because I love finding out why shoppers buy what they buy",
  c_sure: "pretty", c_recent: "1", c_line2: "skip", c_line3: "skip", c_resfile: "none", c_lishot: "none", c_exp: "club", c_why: WHY,
  c_src: "read", c_cos3: "Glossier, Rare Beauty, Fenty Beauty", c_open: "early", c_visa: "no", c_pay: "1", c_city: ["nyc", "remote"], c_when: "summer",
  c_apps: "1", c_reply: "0", c_how: "cold", c_month: "narrow", c_people: "1", c_chat: "once", c_ref: "maybe", c_liup: "yes",
  c_kgood: "Turning messy survey data into a clear story", dream: "skip", qnot: "skip",
};
// questions about the same thing: at most one id from each group may be asked in a whole journey
if (process.env.LINE) ANS.c_line = process.env.LINE;
const SAME = [["k_move", "c_city", "c_locok"], ["q_people", "c_people"], ["c_g"], ["c_track"], ["c_resfile"], ["c_lishot"], ["c_mode"], ["c_line"], ["c_when"], ["c_cotype", "c_kenv"]];
const STAGE = q => q.startsWith("q_") ? "hire" : /^k_(sp\d|cp2)$/.test(q) ? "role" : "field";
const ORDER = { A: ["hire", "field", "role"], B: ["field", "role", "hire"], C: ["field", "role", "hire"] };

const browser = await chromium.launch();
let fails = 0;
const check = (ok, what) => { if (!ok) { fails++; console.log("FAIL " + what); } else console.log("ok   " + what); };

async function scan(pg) {
  return pg.evaluate(() => {
    const out = [];
    for (const p of document.querySelectorAll(".qz-r .part")) {
      const el = p.querySelector("[data-pid]"), lab = (p.querySelector(".plabel") || {}).textContent || "";
      if (!el) continue;
      const kind = el.matches("input[type=range]") ? "slider" : el.matches("input[type=file]") ? "file" : el.matches("input.qlink") ? "url" : el.matches(".tile") ? el.dataset.act : "text";
      const pairs = kind === "pair" ? [...p.querySelectorAll(".pair")].map(r => ({ p: r.querySelector(".tile").dataset.p, done: !!r.querySelector('.tile[aria-pressed="true"]') })) : null;
      out.push({ pid: el.dataset.pid, kind, lab, pressed: !!p.querySelector('.tile[aria-pressed="true"]'), filled: !!(el.value && el.value.trim()), pairs });
    }
    // a question that is a single control (no parts): the specialization questions
    const top = document.querySelector(".qz-r > .tiles .tile:not([data-pid])");
    if (!out.length && top) out.push({ pid: document.querySelector(".qz-body").dataset.q, kind: "top", pressed: !!document.querySelector('.qz-r > .tiles .tile[aria-pressed="true"]') });
    const rate = [...document.querySelectorAll(".qz-r .rate-row")].map(r => ({ t: r.querySelector("button").dataset.t, done: !!r.querySelector('button[aria-pressed="true"]') }));
    if (rate.length) out.push({ pid: document.querySelector(".qz-body").dataset.q, kind: "rate", rate });
    return out;
  });
}

async function run(type, width) {
  const tag = `${type} @${width}`;
  const pg = await browser.newPage({ viewport: { width, height: process.env.FIT && width === 390 ? 664 : 900 } });
  if (process.env.NET) pg.on("request", r => { if (/\/data\//.test(r.url())) console.log("NET", r.url().replace(/^.*\/data\//, "data/")); });
  const errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  await pg.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: SB_STUB }));
  await pg.route("**/sw.js", r => r.abort());
  // SLOW=1: the career data arrives late, like on a slow phone. The checkpoints must wait for it, not get skipped.
  if (process.env.SLOW) await pg.route("**/data/careers-{core.json,q/*}", async r => { await new Promise(ok => setTimeout(ok, 6000)); r.continue(); });
  await pg.goto(`http://localhost:${port}/#start`);
  await pg.locator(".stq-c").first().waitFor({ timeout: 8000 });
  if (width === 390 && type === "A") await pg.screenshot({ path: path.join(root, "tests/out/journey-start.png") });
  await pg.locator(`.stq-c[data-t="${type}"]`).click();
  if (type === "B") {
    await pg.locator('.ja-c[data-f="marketing"]').waitFor({ timeout: 10000 });
    if (width === 390) await pg.screenshot({ path: path.join(root, "tests/out/journey-area.png") });
    await pg.locator('.ja-c[data-f="marketing"]').click();
  }
  const seen = [], asked = [], chips = [], heads = {};
  let lastKey = "", stuck = 0;
  for (let step = 0; step < 90; step++) {
    // wait for a question, a checkpoint or the results
    await pg.waitForFunction(() => document.querySelector(".qz-body,.cpx") || location.hash === "#r-arch", null, { timeout: 30000 }).catch(() => {});
    if (await pg.evaluate(() => location.hash === "#r-arch")) break;
    const q = await pg.evaluate(() => (document.querySelector(".qz-body,.cpx") || {}).dataset?.q || null);
    if (!q) { await pg.waitForTimeout(300); continue; }
    const key = q + ":" + await pg.evaluate(() => location.hash);
    if (key === lastKey) { if (++stuck > 4) { fails++; console.log(`FAIL ${tag}: stuck on ${q} (${errs.join(" | ")})`); break; } } else stuck = 0;
    lastKey = key;
    if (!seen.includes(q)) seen.push(q);
    if (process.env.DEBUG) console.log("  screen", q, await pg.evaluate(() => location.hash));
    const chip = await pg.evaluate(() => { const e = document.querySelector("[data-cp]"); return e ? e.dataset.cp : ((document.querySelector(".qp-n b") || document.querySelector(".chipc")) || {}).textContent || ""; });
    chips.push([q, chip.trim()]);
    if (process.env.FIT && width === 390) { await pg.waitForTimeout(400); const o = await pg.evaluate(() => { const f = document.querySelector(".qfoot"); const fh = f ? f.getBoundingClientRect().height : 0; const m = document.querySelector("main"); const bottom = m ? [...m.querySelectorAll("*")].reduce((x, e) => Math.max(x, e.getBoundingClientRect().bottom + scrollY), 0) : 0; return Math.round(bottom - (innerHeight - fh)); }); if (o > 0) console.log(`  OVER ${type} ${q} +${o}px`); }
    if (process.env.ALL && width === 390) { await pg.waitForTimeout(500); await pg.screenshot({ path: path.join(root, `tests/out/all-${type}-${String(step).padStart(2, "0")}-${q}.png`) }); }
    if (!heads[q]) heads[q] = (await pg.evaluate(() => ((document.querySelector(".qq,.cpx h1") || {}).textContent || "").trim()));
    if (await pg.locator(".cpx").count()) {
      if (width === 390 || process.env.SHOTS) await pg.screenshot({ path: path.join(root, `tests/out/journey-${type}-${q}${width === 390 ? "" : "-" + width}.png`) });
      heads[q + ":kick"] = (await pg.locator(".crs-kick").textContent()).trim();
      await pg.locator(".cp-foot button.go").click();
      await pg.waitForTimeout(400);
      continue;
    }
    if (process.env.SHOTS && await pg.locator(".tiles.boxes").count()) await pg.screenshot({ path: path.join(root, `tests/out/boxes-${type}-${q}-${width}.png`) });
    if (process.env.SHOTS && await pg.locator("main.qz-body.long").count()) await pg.screenshot({ path: path.join(root, `tests/out/long-${type}-${q}-${width}.png`) });
    const done = new Set();
    for (let round = 0; round < 40; round++) {
      if ((await pg.evaluate(() => (document.querySelector(".qz-body") || {}).dataset?.q || null)) !== q) break;
      const parts = await scan(pg);
      const keyOf = x => x.pid + (x.pairs ? ":" + x.pairs.map(r => r.p).join(",") : "") + (x.rate ? ":" + x.rate.map(r => r.t).join(",") : "");
      const p = parts.find(x => !done.has(keyOf(x)));
      if (!p) { const st = pg.locator('.qz-foot button.go[data-act="qstep"]'); if (await st.count() && await st.isEnabled()) { await st.click(); await pg.waitForTimeout(300); continue; } break; }
      done.add(keyOf(p));
      const v = ANS[p.pid];
      const fresh = !(p.pressed || p.filled || (p.pairs && p.pairs.every(x => x.done)) || (p.rate && p.rate.every(x => x.done)));
      if (fresh && p.kind !== "top" && p.kind !== "rate" && !asked.includes(p.pid)) asked.push(p.pid);
      if (!fresh && v === undefined) continue;
      if (v === "skip" || (v === undefined && /optional/i.test(p.lab || ""))) continue;
      if (p.kind === "top") { await pg.locator(".qz-r > .tiles .tile").first().click(); }
      else if (p.kind === "rate") { for (const [i, r] of p.rate.entries()) if (!r.done) await pg.locator(`.rate-row button[data-t="${r.t}"][data-v="${i % 2 ? "maybe" : "love"}"]`).click(); }
      else if (p.kind === "pair") { for (const r of p.pairs) if (!r.done) await pg.locator(`.tile[data-pid="${p.pid}"][data-p="${r.p}"]`).first().click(); }
      else if (p.kind === "one") {
        const sel = v !== undefined ? `.tile[data-pid="${p.pid}"][data-v="${v}"]` : `.tile[data-pid="${p.pid}"]`;
        await pg.locator(sel).first().click();
      } else if (p.kind === "many") {
        const vals = Array.isArray(v) ? v : (await pg.locator(`.tile[data-pid="${p.pid}"]`).evaluateAll(b => b.map(x => x.dataset.v))).filter(x => !/^(none|idk|unsure|any)$/.test(x)).slice(0, 2);
        for (const x of vals) await pg.locator(`.tile[data-pid="${p.pid}"][data-v="${x}"]`).click();
      } else if (p.kind === "slider") {
        await pg.locator("input[data-slider]").evaluate((el, val) => { el.value = val; el.dispatchEvent(new Event("input", { bubbles: true })); }, String(v ?? 60));
      } else if (p.kind === "file" || p.kind === "url") {
        await pg.locator(`.tile[data-pid="${p.pid}"][data-v="none"]`).click();
      } else {
        await pg.locator(`[data-pid="${p.pid}"]`).first().fill(String(v ?? "I organized a 200-person career night for my club, which meant planning the budget, booking speakers and running the sign-ups."));
        await pg.waitForTimeout(900);
      }
      await pg.waitForTimeout(p.kind === "pair" || p.kind === "rate" || p.kind === "one" || p.kind === "top" ? 450 : 200);
    }
    if (width === 390 && ["q_s1", "q_s2", "q_s3", "q_target", "k_up", "k_self"].includes(q)) await pg.screenshot({ path: path.join(root, `tests/out/journey-${type}-${q}.png`) });
    const go = pg.locator(".qz-foot button.go");
    if (!(await go.count())) continue;
    if (await go.isDisabled()) { fails++; console.log(`FAIL ${tag}: Next is disabled on ${q} (${JSON.stringify(await scan(pg))})`); break; }
    if (await pg.locator(".dpop").count()) { await go.click(); await pg.waitForTimeout(300); }
    await go.click();
    await pg.waitForTimeout(350);
  }
  await pg.waitForFunction(() => location.hash === "#r-arch", null, { timeout: 30000 }).catch(() => {});
  const at = await pg.evaluate(() => location.hash);
  const stages = [];
  for (const q of seen) { const s = STAGE(q); if (stages[stages.length - 1] !== s) stages.push(s); }
  check(at === "#r-arch", `${tag}: ends on the results (${at}) after ${seen.length} screens`);
  // results need an account: first the sign-up gate (no score shown), then sign in and the results appear
  await pg.locator("form[data-auth]").waitFor({ timeout: 8000 }).catch(() => {});
  const gate = await pg.evaluate(() => ({ form: !!document.querySelector("form[data-auth]"), h: (document.querySelector("h1") || {}).textContent || "", score: !!document.querySelector(".gap-top,.t2-h"), skip: [...document.querySelectorAll("a")].some(a => /Not now/.test(a.textContent)) }));
  check(gate.form && /results are ready/i.test(gate.h) && !gate.score && !gate.skip, `${tag}: results wait behind a free account ("${gate.h}")`);
  await pg.evaluate(() => setUser({ id: "00000000-0000-0000-0000-00000000000a", email: "student@nyu.edu", user_metadata: {} }));
  await pg.locator(".gap-top,.t2-h").first().waitFor({ timeout: 10000 }).catch(() => {});
  check(await pg.locator(".gap-top,.t2-h").count() > 0, `${tag}: after signing up, the results show`);
  check(JSON.stringify(stages) === JSON.stringify(ORDER[type]), `${tag}: checkpoints in order ${stages.join(" → ")}`);
  // the counter on every screen says which checkpoint it is, and it matches the order
  const badChip = chips.filter(([q, c]) => { const n = ORDER[type].indexOf(STAGE(q)) + 1; return !new RegExp(`Checkpoint ${n} of 3`).test(c); });
  check(!badChip.length, `${tag}: every screen says its checkpoint number${badChip.length ? " (" + badChip.slice(0, 3).map(x => x.join("=")).join(", ") + ")" : ""}`);
  const hire = seen.filter(q => STAGE(q) === "hire");
  if (type === "C") check(JSON.stringify(hire) === JSON.stringify(["q_s1", "q_s2", "q_s3"]), `${tag}: short hirable quiz is exactly where, when, who you know (${hire.join(", ")})`);
  else check(hire.length >= 8 && hire.includes("q_why") && hire.includes("q_where"), `${tag}: full hirable quiz (${hire.length} screens: ${hire.join(", ")})`);
  const dup = asked.filter((x, i) => asked.indexOf(x) !== i);
  check(!dup.length, `${tag}: no answer asked twice${dup.length ? " (" + dup.join(", ") + ")" : ""}`);
  const twice = SAME.filter(g => g.filter(x => asked.includes(x)).length > 1);
  check(!twice.length, `${tag}: no two questions about the same thing${twice.length ? " (" + twice.map(g => g.join("/")).join(", ") + ")" : ""}`);
  const st = await pg.evaluate(() => ({ j: S.journey, done: jDone(), tgt: (S.profile || {}).target, top: (S.results.career || {}).top, pick: (S.results.career || {}).pick, role: (() => { try { const p = specPick(); return p && p.p.id } catch (e) { return null } })(), arch: S.answers.arch }));
  const famFieldsOk = x => !!x.areaOk;
  st.areaOk = await pg.evaluate(() => { const a = S.answers.career || {}; return !!(a._areaF && a._areaF.includes(S.results.career.pick)); });
  check(["k_cp1", "k_cp2"].every(x => seen.includes(x)), `${tag}: both checkpoints shown (${seen.filter(x => /k_cp/.test(x)).join(", ")})`);
  check(/^A specific role in /.test(heads.k_cp2 || ""), `${tag}: role checkpoint says it's a role inside the field ("${(heads.k_cp2 || "").slice(0, 60)}")`);
  check(st.done, `${tag}: journey marked complete (${JSON.stringify(st.j && st.j.done)})`);
  if (type === "B") {
    const fields = await pg.evaluate(() => famFields("marketing"));
    check(st.top && st.top.every(x => fields.includes(x.id)), `${tag}: career matches stay in marketing (${(st.top || []).map(x => x.id).join(", ")})`);
  }
  if (type !== "A") {
    check(!!st.role && st.arch._from === "career" && st.role.split(".")[0] === st.pick, `${tag}: the role from the checkpoints (${st.role}) fed the hirable quiz (${st.arch.c_line})`);
    if (type === "B") check(/^Your role: /.test(heads.q_target || "") && !asked.includes("c_mode") && !asked.includes("c_line"), `${tag}: hirable quiz names the role and doesn't ask for it again ("${heads.q_target}")`);
    if (type === "C") check(/Do you know anyone in /.test(heads.q_s3 || ""), `${tag}: network question names the field ("${heads.q_s3}")`);
  } else {
    if (process.env.LINE) check(/^Your field match/.test(heads["k_cp1:kick"] || "") && famFieldsOk(st), `${tag}: "${process.env.LINE}" is treated as the whole area (${st.pick})`);
    else {
      check(/Your fit/.test(heads["k_cp1:kick"] || ""), `${tag}: checkpoint 2 checks the role they picked ("${heads["k_cp1:kick"]}" / "${heads.k_cp1}")`);
      check(st.pick === "brand", `${tag}: their target field carried into the career diagnostic (${st.pick})`);
      check(/consumer insights|fits/i.test(heads.k_cp2 || ""), `${tag}: checkpoint 3 is built around their role ("${heads.k_cp2}")`);
    }
  }
  if (width === 1280) await pg.screenshot({ path: path.join(root, `tests/out/journey-${type}-results.png`), fullPage: false });
  if (width === 390) await share(pg, type, errs);
  if (width === 390) await checkin(pg, type);
  if (width === 390 && type === "B") await plan(pg, type);
  check(!errs.length, `${tag}: no page errors${errs.length ? " (" + errs.slice(0, 3).join(" | ") + ")" : ""}`);
  await pg.close();
}

// the plan: 4 columns, tick every task in one, Recalibrate re-asks only that area and gives a new score + fresh list
async function plan(pg, type) {
  const tag = `${type} plan`;
  await pg.evaluate(() => { S.checkinSkip = TODAY; UI.ciOff = 1; S.stepsDone = {}; save(); go("me"); render(); });
  await pg.locator(".pl4").waitFor({ timeout: 5000 }).catch(() => {});
  const info = await pg.evaluate(() => ({ cols: document.querySelectorAll(".plc").length, rings: document.querySelectorAll("#plan svg").length,
    junk: !!document.querySelector("#plan .aq-p,#plan .aq-pts,#plan .aq-next,#plan .aq-why"),
    tall: [...document.querySelectorAll(".plc-ck span")].filter(x => x.getClientRects()[0] && x.getBoundingClientRect().height > 2 * parseFloat(getComputedStyle(x).lineHeight) + 2).length,
    dis: [...document.querySelectorAll(".plc-re")].map(b => b.disabled), hd: document.querySelector("#plan .sech").textContent }));
  check(info.cols === 4 && info.rings === 4 && !info.junk && !info.tall, `${tag}: 4 columns, one score each, tasks ≤2 lines (${JSON.stringify(info)})`);
  await pg.setViewportSize({ width: 1280, height: 900 }); await pg.locator("#plan").scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(root, "tests/out/plan-1280.png") });
  await pg.setViewportSize({ width: 390, height: 900 });
  const rows = await pg.evaluate(() => [...document.querySelectorAll(".plc")].map(c => Math.round(c.getBoundingClientRect().height)));
  check(rows.every(h => h < 80) && await pg.locator(".plc-ck:visible").count() === 0, `${tag}: phone shows 4 short rows, lists closed (${rows})`);
  await pg.locator("#plan").scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(root, "tests/out/plan-390-closed.png") });
  await pg.evaluate(() => document.querySelectorAll(".plc-tg").forEach(b => { if (getComputedStyle(b).display !== "none" && b.getAttribute("aria-expanded") !== "true") b.click(); }));
  await pg.screenshot({ path: path.join(root, "tests/out/plan-390-open.png") });
  const k = await pg.evaluate(() => [...document.querySelectorAll(".plc")].find(c => c.querySelector(".plc-ck")).dataset.k);
  const col = pg.locator(`.plc[data-k="${k}"]`);
  check(await col.locator(".plc-re").isDisabled(), `${tag}: Recalibrate greyed out until the list is done`);
  const n = await col.locator(".plc-ck").count();
  for (let i = 0; i < n; i++) { await pg.locator(`.plc[data-k="${k}"] .plc-ck`).nth(i).click(); await pg.waitForTimeout(150); }
  const hd = await pg.locator("#plan .sech").textContent();
  check(new RegExp(`${n} of \\d+ done`).test(hd), `${tag}: count goes up ("${hd.trim()}")`);
  const re = pg.locator(`.plc[data-k="${k}"] .plc-re`);
  check(!(await re.isDisabled()), `${tag}: Recalibrate lights up once all ${n} are checked`);
  const before = await pg.evaluate(k => Math.round(readiness(S.answers.arch).dims[k]), k);
  await re.click(); await pg.waitForTimeout(300);
  const pids = new Set();
  for (let step = 0; step < 15 && await pg.evaluate(() => location.hash) === "#q-arch"; step++) {
   const did = new Set();
   for (let round = 0; round < 4; round++) {
    const groups = await pg.evaluate(() => { const g = {}; document.querySelectorAll("[data-pid]").forEach(e => { (g[e.dataset.pid] = g[e.dataset.pid] || []).push(e.tagName + "|" + (e.dataset.v || "")) }); return g; });
    for (const [pid, els] of Object.entries(groups)) {
      if (did.has(pid)) continue; did.add(pid); pids.add(pid);
      if (els[0].startsWith("TEXTAREA") || els[0].startsWith("INPUT")) { await pg.locator(`[data-pid="${pid}"]`).first().fill("I ran a 200-person career night: budget, speakers and sign-ups."); await pg.waitForTimeout(700); }
      else { const vs = els.map(x => x.split("|")[1]); const v = vs.includes("none") && pid === "c_resfile" ? "none" : vs.filter(x => x !== "none").pop() || vs[0]; await pg.locator(`[data-pid="${pid}"][data-v="${v}"]`).first().click().catch(() => {}); }
      await pg.waitForTimeout(150);
    }
   }
    const go = pg.locator(".qz-foot button.go"); if (!(await go.count()) || await go.isDisabled()) { console.log("  stuck", await pg.evaluate(() => document.querySelector(".qz-body").dataset.q), JSON.stringify(await scan(pg))); break; }
    await go.click(); await pg.waitForTimeout(400);
  }
  await pg.waitForTimeout(800);
  await pg.evaluate(() => document.querySelectorAll(".plc-tg").forEach(b => { if (getComputedStyle(b).display !== "none" && b.getAttribute("aria-expanded") !== "true") b.click(); }));
  const after = await pg.evaluate(k => ({ h: location.hash, v: Math.round(readiness(S.answers.arch).dims[k]), badge: (document.querySelector(".plc-d") || {}).textContent || "", left: [...document.querySelectorAll(`.plc[data-k="${k}"] .plc-ck`)].filter(b => b.getAttribute("aria-pressed") === "true").length }), k);
  const REC = await pg.evaluate(k => REC[k], k), off = [...pids].filter(x => !REC.includes(x));
  check(!off.length && pids.size > 0, `${tag}: re-asked only ${k} questions (${[...pids].join(", ")})`);
  check(after.h === "#me" && after.left === 0 && /→/.test(after.badge), `${tag}: back on the plan, ${before} → ${after.v}, badge "${after.badge}", fresh list ${JSON.stringify(after)}`);
  await pg.screenshot({ path: path.join(root, "tests/out/plan-recal.png") });
  await pg.setViewportSize({ width: 390, height: 900 });
}

// the 2-week check-in: a meme, X closes it without re-rendering the page, Retake starts the whole hirable quiz
async function checkin(pg, type) {
  const tag = `${type} check-in`;
  await pg.evaluate(() => { const old = "2026-01-01"; if (S.results.arch) S.results.arch.at = old; if (S.results.career) S.results.career.at = old; S.checkins = []; delete S.checkinSkip; UI.ciOff = 0; save(); go("me"); render(); });
  await pg.locator(".ci-pop").waitFor({ timeout: 4000 }).catch(() => {});
  const h = await pg.locator("#ci-h").textContent().catch(() => "");
  check(h === "Ready to re-calibrate your score?" && await pg.locator(".ci-pop .chip").count() === 0, `${tag}: just the meme and one question ("${h}")`);
  if (type === "B") await pg.screenshot({ path: path.join(root, "tests/out/checkin.png") });
  await pg.evaluate(() => { document.querySelector("main").__keep = 1; });
  await pg.locator(".ci-x").click(); await pg.waitForTimeout(400);
  check(await pg.locator(".ci-pop").count() === 0 && await pg.evaluate(() => document.querySelector("main").__keep === 1), `${tag}: X closes it without redrawing the page`);
  const tab = pg.locator(".rt-b:not(.on)").first();
  if (await tab.count()) { await tab.click(); await pg.waitForTimeout(200);
    check(await pg.evaluate(() => document.querySelector("main").__keep === 1 && !!document.querySelector(".rt-b.on")), `${tag}: report tabs switch without redrawing the page`); }
  await pg.evaluate(() => { delete S.checkinSkip; UI.ciOff = 0; render(); });
  await pg.locator('[data-act="cigo"]').click();
  await pg.waitForTimeout(400);
  const st = await pg.evaluate(() => ({ h: location.hash, a: S.draft.arch && S.draft.arch.a, n: S.checkins.length }));
  check(st.h === "#q-arch" && st.n === 1 && !st.a._j && !st.a._short, `${tag}: Retake starts the full hirable quiz (${st.h})`);
}

// the Share button on the results, the share sheet, and the invite link opened by a friend in another browser
async function share(pg, type, errs) {
  const tag = `${type} share`;
  // the score page has no share button; it sits at the end of the report
  await pg.evaluate(() => { S.profile = S.profile || {}; S.profile.first = "Maya"; save(); location.hash = "me"; render(); });
  await pg.waitForTimeout(300);
  check(await pg.locator('[data-act="share"]').count() === 0, `${tag}: no era card for now`);
  const btn = pg.locator('[data-act="sendf"]').first();
  if (await btn.count()) { await btn.scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(root, `tests/out/share-${type}-button.png`) }); }
  check(await btn.count() > 0, `${tag}: Send the quiz to a friend on the results`);
  if (!await btn.count()) return;
  await pg.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = { files: (d.files || []).length, text: d.text, url: d.url }; return Promise.resolve(); }; });
  await btn.click(); await pg.waitForTimeout(200);
  const url = await pg.evaluate(() => inviteUrl()), sf = await pg.evaluate(() => window.__shared);
  check(sf && !sf.files && sf.url === url && /\?i=[a-z0-9]{8}$/.test(url), `${tag}: shares just the quiz link (${sf && sf.url})`);
  // no share sheet on this browser: the link is copied instead
  await pg.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await pg.evaluate(() => { delete Navigator.prototype.share; navigator.share = undefined; });
  await btn.click(); await pg.waitForTimeout(300);
  check(await pg.evaluate(() => navigator.clipboard.readText().catch(() => "")) === url, `${tag}: copies the link when there's no share sheet`);
  // a friend opens the link in another browser
  const code = url.split("?i=")[1];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 860 } }), fr = await ctx.newPage(), ferr = [];
  fr.on("pageerror", e => ferr.push(e.message));
  await fr.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: SB_STUB }));
  await fr.route("**/sw.js", r => r.abort());
  await fr.goto(url.replace(/^https?:\/\/[^/]+/, `http://localhost:${port}`));
  await fr.waitForFunction(() => /sent you this/.test(document.body.textContent) && /Maya/.test(document.body.textContent), null, { timeout: 8000 }).catch(() => {});
  const land = (await fr.locator("main").textContent()).replace(/\s+/g, " ").trim();
  check(/^Maya sent you this\. ?How hirable are you\?/.test(land) && await fr.evaluate(() => location.hash) === "#invite", `${tag}: invite page ("${land.slice(0, 60)}")`);
  if (type === "C") await fr.screenshot({ path: path.join(root, "tests/out/share-invite.png") });
  await fr.locator(".inv-go").click();
  await fr.locator(".stq-c").first().waitFor({ timeout: 5000 }).catch(() => {});
  await fr.locator('.stq-c[data-t="C"]').click();
  await fr.locator(".qz-body").waitFor({ timeout: 8000 }).catch(() => {});
  check(await fr.evaluate(() => location.hash) === "#q-career", `${tag}: friend can start the quiz`);
  await fr.waitForTimeout(300);
  const credit = RPC.invite_stats({ p_code: code })[0];
  check(credit.opened === 1 && credit.started === 1 && DB.invites[code] && DB.invites[code].first === "Maya", `${tag}: invite credited to the sender (code ${code}: ${JSON.stringify(credit)})`);
  check(!ferr.length, `${tag}: no page errors on the friend's side${ferr.length ? " (" + ferr.slice(0, 2).join(" | ") + ")" : ""}`);
  await ctx.close();
}

async function locked() {
  const pg = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await pg.route("**/supabase.min.js", r => r.abort());
  await pg.route("**/sw.js", r => r.abort());
  await pg.goto(`http://localhost:${port}/#start`);
  await pg.locator('.stq-c[data-t="C"]').click();
  await pg.locator(".qz-body").waitFor({ timeout: 8000 });
  await pg.evaluate(() => { S.profile = S.profile || {}; S.profile.done = true; S.results.arch = { score: 40, stage: 2, dims: { cla: 40, art: 40, str: 40, net: 40 } }; S.answers.arch = { c_self: 50 }; save(); location.hash = "me"; });
  await pg.waitForTimeout(400);
  const txt = await pg.locator("main").textContent();
  check(/Finish checkpoint 1 of 3/.test(txt), `results stay locked mid-journey ("${txt.replace(/\s+/g, " ").trim().slice(0, 60)}")`);
  await pg.locator('[data-act="jgo"]').click();
  await pg.waitForTimeout(400);
  check(await pg.evaluate(() => location.hash) === "#q-career", "Keep going returns to the career diagnostic");
  await pg.close();
}

// closing the app halfway: answers survive, home says where they are, Keep going returns to the same question,
// and signing in never lets an older cloud copy wipe newer answers on this device
async function resume() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 } });
  let pg = await ctx.newPage();
  await pg.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: SB_STUB }));
  await pg.route("**/sw.js", r => r.abort());
  await pg.goto(`http://localhost:${port}/#start`);
  await pg.locator('.stq-c[data-t="C"]').click();
  await pg.locator(".qz-body").waitFor({ timeout: 8000 });
  for (let n = 0; n < 4; n++) {
    for (const p of await scan(pg)) {
      if (p.pressed || p.filled) continue;
      if (p.kind === "file" || p.kind === "url") await pg.locator(`.tile[data-pid="${p.pid}"][data-v="none"]`).click().catch(() => {});
      else if (p.kind === "one" || p.kind === "many") await pg.locator(`.tile[data-pid="${p.pid}"]`).first().click().catch(() => {});
      else if (p.kind === "slider") await pg.locator("input[data-slider]").evaluate(el => { el.value = 60; el.dispatchEvent(new Event("input", { bubbles: true })); });
      await pg.waitForTimeout(150);
    }
    const go = pg.locator(".qz-foot button.go"); if (!(await go.count()) || await go.isDisabled()) break;
    await go.click(); await pg.waitForTimeout(500);
  }
  const was = await pg.evaluate(() => ({ q: document.querySelector(".qz-body")?.dataset.q, n: Object.keys(S.draft.career.a).filter(k => k[0] !== "_").length }));
  await pg.close();
  pg = await ctx.newPage();
  await pg.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: SB_STUB }));
  await pg.route("**/sw.js", r => r.abort());
  await pg.goto(`http://localhost:${port}/`);
  await pg.locator('[data-act="jgo"]').waitFor({ timeout: 8000 }).catch(() => {});
  const door = ((await pg.locator('[data-act="jgo"]').textContent().catch(() => "")) || "").replace(/\s+/g, " ").trim();
  check(/Keep going/.test(door), `resume: home offers Keep going ("${door}")`);
  await pg.locator('[data-act="jgo"]').click(); await pg.waitForTimeout(600);
  const now = await pg.evaluate(() => document.querySelector(".qz-body")?.dataset.q);
  check(was.n > 0 && now === was.q, `resume: Keep going reopens the same question (${was.q} → ${now}, ${was.n} answers kept)`);
  // signing in: an OLDER cloud copy never wipes this device's newer answers; a NEWER one (another phone) wins
  const pick = await pg.evaluate(() => { S.at = Date.now(); const st = { v: "clocked1", results: {}, answers: {}, draft: {} };
    return [pickState(S, { ...st, at: 1 }), pickState(S, { ...st, at: Date.now() + 60000 }), pickState({ results: {}, draft: {} }, { ...st, at: 1 }), pickState(S, null)]; });
  check(JSON.stringify(pick) === JSON.stringify(["local", "cloud", "cloud", "local"]), `resume: newer copy wins when signing in (${pick})`);
  await ctx.close();
}

const want = process.argv.slice(2).filter(x => /^[ABC]$/.test(x));
const widths = process.env.W ? [+process.env.W] : [390, 1280];
for (const t of want.length ? want : ["A", "B", "C"]) for (const w of widths) await run(t, w);
if (!want.length || process.argv.includes("R")) await resume();
if (!want.length) await locked();
await browser.close();
srv.close();
console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
