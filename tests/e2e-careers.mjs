// Careers explorer: area → kind of work → role, search, industry filter, links into each profile.
// Run: node tests/e2e-careers.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs")); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const I = JSON.parse(fs.readFileSync(path.join(root, "data/careers-index.json"), "utf8"));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(root, u === "/" ? "index.html" : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port, browser = await chromium.launch();
let fails = 0;
const check = (ok, msg) => { console.log((ok ? "ok   " : "FAIL ") + msg); if (!ok) fails++; };
// search: the role someone types should come first, and look-alikes shouldn't crowd it out
const SEARCH = [["product marketing", "Product marketing"], ["ux research", "UX research"], ["investment banking", "Investment banking"], ["data engineering", "Data engineering"], ["influencer", "Influencer"], ["registered nurs", "Registered nursing"]];
for (const width of [390, 1280]) {
  const pg = await browser.newPage({ viewport: { width, height: 900 } }), errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  await pg.route("**/sw.js", r => r.abort());
  await pg.goto(`http://localhost:${port}/#careers`);
  await pg.locator(".ex-f").first().waitFor({ timeout: 15000 });
  const fams = await pg.locator(".ex-f").count();
  check(fams === I.families.length, `@${width}: home shows all ${I.families.length} areas, not hundreds of roles (${fams} tiles, ${await pg.locator(".ex-c").count()} role cards)`);
  for (const [q, want] of SEARCH) {
    await pg.fill("#ex-q", q); await pg.waitForTimeout(120);
    const top = (await pg.locator("#ex-r .ex-c b").first().textContent().catch(() => "")) || "";
    check(top.toLowerCase().startsWith(want.toLowerCase()), `@${width}: search "${q}" → "${top}" first`);
  }
  await pg.fill("#ex-q", "zzzz"); await pg.waitForTimeout(100);
  check(await pg.locator(".ex-none").count() === 1, `@${width}: no-match search says so`);
  await pg.fill("#ex-q", "");
  check(await pg.locator(".ex-fams:not(.hide)").count() === 1, `@${width}: clearing search brings back the areas`);
  // every area page: its kinds of work, each role once, no empty sections
  let bad = [];
  for (const f of I.families) {
    await pg.evaluate(id => { location.hash = "careers-" + id; }, f.id);
    await pg.locator(".ex-h").waitFor();
    const want = I.profiles.filter(p => (I.functions[p.fn] || {}).fam === f.id).length;
    const got = await pg.locator(".ex-fn .ex-c").count(), secs = await pg.locator(".ex-fn").count();
    if (got !== want || !secs) bad.push(`${f.id} ${got}/${want}`);
  }
  check(!bad.length, `@${width}: every area lists exactly its roles, grouped by kind of work${bad.length ? " (" + bad.join(", ") + ")" : ""}`);
  await pg.evaluate(() => { location.hash = "careers-marketing"; }); await pg.locator(".ex-fn").first().waitFor();
  const before = await pg.locator(".ex-fn .ex-c").count();
  await pg.selectOption("#ex-ind", { index: 1 }); await pg.waitForTimeout(200);
  const after = await pg.locator(".ex-fn .ex-c").count();
  check(after > 0 && after < before, `@${width}: industry filter narrows the list (${before} → ${after})`);
  check(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `@${width}: no sideways scroll`);
  await pg.locator(".ex-fn .ex-c").first().click();
  await pg.waitForFunction(() => location.hash.startsWith("#sp-"), null, { timeout: 5000 }).catch(() => {});
  await pg.waitForTimeout(1200);
  check(/^#sp-/.test(await pg.evaluate(() => location.hash)) && !(await pg.locator("main").textContent()).includes("Couldn’t load"), `@${width}: a role opens its profile`);
  if (width === 390) await pg.screenshot({ path: path.join(root, "tests/out/careers-profile-390.png") });
  check(!errs.length, `@${width}: no page errors${errs.length ? " (" + errs.slice(0, 2).join(" | ") + ")" : ""}`);
  await pg.close();
}
await browser.close(); srv.close();
console.log(fails ? `\n${fails} failure(s)` : "\nall passed");
process.exit(fails ? 1 : 0);
