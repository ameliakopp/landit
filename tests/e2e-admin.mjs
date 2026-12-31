// End-to-end check of the admin "Students" page (#dev-students) in a real browser.
// Run: node tests/e2e-admin.mjs        (screenshots go to tests/out)
//
// Sample students come from the app's own preview data (the ?skipQuiz=true links), then a fake Supabase
// serves them through admin_responses() the way supabase/admin.sql does, to a signed-in admin.
// Checks: 4 boxes (students, avg score, weakest area, top industry), one row per student, opening a student shows their
// answers in words, search, sort, CSV download, a non-admin sees no data, and no page errors.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = (await import("/opt/node22/lib/node_modules/playwright/index.mjs"))); }

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
let STUDENTS = [], ADMIN = true;
const srv = http.createServer((req, res) => {
  if (req.url.startsWith("/__rpc/")) {
    const n = req.url.slice(7);
    if (n === "admin_responses") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify(ADMIN ? { data: { students: STUDENTS, anon_finished: 3 }, error: null } : { data: null, error: { message: "not an admin", code: "42501" } }));
    }
    res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ data: null, error: null }));
  }
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const f = path.join(root, u === "/" ? "index.html" : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = srv.address().port;
fs.mkdirSync(path.join(root, "tests/out"), { recursive: true });
const stub = signedIn => `window.supabase={createClient:()=>{const q=()=>{const p=Promise.resolve({data:null,error:null});return new Proxy(()=>{},{get:(t,k)=>k==="then"?p.then.bind(p):k==="catch"?p.catch.bind(p):q,apply:()=>q()})};
  const user=${signedIn ? `{id:"00000000-0000-0000-0000-000000000001",email:"admin@example.com",user_metadata:{}}` : "null"};
  return {auth:{getSession:()=>Promise.resolve({data:{session:user?{user}:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>Promise.resolve({})},from:q,
    rpc:(n,a)=>fetch("/__rpc/"+n,{method:"POST",body:JSON.stringify(a||{})}).then(r=>r.json())}}};`;

let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails++; };
const browser = await chromium.launch();

// 1. sample students from the app's preview data
const ctx0 = await browser.newContext();
const p0 = await ctx0.newPage();
await p0.route("**/sw.js", r => r.abort());
await p0.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: stub(false) }));
const names = [["Maya Chen", "maya@nyu.edu"], ["Jordan Lee", "jordan@nyu.edu"], ["Sam Patel", "sam@nyu.edu"], ["Ava Brooks", "ava@nyu.edu"]];
for (let i = 1; i <= 3; i++) {
  await p0.goto(`http://localhost:${port}/?devmode=on&skipQuiz=true&quiz=career&result=${i}#r-career`);
  await p0.waitForTimeout(1500);
  const car = await p0.evaluate(() => ({ a: S.answers.career, r: S.results.career }));
  await p0.goto(`http://localhost:${port}/?devmode=on&skipQuiz=true&quiz=arch&result=${i}#r-arch`);
  await p0.waitForTimeout(1500);
  const st = await p0.evaluate(() => JSON.parse(JSON.stringify(S)));
  if (car.a) st.answers.career = car.a; if (car.r) st.results.career = car.r;
  st.journey = { t: ["A", "B", "C"][i - 1], done: { field: 1, role: 1, hire: 1 } };
  st.profile = Object.assign(st.profile || {}, { name: names[i - 1][0], first: names[i - 1][0].split(" ")[0], school: "New York University" });
  STUDENTS.push({ id: "id-" + i, email: names[i - 1][1], first_name: names[i - 1][0].split(" ")[0], created_at: "2026-12-0" + i + "T10:00:00Z", updated_at: "2026-12-1" + i + "T10:00:00Z", state: st });
}
// one student who stopped after Checkpoint 1
{ const st = JSON.parse(JSON.stringify(STUDENTS[0].state)); delete st.results.arch; delete st.answers.arch; st.journey = { t: "C", done: { field: 1 } }; st.profile.name = names[3][0];
  STUDENTS.push({ id: "id-4", email: names[3][1], first_name: "Ava", created_at: "2026-12-05T10:00:00Z", updated_at: "2026-12-20T10:00:00Z", state: st }); }
await ctx0.close();
check(STUDENTS.every(s => s.state && s.state.answers && s.state.answers.career), `built ${STUDENTS.length} sample students with career and hirable answers`);

// 2. the admin page
for (const width of [1280, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
  const pg = await ctx.newPage(), errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  await pg.route("**/sw.js", r => r.abort());
  await pg.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: stub(true) }));
  ADMIN = true;
  // the old dev page address now opens Student data; the dark dev bar is the menu
  await pg.goto(`http://localhost:${port}/?devmode=on#dev-careers`);
  await pg.waitForFunction(() => location.hash === "#dev-students", null, { timeout: 15000 });
  const bar = await pg.evaluate(() => [...document.querySelectorAll(".devbar a")].map(a => a.textContent.trim()).join("|"));
  check(bar === "Student data|All roles|Results|Quiz", `@${width}: dev bar is the 4 dev screens (${bar})`);
  await pg.locator(".adm-row").first().waitFor({ timeout: 15000 });
  const t = await pg.evaluate(() => [...document.querySelectorAll(".adm-tiles>div")].map(d => d.innerText.replace(/\s+/g, " ")));
  check(t.length === 4 && /Students 4/.test(t[0]) && /Avg hirable score \d+%/.test(t[1]) && /Weakest area (Networking|Application Strategy|Career Clarity|Resume & LinkedIn)/.test(t[2]) && /Top industry Marketing/.test(t[3]), `@${width}: 4 boxes (${t.join(" | ")})`);
  check(!(await pg.locator(".adm-ins, .adm-card").count()), `@${width}: no extra insights or charts`);
  check(await pg.locator(".adm-row").count() === 4, `@${width}: one row per student`);
  if (width === 1280) await pg.screenshot({ path: path.join(root, "tests/out/admin-1280.png"), fullPage: true });
  // open a student
  await pg.locator(".adm-row", { hasText: "Jordan Lee" }).locator(".adm-sum").click();
  const det = pg.locator(".adm-row.on .adm-det");
  await det.waitFor();
  const rows = await det.locator(".adm-ans tr").count(), th = await det.locator(".adm-ans th").allInnerTexts();
  check(rows >= 8 && th.some(x => /\?|\w{4,} \w{3,}/.test(x)) && !th.some(x => /^c_|^q_|^k_/.test(x)), `@${width}: opening a student shows ${rows} answers with the questions in words`);
  check(await det.locator(".adm-dims span").count() === 4, `@${width}: student's 4 area scores shown`);
  if (width === 390) await pg.screenshot({ path: path.join(root, "tests/out/admin-390-open.png"), fullPage: true });
  // search and sort
  await pg.fill("#adm-q", "sam");
  check(await pg.locator(".adm-row").count() === 1, `@${width}: search narrows to 1`);
  await pg.fill("#adm-q", "");
  await pg.selectOption("#adm-sort", "score");
  const sc = await pg.$$eval(".adm-sc b", L => L.map(b => parseInt(b.textContent)).filter(n => !isNaN(n)));
  check(sc.every((v, i) => !i || sc[i - 1] <= v), `@${width}: sort by lowest score (${sc.join(", ")})`);
  // CSV
  const [dl] = await Promise.all([pg.waitForEvent("download"), pg.locator('[data-act="admcsv"]').click()]);
  const csv = fs.readFileSync(await dl.path(), "utf8");
  const lines = csv.trim().split("\n");
  check(lines.length === 5 && /^\ufeff?Name,Email,School/.test(lines[0]) && /maya@nyu.edu/.test(csv), `@${width}: CSV has a header and 4 students (${dl.suggestedFilename()})`);
  check(!errs.length, `@${width}: no page errors ${errs.join(" | ")}`);
  // not an admin
  ADMIN = false;
  await pg.locator('[data-act="admreload"]').first().click();
  await pg.waitForFunction(() => /isn’t an admin/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
  check(/isn’t an admin/.test(await pg.locator("main").innerText()) && await pg.locator(".adm-row").count() === 0, `@${width}: a non-admin sees no student data`);
  await ctx.close();
}
await browser.close(); srv.close();
console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
