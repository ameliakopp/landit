// End-to-end check of the readiness quiz in a real browser (Chromium via Playwright), on both pathways.
// Run: node tests/e2e-readiness.mjs        (serves the repo on a local port; screenshots go to tests/out)
//
// Specific internship: pastes a made-up TikTok Shop Product Marketing posting (tests/fixtures) and checks that
//   - it reads as product marketing, not brand marketing
//   - the role, company and pay stay on screen for every later question
//   - the posting's own skills drive the fit questions, and the exploration-only questions never appear
//   - results use the new labels, have no click-through, and list skills shown / to develop
// Type of role: answers the exploration path and checks that none of the posting questions appear.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs")); }

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const JD = fs.readFileSync(path.join(root, "tests/fixtures/jd-product-marketing.txt"), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(root, u === "/" ? "index.html" : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port;
fs.mkdirSync(path.join(root, "tests/out"), { recursive: true });

const WHY = "I wrote the positioning and launch messaging for our campus app, because I led its go-to-market with a team of five and we grew to 2,000 users in one semester. I want to do that for TikTok Shop sellers.";
const PLANS = {
  spec: {
    c_g: "x", c_track: "job", c_self: 70, c_mode: "spec", c_link: "none", c_jd: JD,
    c_resfile: "none", c_covfile: "none", c_exp: "club", c_why: WHY,
    c_gap1: "school", c_lvl: "yes",
    c_whyco: "TikTok Shop is changing how small sellers reach buyers, and I want to help explain new seller tools, because I helped my aunt set up her shop and saw how confusing the features were.",
    c_team: "rough", c_news: "yes", c_visa: "no", c_locok: "yes",
    c_status: "not", c_route: "cold", c_more: "similar",
    c_insider: "find", c_rolechat: "no", c_ref2: "maybe", c_liup: "mostly",
  },
  type: {
    c_g: "x", c_track: "job", c_self: 60, c_mode: "type",
    c_line: "Brand marketing at a beauty company, because I ran our club’s Instagram and grew it 3x by testing what made people stop scrolling",
    c_sure: "pretty", c_recent: "1", c_line2: "skip",
    c_resfile: "none", c_exp: "club", c_why: WHY.replace("TikTok Shop sellers", "a beauty brand"),
    c_src: "read", c_cos3: "Glossier, Rare Beauty, Fenty Beauty",
    c_cowhy: "Glossier built its brand from customer feedback, which is how I ran our club account, and Rare Beauty’s mental health mission matters to me personally.",
    c_open: "early", c_visa: "no", c_pay: "1",
    c_apps: "1", c_reply: "0", c_how: "cold", c_month: "narrow", c_liup: "yes",
  },
};
const SPEC_ONLY = ["q_fit", "q_appspec", "q_netspec"], TYPE_ONLY = ["q_real", "q_apps", "q_net"];

const browser = await chromium.launch();
let fails = 0;
const check = (ok, what) => { if (!ok) { fails++; console.log("FAIL " + what); } else console.log("ok   " + what); };

async function scanParts(pg) {
  return pg.evaluate(() => [...document.querySelectorAll(".qz-r .part")].map(p => {
    const el = p.querySelector("[data-pid]"), lab = (p.querySelector(".plabel") || {}).textContent || "";
    if (!el) return null;
    const kind = el.matches("input[type=range]") ? "slider" : el.matches("input[type=file]") ? "file" : el.matches("input.qlink") ? "url" : el.matches(".tile") ? el.dataset.act : "text";
    return { pid: el.dataset.pid, kind, lab, pressed: !!p.querySelector('.tile[aria-pressed="true"]') };
  }).filter(Boolean));
}

async function runPath(name, width) {
  const plan = PLANS[name];
  const pg = await browser.newPage({ viewport: { width, height: 900 } });
  const errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  await pg.route("**/supabase.min.js", r => r.abort());
  await pg.route("**/sw.js", r => r.abort());
  await pg.goto(`http://localhost:${port}/#q-arch`);
  await pg.locator(".qz-body").waitFor({ timeout: 8000 });
  const screens = [], titles = [], chips = [];
  let jobCard = null, jobType = null;
  for (let s = 0; s < 20; s++) {
    const q = await pg.locator(".qz-body").getAttribute("data-q");
    screens.push(q);
    if (process.env.DEBUG) console.log("  screen", q);
    titles.push((await pg.locator(".qq").textContent()).trim());
    const chip = await pg.locator(".jobchip").count() ? (await pg.locator(".jobchip").textContent()).trim() : null;
    chips.push([q, chip]);
    const done = new Set();
    for (let round = 0; round < 60; round++) {
      if ((await pg.locator(".qz-body").getAttribute("data-q").catch(() => null)) !== q) break;
      const parts = await scanParts(pg);
      const p = parts.find(x => !done.has(x.pid));
      // one thing at a time: when this step is answered, Next shows the next one
      if (!p) { const st = pg.locator('button.go[data-act="qstep"]'); if (await st.count() && await st.isEnabled()) { await st.click(); await pg.waitForTimeout(300); continue; } break; }
      done.add(p.pid);
      if (p.pid === "c_jobtype" && !jobType) {
        const jt = pg.locator(".tile[data-pid=c_jobtype]");
        jobType = { label: (await pg.locator(".part", { has: jt.first() }).locator(".plabel").textContent()).trim(),
          picked: ((await pg.locator('.tile[data-pid=c_jobtype][aria-pressed="true"]').textContent().catch(() => "")) || "").trim() };
      }
      if (process.env.DEBUG) console.log("    part", p.pid, p.kind);
      const v = plan[p.pid];
      if (v === "skip" || (v === undefined && /optional/i.test(p.lab))) continue;
      if (p.kind === "one") {
        if (v === undefined && p.pressed) continue; // already chosen for us (e.g. the role type we read)
        const sel = v !== undefined ? `.tile[data-pid="${p.pid}"][data-v="${v}"]` : `.tile[data-pid="${p.pid}"]`;
        await pg.locator(sel).first().click();
      } else if (p.kind === "many") {
        const vals = Array.isArray(v) ? v : null;
        if (vals) for (const x of vals) await pg.locator(`.tile[data-pid="${p.pid}"][data-v="${x}"]`).click();
        else {
          const all = await pg.locator(`.tile[data-pid="${p.pid}"]`).evaluateAll(b => b.map(x => x.dataset.v));
          for (const x of all.filter(x => !/^(none|idk|unsure)$/.test(x)).slice(0, 2)) await pg.locator(`.tile[data-pid="${p.pid}"][data-v="${x}"]`).click();
        }
      } else if (p.kind === "slider") {
        await pg.locator("input[data-slider]").evaluate((el, val) => { el.value = val; el.dispatchEvent(new Event("input", { bubbles: true })); }, String(v ?? 60));
      } else if (p.kind === "file") {
        await pg.locator(`.tile[data-pid="${p.pid}"][data-v="none"]`).click();
      } else if (p.kind === "url") {
        if (v === "none") await pg.locator(`.tile[data-pid="${p.pid}"][data-v="none"]`).click();
        else await pg.locator(`[data-pid="${p.pid}"]`).first().fill(String(v));
      } else {
        await pg.locator(`[data-pid="${p.pid}"]`).first().fill(String(v ?? "I organized a 200-person career night for my club, which meant planning the budget, booking speakers and running the sign-ups."));
        if (p.pid === "c_jd") {
          await pg.locator(".jobcard:not(.paste)").waitFor({ timeout: 8000 });
          jobCard = (await pg.locator(".jobcard").textContent()).replace(/\s+/g, " ").trim();
          await pg.waitForTimeout(200);
          if (width === 1280) await pg.screenshot({ path: path.join(root, `tests/out/readiness-${name}-posting.png`), fullPage: true });
        }
        await pg.waitForTimeout(900); // the next part appears 700ms after typing stops
      }
      await pg.waitForTimeout(250);
    }
    if (await pg.locator(".dpop").count()) { fails++; console.log(`FAIL ${name}@${width}: depth check on ${q}: ${await pg.locator(".dpop").first().textContent()}`); break; }
    const go = pg.locator("button.go");
    await go.waitFor({ timeout: 5000 });
    if (await go.isDisabled()) { fails++; console.log(`FAIL ${name}@${width}: Next is disabled on ${q} (${JSON.stringify(await scanParts(pg))})`); break; }
    if (name === "spec" && width === 1280 && ["q_fit", "q_appspec", "q_netspec", "q_why"].includes(q)) await pg.screenshot({ path: path.join(root, `tests/out/readiness-spec-${q}.png`), fullPage: true });
    const last = /truth/i.test(await go.textContent());
    await go.click();
    if (last) break;
    await pg.waitForTimeout(250);
  }
  await pg.waitForFunction(() => location.hash === "#r-arch", null, { timeout: 30000 }).catch(() => {});
  const atResult = await pg.evaluate(() => location.hash);
  const tag = `${name} @${width}`;
  check(atResult === "#r-arch", `${tag}: quiz finishes on the score page (${atResult}) after ${screens.length} screens: ${screens.join(" → ")}`);
  const head = atResult === "#r-arch" ? (await pg.locator("h1").first().textContent()).trim() : "";
  const score = await pg.evaluate(() => { try { return readiness(S.answers.arch).score; } catch (e) { return null; } });
  check(score === 100 || !/^Ready to apply/.test(head), `${tag}: headline "${head}" at ${score}% (Ready to apply only at 100%)`);
  check(await pg.locator(".rd-note").count() > 0, `${tag}: score page says it doesn't predict hiring`);
  if (width === 1280) await pg.screenshot({ path: path.join(root, `tests/out/readiness-${name}-score.png`), fullPage: true });
  await pg.goto(`http://localhost:${port}/#why`);
  await pg.locator(".asys").waitFor({ timeout: 8000 }).catch(() => {});
  const txt = async sel => (await pg.locator(sel).count()) ? (await pg.locator(sel).first().textContent()).replace(/\s+/g, " ") : "";
  const sum = ((await txt(".asys")) + " " + (await txt(".rtabs"))).trim();
  check(!!sum, `${tag}: results overview renders`);
  // the plan: 4 columns, names match, 0-3 tasks each, ticking one strikes it through and counts up (scores move only on Recalibrate)
  const tiles = (await pg.locator(".plc-top b").allTextContents()).map(s => s.trim());
  check(JSON.stringify(tiles) === JSON.stringify(["Application Strategy", "Career Clarity", "Resume & LinkedIn", "Networking"]), `${tag}: the 4 areas use the plan's names (${tiles.join(", ")})`);
  const per = await pg.locator(".plc").evaluateAll(cs => cs.map(c => c.querySelectorAll(".plc-ck").length));
  check(per.every(n => n <= 3) && per.some(n => n > 0), `${tag}: each column has 0 to 3 tasks (${per})`);
  const nFix = per.reduce((a, b) => a + b, 0);
  if (nFix) {
    await pg.evaluate(() => document.querySelectorAll(".plc-tg").forEach(b => { if (getComputedStyle(b).display !== "none" && b.getAttribute("aria-expanded") !== "true") b.click(); }));
    const hd0 = await pg.locator("#plan .sech").textContent();
    await pg.locator(".plc-ck").first().click(); await pg.waitForTimeout(300);
    const hd1 = await pg.locator("#plan .sech").textContent();
    check(/· 1 of \d+ done/.test(hd1) && /· 0 of/.test(hd0) && (await pg.locator(".plc-l li.done").count()) === 1, `${tag}: ticking a task counts up ("${hd1.trim()}")`);
    await pg.locator(".plc-ck").first().click(); await pg.waitForTimeout(300);
    check((await pg.locator(".plc-l li.done").count()) === 0, `${tag}: unticking puts it back`);
  }
  check(await pg.locator('main a[href^="#area-"]').count() === 0, `${tag}: results have no click-through into areas`);
  check(!/See how to fix it/.test(await pg.locator("main").textContent()), `${tag}: no "See how to fix it" links`);
  check(!/Strengths|Areas to improve|Do these next/.test(sum), `${tag}: results are a short summary`);
  const label = (await pg.locator(".ns-you").textContent().catch(() => "")).trim();
  check(["You’re developing your foundation.", "You’re building your fit.", "You’re a strong candidate.", "You’re almost ready.", "You’re ready to apply."].includes(label), `${tag}: line under the name "${label}"`);
  check(await pg.locator(".ns-tag").count() === 1, `${tag}: role tag under the score`);
  check(await pg.locator(".asys").count() === 1 && await pg.locator(".rtabs").count() === 1, `${tag}: plan and results on one page`);
  await pg.waitForTimeout(900); // let the fade-in finish before the screenshot
  if (width === 1280) await pg.screenshot({ path: path.join(root, `tests/out/readiness-${name}-results.png`), fullPage: true });
  if (width === 390) {
    const overflow = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 1, `${tag}: results fit a phone screen (overflow ${overflow}px)`);
  }

  if (name === "spec") {
    check(!!jobCard && /Product Marketing Manager Intern/.test(jobCard) && /TikTok/.test(jobCard) && /\$45–\$50\/hr/.test(jobCard) && /Los Angeles, CA/.test(jobCard),
      `${tag}: posting card shows title, company, location and pay (${(jobCard || "").slice(0, 120)}…)`);
    check(!!jobCard && /go-to-market/i.test(jobCard), `${tag}: posting card lists responsibilities`);
    check(!!jobType && /product marketing/i.test(jobType.label) && !/brand/i.test(jobType.label) && /^Product marketing/.test(jobType.picked),
      `${tag}: classified as product marketing, not brand (${jobType && jobType.label} / picked ${jobType && jobType.picked})`);
    const after = chips.slice(screens.indexOf("q_target") + 1);
    check(after.length > 5 && after.every(([, c]) => c && /Product Marketing Manager Intern/.test(c) && /TikTok/.test(c) && /\$45–\$50\/hr/.test(c)),
      `${tag}: role, company and pay shown on all ${after.length} later screens`);
    check(!titles.some(t => /brand marketing/i.test(t)), `${tag}: no question mentions brand marketing`);
    check(SPEC_ONLY.every(q => screens.includes(q)) && !TYPE_ONLY.some(q => screens.includes(q)), `${tag}: only specific-role questions (no exploration screens)`);
    check(titles.some(t => /strong fit for Product Marketing Manager Intern at TikTok/.test(t)), `${tag}: "why" question names the role and company`);
    check(/More on Product Marketing Manager Intern at TikTok/.test(sum), `${tag}: results are for this posting`);
    for (const h of ["Your plan", "Skills you show", "Skills to develop", "Missing qualifications"]) check(sum.includes(h), `${tag}: results show ${h}`);
    check(/Positioning and messaging|Go-to-market/i.test(sum), `${tag}: results use the posting's own skills`);
    check(/Pay\b.*\$45–\$50\/hr|\$45–\$50\/hr/.test(await pg.evaluate(() => JSON.stringify(learned(S.answers.arch)))), `${tag}: pay kept in what we learned`);
  } else {
    check(chips.every(([, c]) => !c), `${tag}: no posting chip on the type-of-role path`);
    check(TYPE_ONLY.every(q => screens.includes(q)) && !SPEC_ONLY.some(q => screens.includes(q)), `${tag}: only exploration questions (no posting screens)`);
    check(!/Skills you show|Missing qualifications/.test(sum), `${tag}: no posting sections in results`);
  }
  check(screens[0] === "q_up" && (!screens.includes("q_li") || titles[screens.indexOf("q_li")] === "Is your LinkedIn profile up to date?"), `${tag}: LinkedIn is asked up front, once`);
  check(!errs.length, `${tag}: no page errors${errs.length ? ": " + errs.join(" | ") : ""}`);
  await pg.close();
}

const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
for (const name of ["spec", "type"]) for (const width of [1280, 390]) {
  if (ONLY && !ONLY.includes(`${name}@${width}`)) continue;
  try { await runPath(name, width); } catch (e) { fails++; console.log(`FAIL ${name} @${width}: ${e.message.split("\n")[0]}`); }
}
await browser.close(); srv.close();
console.log(fails ? `${fails} failure(s)` : "all readiness e2e checks passed");
process.exit(fails ? 1 : 0);
