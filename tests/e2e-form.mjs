// End-to-end check of the hirable check: home → 5 form pages → results. FIT=1 also checks each page fits a 390x664 phone.
import { createRequire } from "module"; import path from "path"; import { fileURLToPath } from "url"; import http from "http"; import fs from "fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || "/opt/node22/lib/node_modules/playwright/index.js");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/^\/$/, "/index.html")); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : f.endsWith(".json") ? "application/json" : "application/octet-stream" }); r.end(b); }); }).listen(0);
const port = srv.address().port;
let fails = 0; const check = (ok, msg) => { if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + msg); };
const browser = await chromium.launch();
const PAGES = [
  { name: "Jordan Lee", age: "20", self: "75" },
  { area: ["mark"], role: ["brand man"], cos: ["Glossier", "seph"], city: "nyc", when: "_first" },
  {},
  { nt_talk: "1", nt_reach: "yes", nt_reply: "some", nt_chatq: "kinda", nt_ref: "no" },
  { ap_edge: "I run a 10k-follower skincare TikTok", ap_fit: "Glossier", ap_target: "focused", ap_team: "startup", apps: "12", ints: "1" },
];
for (const width of [390, 1280]) {
  const pg = await browser.newPage({ viewport: { width, height: width === 390 ? 664 : 900 } });
  const errs = []; pg.on("pageerror", e => errs.push(e.message));
  await pg.route("**/supabase.min.js", r => r.abort()); await pg.route("**/sw.js", r => r.abort());
  await pg.goto(`http://localhost:${port}/#home`);
  const tag = `@${width}`;
  check(await pg.locator(".h2-hook").count() === 1 && await pg.locator('[data-act="begin"][data-k="career"]').count() === 1, `${tag}: home has Start and the separate career match`);
  await pg.locator('a.h2-go[href="#start"]').click();
  await pg.waitForFunction(() => location.hash === "#check");
  for (let i = 0; i < PAGES.length; i++) {
    await pg.locator(`.fm[data-p="${i}"]`).waitFor({ timeout: 5000 });
    const title = (await pg.locator(".fm-h").textContent()).trim();
    const go = pg.locator('button.go[data-act="fnext"]');
    check(await go.isDisabled(), `${tag}: page ${i + 1} "${title}": Next waits for the required fields`);
    if (process.env.FIT && width === 390) { await pg.waitForTimeout(600); const over = await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight - ((document.querySelector(".devbar") || {}).offsetHeight || 0)); check(over <= 0, `${tag}: page ${i + 1} fits a phone (${over > 0 ? "+" + over : over}px)`); }
    for (const [id, v] of Object.entries(PAGES[i])) {
      if (Array.isArray(v)) { // tag field: type, see suggestions, press Enter
        for (const item of v) {
          const el = pg.locator(`[data-ft="${id}"]`); await el.fill(item);
          await pg.locator(`#fs-${id}:not([hidden]) .ft-o`).first().waitFor({ timeout: 8000 }).catch(() => {});
          if (id === "area") check(/Marketing/.test(await pg.locator(`#fs-area`).textContent()), `${tag}: typing "mark" suggests Marketing`);
          await el.press("Enter"); await pg.waitForTimeout(250);
        }
        continue;
      }
      const pick = pg.locator(`[data-act^="fp"][data-k="${id}"][data-v="${v}"], [data-act="fmulti"][data-k="${id}"][data-v="${v}"]`);
      if (await pick.count()) { await pick.click(); check(await pick.evaluate(e => e.classList.contains("on")), `${tag}: tapping ${id} = ${v} selects it`); continue; }
      const el = pg.locator(`[data-ff="${id}"]`);
      if (await el.evaluate(e => e.tagName) === "SELECT") { const val = v === "_first" ? await el.evaluate(e => e.options[1].value) : v; await el.selectOption(val); }
      else await el.fill(v);
    }
    if (i === 1) {
      const chips = await pg.locator(".ft-t .ft-x").allTextContents();
      check(chips[0] === "Marketing" && /^Brand management/.test(chips[1]) && chips[2] === "Glossier" && chips[3] === "Sephora", `${tag}: area, role and companies become tags (${chips.join(" | ")})`);
      check(await pg.locator(".ft-t .ft-logo").count() === 2, `${tag}: company tags have a logo`);
      if (process.env.FIT && width === 390) { const over = await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight - ((document.querySelector(".devbar") || {}).offsetHeight || 0)); check(over <= 0, `${tag}: page 2 still fits once filled (${over}px)`); }
    }
    if (i === 2) { await pg.locator('[data-ff="nores"]').check(); await pg.locator('[data-ff="noli"]').check(); }
    check(!(await go.isDisabled()), `${tag}: page ${i + 1}: Next turns on once filled`);
    if (width === 390) await pg.screenshot({ path: path.join(root, `tests/out/form-${i + 1}.png`) });
    if (i === 1) { if (process.env.DEBUG) console.log(await pg.evaluate(() => { const bt = document.querySelector("[data-act=fback]"), r = bt.getBoundingClientRect(), x = document.elementFromPoint(r.x + 10, r.y + 10); return [r.y, scrollY, innerHeight, x && x.outerHTML.slice(0, 160)] })); await pg.locator('button[data-act="fback"]').click(); await pg.locator('.fm[data-p="0"]').waitFor(); check((await pg.locator('[data-ff="name"]').inputValue()) === "Jordan Lee", `${tag}: Back keeps your answers`); await pg.waitForTimeout(350); await pg.locator('button.go[data-act="fnext"]').click(); await pg.locator('.fm[data-p="1"]').waitFor(); }
    await pg.waitForTimeout(350); await go.click();
  }
  await pg.waitForFunction(() => location.hash === "#r-arch", null, { timeout: 30000 }).catch(() => {});
  check(await pg.evaluate(() => location.hash) === "#r-arch", `${tag}: 5 pages, then the score page`);
  const a = await pg.evaluate(() => S.answers.arch);
  check(a._form && a.c_self === 75 && a.c_mode === "type" && a.c_people === "1" && a.c_nreach === "yes" && a.c_nreply === "some" && a.c_nchatq === "kinda" && a.c_nrefask === "no" && a.c_apps === "11" && a.c_reply === "1" && a.c_month === "narrow" && a.c_cofit === "some" && a.c_teamtype === "startup" && /TikTok/.test(a.c_edge) && a.c_resfile === "none" && a.c_lishot === "none" && a.c_fam === "marketing" && a.c_cos3 === "Glossier, Sephora" && /^Brand management/.test(a.c_roleN), `${tag}: answers map to the scoring keys (${JSON.stringify(a)})`);
  const P = await pg.evaluate(() => S.profile);
  check(P.name === "Jordan Lee" && P.first === "Jordan" && P.age === 20, `${tag}: full name and age saved (${JSON.stringify({ n: P.name, f: P.first, a: P.age })})`);
  const R = await pg.evaluate(() => readiness(S.answers.arch));
  check(R.dims.cla > 0 && R.dims.str > 0 && R.dims.net > 0 && R.dims.art === 0 && R.score > 0, `${tag}: scores each area; no resume or LinkedIn scores 0 there (${JSON.stringify(R.dims)} → ${R.score})`);
  await pg.goto(`http://localhost:${port}/#me`); await pg.locator(".hbk").waitFor({ timeout: 8000 });
  check(/Hi Jordan/.test(await pg.locator(".hb-h").textContent()) && await pg.locator(".hbk-c").count() >= 1 && await pg.locator("#stand").count() === 1, `${tag}: results: first name only, what's holding you back, where you stand`);
  check(await pg.locator('.more-cm[data-k="career"]').count() === 1, `${tag}: results offer the career match`);
  // retaking one area reopens just that form page
  const k = await pg.evaluate(() => document.querySelector(".hbk-p").dataset.k);
  const n = await pg.locator(".hbk-ck").count(); for (let j = 0; j < n; j++) { await pg.locator(".hbk-ck").nth(j).click(); await pg.waitForTimeout(120); }
  await pg.locator(".hbk-re").click(); await pg.waitForFunction(() => location.hash === "#check");
  const pTitle = (await pg.locator(".fm-h").textContent()).trim();
  check(/Update my score/.test(await pg.locator('button.go[data-act="fnext"]').textContent()), `${tag}: "Retake these questions" for ${k} opens "${pTitle}" with Update my score`);
  await pg.locator('button.go[data-act="fnext"]').click(); await pg.waitForFunction(() => location.hash === "#me", null, { timeout: 8000 }).catch(() => {});
  check(await pg.evaluate(() => location.hash) === "#me", `${tag}: updating goes back to the results`);
  if (width === 390) await pg.screenshot({ path: path.join(root, "tests/out/form-results.png"), fullPage: true });
  check(!errs.length, `${tag}: no page errors (${errs.join(" | ")})`);
  await pg.close();
}
await browser.close(); srv.close();
console.log(fails ? `${fails} failure(s)` : "all passed"); process.exit(fails ? 1 : 0);
