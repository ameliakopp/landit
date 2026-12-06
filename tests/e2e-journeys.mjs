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
  c_sure: "pretty", c_targets: "one", c_line2: "skip", c_line3: "skip", c_resfile: "none", c_lishot: "none", c_exp: "club", c_why: WHY,
  c_src: "read", c_cos3: "Glossier, Rare Beauty, Fenty Beauty", c_open: "early", c_visa: "no", c_pay: "1", c_city: ["nyc", "remote"], c_when: "summer",
  c_apps: "1", c_reply: "0", c_how: "cold", c_month: "narrow", c_people: "1", c_chat: "once", c_ref: "maybe", c_liup: "yes",
  c_kgood: "Turning messy survey data into a clear story", dream: "skip", qnot: "skip",
};
// questions about the same thing: at most one id from each group may be asked in a whole journey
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
  const pg = await browser.newPage({ viewport: { width, height: 900 } });
  const errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  await pg.route("**/supabase.min.js", r => r.fulfill({ contentType: "text/javascript", body: SB_STUB }));
  await pg.route("**/sw.js", r => r.abort());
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
    const chip = await pg.evaluate(() => ((document.querySelector(".qp-n b") || document.querySelector(".chipc")) || {}).textContent || "");
    chips.push([q, chip.trim()]);
    if (!heads[q]) heads[q] = (await pg.evaluate(() => ((document.querySelector(".qq,.cpx h1") || {}).textContent || "").trim()));
    if (await pg.locator(".cpx").count()) {
      if (width === 390) await pg.screenshot({ path: path.join(root, `tests/out/journey-${type}-${q}.png`) });
      heads[q + ":kick"] = (await pg.locator(".crs-kick").textContent()).trim();
      await pg.locator(".cp-foot button.go").click();
      await pg.waitForTimeout(400);
      continue;
    }
    const done = new Set();
    for (let round = 0; round < 40; round++) {
      if ((await pg.evaluate(() => (document.querySelector(".qz-body") || {}).dataset?.q || null)) !== q) break;
      const parts = await scan(pg);
      const p = parts.find(x => !done.has(x.pid));
      if (!p) break;
      done.add(p.pid);
      const v = ANS[p.pid];
      const fresh = !(p.pressed || p.filled || (p.pairs && p.pairs.every(x => x.done)) || (p.rate && p.rate.every(x => x.done)));
      if (fresh && p.kind !== "top" && p.kind !== "rate") asked.push(p.pid);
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
      await pg.waitForTimeout(200);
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
    check(/Your fit/.test(heads["k_cp1:kick"] || ""), `${tag}: checkpoint 2 checks the role they picked ("${heads["k_cp1:kick"]}" / "${heads.k_cp1}")`);
    check(st.pick === "brand", `${tag}: their target field carried into the career diagnostic (${st.pick})`);
    check(/consumer insights|fits/i.test(heads.k_cp2 || ""), `${tag}: checkpoint 3 is built around their role ("${heads.k_cp2}")`);
  }
  if (width === 1280) await pg.screenshot({ path: path.join(root, `tests/out/journey-${type}-results.png`), fullPage: false });
  if (width === 390) await share(pg, type, errs);
  check(!errs.length, `${tag}: no page errors${errs.length ? " (" + errs.slice(0, 3).join(" | ") + ")" : ""}`);
  await pg.close();
}

// the Share button on the results, the share sheet, and the invite link opened by a friend in another browser
async function share(pg, type, errs) {
  const tag = `${type} share`;
  await pg.evaluate(() => { S.profile = S.profile || {}; S.profile.first = "Maya"; save(); render(); });
  const btn = pg.locator('[data-act="share"]').first();
  if (await btn.count()) { await btn.scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(root, `tests/out/share-${type}-button.png`) }); }
  check(await btn.count() > 0, `${tag}: Share button on the results`);
  if (!await btn.count()) return;
  await btn.click();
  const shown = await pg.waitForFunction(() => document.querySelectorAll(".shr [data-shimg]").length === 3 && UI.share && UI.share.blob, null, { timeout: 15000 }).then(() => true, () => false);
  check(shown, `${tag}: cards appear in the sheet without tapping anything`);
  const st = await pg.evaluate(() => { const s = UI.share, size = u => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.src = u; });
    return Promise.all([size(s.img.story), size(s.img.square)]).then(([a, b]) => ({ story: a, square: b, role: s.d.role, stats: s.d.stats.map(x => x.l + " " + x.v), qr: !!s.qr, blob: !!s.blob, name: s.name, txt: document.querySelector(".shr").textContent })); });
  check(st.story.join("x") === "1080x1920" && st.square.join("x") === "1080x1080", `${tag}: preview in both sizes (${st.story.join("x")}, ${st.square.join("x")})`);
  check(!!st.role && st.stats.length >= 2 && st.qr, `${tag}: card shows the role, 2-3 stats and a QR code ("${st.role}" · ${st.stats.join(" · ")})`);
  check(st.name === false && !/@/.test(st.txt), `${tag}: no name or email on the card unless they add it`);
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: path.join(root, `tests/out/share-${type}-sheet.png`) });
  const save = async (fmt, th) => { const u = await pg.evaluate(() => UI.share.img[UI.share.fmt]); fs.writeFileSync(path.join(root, `tests/out/share-${type}-${fmt}-${th}.png`), Buffer.from(u.split(",")[1], "base64")); };
  await save("story", 0);
  // swipe-free color change, hide a stat, add the first name, switch to square
  await pg.locator('.shr-nav.r').click(); await pg.waitForTimeout(150);
  const th = await pg.evaluate(() => UI.share.th);
  check(th === 1, `${tag}: arrows change the color (${th})`);
  await pg.locator('.shr-tog [data-k="hire"]').click(); await pg.waitForTimeout(150);
  check(await pg.evaluate(() => UI.share.on.hire === false && !!UI.share.img.story), `${tag}: a stat can be hidden`);
  await pg.locator('.shr-tog [data-k="name"]').click(); await pg.waitForTimeout(150);
  check(await pg.evaluate(() => UI.share.name === true), `${tag}: first name can be added`);
  await save("story", 1);
  await pg.locator('.shr-fmt [data-f="square"]').click();
  await pg.waitForFunction(() => UI.share.fmt === "square" && UI.share.blob, null, { timeout: 5000 }).catch(() => {});
  await save("square", 1);
  await pg.locator('.shr-dots button').nth(2).click(); await pg.waitForTimeout(200); await save("square", 2);
  const [dl] = await Promise.all([pg.waitForEvent("download", { timeout: 5000 }).catch(() => null), pg.locator('[data-act="shdl"]').click()]);
  check(!!dl && /hirable-square\.png/.test(dl.suggestedFilename()), `${tag}: Download image (${dl && dl.suggestedFilename()})`);
  await pg.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await pg.locator('[data-act="shcopy"]').click(); await pg.waitForTimeout(300);
  const url = await pg.evaluate(() => inviteUrl()), clip = await pg.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check(clip === url && /\?i=[a-z0-9]{8}$/.test(url), `${tag}: Copy invite link (${clip})`);
  // Share: the phone's share sheet gets the image file
  await pg.evaluate(() => { window.__shared = null; navigator.canShare = () => true; navigator.share = d => { window.__shared = { files: (d.files || []).map(f => f.name + ":" + f.type), text: d.text }; return Promise.resolve(); }; });
  await pg.locator('[data-act="shshare"]').click(); await pg.waitForTimeout(200);
  const sh = await pg.evaluate(() => window.__shared);
  check(sh && sh.files[0] === "hirable-square.png:image/png" && sh.text.includes(url), `${tag}: Share sends the image to the share sheet (${JSON.stringify(sh)})`);
  await pg.locator('[data-act="shclose"]').click();
  await pg.evaluate(() => { window.__shared = null; });
  await pg.locator('[data-act="sendf"]').click(); await pg.waitForTimeout(200);
  const sf = await pg.evaluate(() => window.__shared);
  check(sf && !sf.files.length && sf.text && /\?i=/.test(await pg.evaluate(() => inviteUrl())), `${tag}: Send the quiz to a friend shares just the link`);
  check(await pg.locator(".shr").count() === 0, `${tag}: sheet closes`);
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

const want = process.argv.slice(2).filter(x => /^[ABC]$/.test(x));
const widths = process.env.W ? [+process.env.W] : [390, 1280];
for (const t of want.length ? want : ["A", "B", "C"]) for (const w of widths) await run(t, w);
if (!want.length) await locked();
await browser.close();
srv.close();
console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
