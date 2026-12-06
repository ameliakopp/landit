// End-to-end check of the specialization flow in a real browser (Chromium via Playwright).
// Run: node tests/e2e-spec.mjs [field ...]     (needs data/careers-index.json; serves the repo on a local port)
// For each sample: open a dev-preview career result with that field on top, take the "Narrow it down" link,
// answer every question (first choice, or skip on odd steps), land on results, open the best-fit profile.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs")); }

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const index = JSON.parse(fs.readFileSync(path.join(root, "data/careers-index.json"), "utf8"));
const samples = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(index.fields).filter(f => !f.startsWith("new-")).slice(0, 3);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(root, u === "/" ? "index.html" : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port;
const browser = await chromium.launch();
let fails = 0;
for (const field of samples) {
  for (const width of [390, 1280]) {
    const pg = await browser.newPage({ viewport: { width, height: 900 } });
    const errs = [];
    let screened = false;
    pg.on("pageerror", e => errs.push(e.message));
    await pg.route("**/supabase.min.js", r => r.abort());
    await pg.route("**/sw.js", r => r.abort());
    const step = async (what, fn) => { try { await fn(); } catch (e) { fails++; console.log(`FAIL ${field} @${width}: ${what}: ${e.message.split("\n")[0]}`); throw e; } };
    try {
      await step("open result", () => pg.goto(`http://localhost:${port}/?devmode=on&skipQuiz=true&quiz=career&field=${field}#r-career`));
      await step("CTA visible", () => pg.locator(".sp-cta").first().waitFor({ timeout: 8000 }));
      await pg.locator(".sp-cta").first().click();
      // With more than one field on top, the first question is the field screen: one choice per field in play.
      await step("field screen first", async () => {
        await pg.locator(".spq .tile").first().waitFor({ timeout: 8000 });
        // Count fields from the session itself: some field titles contain commas ("Firefighting, EMT & police").
        const qid = await pg.locator(".spq").getAttribute("data-q");
        const nf = await pg.evaluate(() => S.spec.st.fields.length + (S.spec.st.adj || []).length), tiles = await pg.locator(".spq .tile").count();
        if (nf > 1 && (qid !== "screen.fields" || tiles < nf)) throw new Error(`first question ${qid}, ${tiles} choices for ${nf} fields`);
        if (nf === 1 && qid === "screen.fields") throw new Error("screen shown with one field");
        screened = qid === "screen.fields";
      });
      let n = 0;
      while (n < 13) {
        await pg.waitForTimeout(150);
        const h = await pg.evaluate(() => location.hash);
        if (h.startsWith("#spec-r")) break;
        await step(`question ${n + 1}`, () => pg.locator(".spq .tile").first().waitFor({ timeout: 8000 }));
        if (n % 3 === 2) await pg.locator(".sp-skip").click(); else await pg.locator(".spq .tile").nth(n % 2).click();
        n++;
      }
      await step("results page", () => pg.locator(".spr .sp-h").waitFor({ timeout: 8000 }));
      const name = await pg.locator(".spr .sp-h").textContent();
      const conf = await pg.locator(".sp-conf").textContent();
      const why = await pg.locator(".spr .sp-box .sp-ul li").count();
      const rows = await pg.locator(".sp-rank li").count();
      await step("score breakdown has rows", async () => { if (rows < 2) throw new Error(rows + " rows"); });
      if (width === 1280) await pg.screenshot({ path: path.join(root, `tests/out/spec-r-${field}.png`), fullPage: true });
      await pg.locator(".sp-go").click();
      await step("profile page", () => pg.locator(".spp .sp-box").first().waitFor({ timeout: 8000 }));
      const boxes = await pg.locator(".spp .sp-box").count();
      if (width === 390) await pg.screenshot({ path: path.join(root, `tests/out/spec-p-${field}-390.png`), fullPage: true });
      const overflow = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await step("no horizontal scroll", async () => { if (overflow > 1) throw new Error(`page is ${overflow}px too wide`); });
      // back to results, then back button through the quiz
      await pg.goBack(); await pg.locator(".spr").waitFor({ timeout: 8000 });
      await step("no page errors", async () => { if (errs.length) throw new Error(errs.join(" | ")); });
      console.log(`ok   ${field} @${width}: ${n} questions${screened ? " (field screen first)" : ""} -> "${name.trim()}" (${conf}), ${why} reasons, ${rows} ranked, ${boxes} profile sections`);
    } catch { /* already reported */ }
    await pg.close();
  }
}
await browser.close(); srv.close();
console.log(fails ? `${fails} failure(s)` : "all e2e checks passed");
process.exit(fails ? 1 : 0);
