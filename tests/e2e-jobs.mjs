// Live openings in "Open roles": job boards are mocked, so this runs offline.
let chromium; try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs")); }
import { createServer } from "http";
import { readFile } from "fs/promises";
import { extname, join } from "path";
const root = new URL("..", import.meta.url).pathname;
const srv = createServer(async (q, r) => { try { const f = join(root, decodeURIComponent(q.url.split("?")[0]) === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0])); r.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" }[extname(f)] || "application/octet-stream" }); r.end(await readFile(f)); } catch { r.writeHead(404); r.end(); } }).listen(0);
const base = `http://localhost:${srv.address().port}/`;
const b = await chromium.launch(), pg = await b.newPage();
const sent = [];
await pg.route(/greenhouse|lever|ashbyhq/, rt => { const u = rt.request().url(); sent.push(u);
  if (u.includes("/stripe/")) return rt.fulfill({ json: { jobs: [
    { title: "Product Manager Intern", location: { name: "New York, NY" }, absolute_url: "https://x.test/1" },
    { title: "Senior Product Manager", location: { name: "New York, NY" }, absolute_url: "https://x.test/2" },
    { title: "Software Engineer Intern", location: { name: "New York, NY" }, absolute_url: "https://x.test/3" },
    { title: "Product Manager, New Grad", location: { name: "Remote" }, absolute_url: "https://x.test/4" },
    { title: "Product Manager Intern", location: { name: "Austin, TX" }, absolute_url: "https://x.test/5" }] } });
  if (u.includes("lever")) return rt.fulfill({ json: [{ text: "Associate Product Manager", categories: { location: "Denver" }, hostedUrl: "https://x.test/6" }] });
  return rt.fulfill({ status: 404, body: "" }); });
await pg.goto(base); await pg.waitForFunction(() => typeof liveJobs === "function");
const fails = [], ok = (c, m) => c || fails.push(m);
await pg.evaluate(() => { document.body.insertAdjacentHTML("beforeend", `<details class="more tlk jobs" id="t" data-role="Product Manager" data-city="New York, NY"><summary>x</summary><div class="lj"></div></details>`); document.getElementById("t").open = true; });
await pg.waitForSelector("#t .lj-r");
const T = await pg.$$eval("#t .lj-r b", e => e.map(x => x.textContent));
ok(T.length === 2 && T.includes("Product Manager Intern") && T.includes("Product Manager, New Grad"), "picks early-career PM roles near the city: " + T);
ok(!T.includes("Senior Product Manager") && !T.includes("Software Engineer Intern"), "skips senior and other roles");
ok(sent.every(u => !/new.york|product|@/i.test(u)), "requests carry only the board name");
await pg.evaluate(() => { sessionStorage.clear(); document.body.insertAdjacentHTML("beforeend", `<details class="more tlk jobs" id="u" data-role="Registered Nurse" data-city=""><summary>x</summary><div class="lj"></div></details>`); document.getElementById("u").open = true; });
await pg.waitForSelector("#u .lj-st:not(:empty)"); await pg.waitForFunction(() => !/Checking/.test(document.querySelector("#u .lj").textContent));
ok(/No live/.test(await pg.textContent("#u .lj")), "says so when nothing matches");
// saved openings (data/jobs.json): exact role first, then near the city, hidden when stale, and not repeated by the live check
const S2 = await pg.evaluate(() => {
  const J = (id, role, loc, extra = {}) => ({ id, title: id, company: "Co", location: loc, remote: /remote/i.test(loc), role, field: "pm", season: "Summer 2027", apply: "https://x.test/" + id, ...extra });
  JOBS = { updated: new Date().toISOString().slice(0, 10), jobs: [J("far", "pm.core_product", "Austin, TX"), J("near", "pm.core_product", "New York, NY"), J("exact", "pm.ai_product", "Austin, TX"), J("other", "swe.backend", "New York, NY", { field: "swe" })] };
  const fresh = jobsPick("pm", "pm.ai_product", "New York, NY", Date.now()).map(j => j.id);
  JOBS.updated = "2020-01-01"; const stale = jobsPick("pm", null, "", Date.now()).length;
  JOBS.updated = new Date().toISOString().slice(0, 10);
  document.body.insertAdjacentHTML("beforeend", `<details class="more tlk jobs" id="v" data-role="Product Manager" data-city="New York, NY"><summary>x</summary><div class="sj">${savedJobs("pm", null, "New York, NY")}</div><div class="lj"></div></details>`);
  return { fresh, stale };
});
ok(S2.fresh.join() === "exact,near,far", "exact role first, then the city: " + S2.fresh);
ok(S2.stale === 0, "hides saved jobs once they are 3+ weeks old");
await pg.evaluate(() => { sessionStorage.clear(); document.querySelector("#v .sj").innerHTML = `<a href="https://x.test/1">Product Manager Intern</a>`; document.getElementById("v").open = true; });
await pg.waitForFunction(() => !/Checking/.test(document.querySelector("#v .lj").textContent) && document.querySelector("#v .lj").textContent.trim());
const V = await pg.$$eval("#v .lj .lj-r", e => e.map(x => x.href));
ok(!V.includes("https://x.test/1"), "live check skips a job already listed: " + V);
await b.close(); srv.close();
if (fails.length) { console.log("FAIL\n" + fails.join("\n")); process.exit(1); } console.log("all live-jobs checks passed");
