/* Hirable job posting engine: read a posting's text, pull out what the employer wants, classify the role,
   and compare it with what the student has shown. Pure functions (no DOM), used by index.html (window.JobEngine)
   and by tests (require). No AI service: this is rule-based text analysis, written to use the posting's
   responsibilities and requirements, not just its title. */
(function (root) {
  "use strict";
  const norm = s => String(s == null ? "" : s).replace(/\r/g, "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/ /g, " ");

  /* ---------- skills and tools employers ask for ---------- */
  // [id, label, pattern]. Patterns are matched against the posting AND the student's own words, so the same
  // vocabulary decides both "they want it" and "you showed it".
  const LEX = [
    ["gtm", "Go-to-market planning", /go[- ]to[- ]market|\bgtm\b/i],
    ["positioning", "Positioning and messaging", /\bpositioning\b|\bmessaging\b|value prop/i],
    ["launch", "Product launches", /\b(product |feature )?launch(es|ing|ed)?\b/i],
    ["enable", "Sales enablement", /sales enablement|enabl(e|ing) (the )?sales|sales (collateral|materials|decks?|teams?)|battle ?cards?/i],
    ["compete", "Competitive analysis", /competitive (analysis|intelligence|landscape|research)|competitor/i],
    ["mres", "Market and customer research", /market research|customer research|consumer research|focus groups?|survey(s|ing)?\b/i],
    ["insight", "Customer insights", /(customer|consumer|audience) insights?|voice of (the )?customer/i],
    ["brand", "Brand strategy", /brand (strategy|identity|equity|guidelines|voice|awareness|architecture|building)/i],
    ["campaign", "Campaign planning", /\bcampaigns?\b/i],
    ["content", "Content creation", /content (creation|strategy|calendar|production)|creat(e|ing) (engaging )?content|short[- ]form/i],
    ["copy", "Copywriting", /copywrit|\bcopy\b|write (clear|compelling|engaging)/i],
    ["social", "Social media", /social media|tiktok|instagram|social (platforms|channels|content)/i],
    ["creator", "Creator and influencer work", /influencer|creators?\b/i],
    ["seo", "SEO / SEM", /\bseo\b|\bsem\b|search engine/i],
    ["paid", "Paid media", /paid (media|social|search|ads)|performance marketing|media buy|ad campaigns|google ads|meta ads/i],
    ["lifecycle", "Email and lifecycle marketing", /email marketing|lifecycle|retention marketing|\bcrm (campaigns|marketing)/i],
    ["events", "Event planning", /event (planning|logistics|management)|plan(ning)? events|trade ?shows?/i],
    ["pr", "PR and media relations", /public relations|\bpress\b|media relations|press releases?/i],
    ["story", "Storytelling", /storytelling|narratives?\b|tell (a |the )?story/i],
    ["abtest", "A/B testing and experiments", /a\/b test|experiment(s|ation)\b|split test/i],
    ["mkt_an", "Marketing analytics", /marketing analytics|campaign performance|attribution|\broi\b|\broas\b|funnel/i],
    ["pricing", "Pricing", /\bpricing\b/i],
    ["data", "Data analysis", /data analysis|analy[sz](e|ing) data|data[- ]driven|analytical skills|metrics|kpis?\b|dashboards?/i],
    ["excel", "Excel / spreadsheets", /\bexcel\b|spreadsheets?|google sheets/i],
    ["sql", "SQL", /\bsql\b/i],
    ["python", "Python", /\bpython\b/i],
    ["r", "R", /\bR\b(?![&+])(?:,| and| or| programming|\))/],
    ["tableau", "Tableau / Looker / Power BI", /tableau|looker|power ?bi/i],
    ["ga", "Web analytics", /google analytics|\bga4\b|amplitude|mixpanel/i],
    ["stats", "Statistics", /statistic|regression|hypothesis test/i],
    ["ml", "Machine learning", /machine learning|\bml\b|deep learning|\bllms?\b|pytorch|tensorflow/i],
    ["code", "Programming", /\b(java|javascript|typescript|c\+\+|golang|ruby|swift|kotlin)\b|software development|coding/i],
    ["web", "Front-end web", /\breact\b|front[- ]end|html|css/i],
    ["cloud", "Cloud (AWS, GCP, Azure)", /\baws\b|\bgcp\b|azure|cloud infrastructure/i],
    ["git", "Git / version control", /\bgit\b|github|version control/i],
    ["figma", "Figma", /figma/i],
    ["adobe", "Adobe Creative Suite", /adobe|photoshop|illustrator|indesign|premiere|after effects|lightroom/i],
    ["canva", "Canva", /\bcanva\b/i],
    ["proto", "Wireframes and prototypes", /wirefram|prototyp/i],
    ["video", "Video editing", /video (editing|production)|capcut|final cut|edit(ing)? videos?/i],
    ["ux", "User research", /user research|usability|user interviews|interview(s|ing)? (users|customers)/i],
    ["product", "Product sense", /product (strategy|roadmap|requirements|specs?)|\bprds?\b|roadmap/i],
    ["pm", "Project management", /project management|manag(e|ing) (multiple )?projects|timelines|deadlines|project plans?/i],
    ["xfn", "Cross-functional collaboration", /cross[- ]functional|partner(ing)? (closely )?with|work(ing)? closely with|collaborat/i],
    ["stake", "Stakeholder management", /stakeholders?/i],
    ["present", "Presentations", /presentations?|slide ?decks?|\bdecks?\b|powerpoint|google slides|keynote|present (to|findings|insights)/i],
    ["comm", "Written and verbal communication", /communication skills|written and verbal|verbal and written|strong (writer|communicator)/i],
    ["write", "Writing", /\bwriting\b|\bwrite\b|written/i],
    ["fin", "Financial modeling", /financial model|valuation|\bdcf\b|\blbo\b/i],
    ["acct", "Accounting", /\bgaap\b|accounting|reconcil|journal entries|audit/i],
    ["sales", "Sales and prospecting", /prospect(ing)?\b|pipeline|quota|cold (call|outreach|email)|lead generation|close deals/i],
    ["crm", "CRM tools", /salesforce|hubspot|\bcrm\b/i],
    ["cs", "Customer service", /customer service|client service|guest (experience|service)|customer support/i],
    ["negot", "Negotiation", /negotiat/i],
    ["research", "Research", /\bresearch\b/i],
    ["problem", "Problem solving", /problem[- ]solving|solve (complex |ambiguous )?problems/i],
    ["detail", "Attention to detail", /attention to detail|detail[- ]oriented/i],
    ["lead", "Leadership", /\bleadership\b|\blead (a |the )?(team|project|initiative)|mentor/i],
    ["org", "Organization", /\borganized\b|organizational skills/i],
    ["ambig", "Comfort with ambiguity", /ambiguity|ambiguous|fast[- ]paced/i],
    ["recruit", "Recruiting", /sourcing candidates|recruit(ing|ment)|talent acquisition/i],
    ["legal", "Legal research", /legal research|case law|westlaw|lexis/i],
    ["comply", "Compliance", /compliance|regulator/i],
    ["teach", "Teaching", /lesson plan|curriculum|tutor|classroom/i],
    ["patient", "Patient care", /patient care|clinical|\bemr\b|\behr\b/i],
    ["lab", "Lab techniques", /\bpcr\b|cell culture|assay|wet lab|pipett/i],
    ["cad", "CAD", /\bcad\b|solidworks|autocad|revit|fusion 360/i],
    ["policy", "Policy analysis", /policy (analysis|research|memo)|legislat/i],
    ["lang", "A second language", /bilingual|fluen(t|cy) in|mandarin|spanish|french|korean|japanese/i],
  ];
  const LEX_BY = Object.fromEntries(LEX.map(x => [x[0], x]));

  /* ---------- 1. parse a posting ---------- */
  const HEAD = [
    ["resp", /^(what you('| wi)ll (do|be doing|work on|own)|responsibilities|key responsibilities|your role|the role|in this role|about the role|role overview|day[- ]to[- ]day|job duties|duties|you will\b|your impact|what the job involves|the opportunity|job description)/i],
    ["pref", /^(preferred|nice[- ]to[- ]have|bonus|pluses|it('s| is) a plus|additional qualifications)/i],
    ["req", /^(qualifications|minimum qualifications|basic qualifications|requirements|what you('| wi)ll need|what we('| a)re looking for|who you are|you have\b|you('| wi)ll bring|what you bring|must[- ]haves?|about you|skills|ideal candidate)/i],
    ["pay", /^(compensation|salary|pay( range)?|base pay|benefits|perks|what we offer)/i],
    ["about", /^(about (us|the team|the company|[A-Z][\w&.' -]{1,30})|who we are|our mission|company overview)/i],
    ["eeo", /^(equal (employment )?opportunity|eeo|we are an equal|accommodation)/i],
  ];
  const ROLE_NOUN = /\b(intern(ship)?|co-?op|analyst|associate|coordinator|specialist|manager|engineer|designer|developer|scientist|strategist|assistant|representative|consultant|researcher|writer|editor|producer|planner|administrator|technician|apprentice|fellow|lead|director|marketer|recruiter|accountant|buyer|merchandiser|teacher|nurse|officer)\b/i;
  const VERB_START = /^(develop|lead|own|partner|create|analy[sz]e|support|manage|drive|build|write|work|collaborate|help|plan|execute|design|conduct|research|coordinate|track|define|launch|craft|deliver|identify|monitor|report|prepare|assist|present|shape|run|test|maintain)/i;
  const SOFT = new Set(["comm", "ambig", "org", "detail", "problem", "lead", "xfn", "stake"]);
  const QUAL_HINT = /\b(experience|degree|bachelor|master|pursuing|enrolled|proficien|familiar|knowledge of|ability to|skills?|years?|graduat|gpa|major)\b/i;
  const stripBullet = l => l.replace(/^\s*([-*•·▪●–—>]|\d+[.)])\s*/, "").trim();

  function parsePay(t) {
    const re = /\$\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([kK])?\s*(?:-|–|—|to)\s*\$?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([kK])?(?:\s*USD)?\s*(?:\/|per|an|a)?\s*(hour|hr|hourly|year|yr|annual(ly)?|month)?/i;
    const m = t.match(re);
    if (m) {
      const n = (v, k) => parseFloat(v.replace(/,/g, "")) * (k ? 1000 : 1);
      let lo = n(m[1], m[2]), hi = n(m[3], m[4] || m[2]);
      if (lo > hi) [lo, hi] = [hi, lo];
      const unitW = (m[5] || "").toLowerCase(), near = t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60).toLowerCase();
      const unit = /hour|hr/.test(unitW) || (!unitW && /hour|hourly|\/hr/.test(near)) || hi < 400 ? "hour" : /month/.test(unitW) ? "month" : "year";
      if (lo > 0 && hi > 0) return { lo, hi, unit, text: m[0].trim() };
    }
    const one = t.match(/\$\s?(\d+(?:\.\d+)?)\s*(?:\/|per|an)\s*(hour|hr)\b/i);
    if (one) return { lo: +one[1], hi: +one[1], unit: "hour", text: one[0].trim() };
    return null;
  }

  // text: the posting as plain text. meta: {title, company, location, pay, url, source} when an API gave them.
  function parse(text, meta) {
    meta = meta || {};
    const raw = norm(text);
    const lines = raw.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
    const sec = { intro: [], resp: [], req: [], pref: [], pay: [], about: [], eeo: [] };
    let cur = "intro";
    for (const l0 of lines) {
      const l = stripBullet(l0), short = l.length < 70 && !/[.;]$/.test(l);
      const h = short && HEAD.find(([, re]) => re.test(l.replace(/[:\-]+$/, "")));
      if (h) { cur = h[0]; const rest = l.replace(/^[^:]{2,60}:\s*/, ""); if (rest !== l && rest.length > 20) sec[cur].push(rest); continue; }
      sec[cur].push(l);
    }
    // Postings without headings: sort sentences by what they look like.
    if (!sec.resp.length && !sec.req.length) {
      const pool = sec.intro.flatMap(l => l.length > 220 ? l.split(/(?<=[.;])\s+/) : [l]);
      sec.intro = [];
      pool.forEach(l => (VERB_START.test(l) ? sec.resp : QUAL_HINT.test(l) && l.length < 220 ? sec.req : sec.intro).push(l));
    }
    const all = lines.join("\n");
    // Title: API > a "title:" line > the first short line that names a role.
    let title = meta.title || "";
    if (!title) { const m = all.match(/^(?:job )?title\s*[:\-]\s*(.+)$/im); if (m) title = m[1].trim(); }
    if (!title) title = (lines.slice(0, 8).find(l => l.length < 90 && ROLE_NOUN.test(l) && !/^(about|we|our|the|you|join)\b/i.test(l)) || "").trim();
    title = title.replace(/\s*[-|–—]\s*(remote|hybrid|on-?site|[A-Z][a-z]+,\s*[A-Z]{2}).*$/, "").replace(/\s+/g, " ").trim();
    // Company: API > "About <Company>" heading > "<Company> is a/an/the ..." near the top > "at <Company>" in the title line.
    let company = meta.company || "";
    if (!company) { const m = all.match(/^(?:About|ABOUT) ([A-Z][\w&.'-]*(?: [A-Z][\w&.'-]*){0,3})\s*:?\s*$/m); if (m && !/^(us|the team|the role|you|this role|the company|the job|the opportunity)$/i.test(m[1])) company = m[1].trim(); }
    if (!company) { const m = lines.slice(0, 25).join(" ").match(/\b([A-Z][\w&.'-]+(?: [A-Z][\w&.'-]+){0,2}) (?:is|are) (?:a|an|the|on a mission|building|the world)/); if (m && !/^(The|This|We|Our|You|It|Who|What|About)\b/.test(m[1])) company = m[1]; }
    if (!company) { const m = (lines[0] || "").match(/\bat ([A-Z][\w&.' -]{1,30})$/); if (m) company = m[1]; }
    const lc = all.toLowerCase();
    // Experience level.
    let years = 0;
    [...(sec.req.join("\n") || all).matchAll(/(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*)?\+?\s*years?/gi)].forEach(m => { const y = +m[1]; if (y <= 15) years = Math.max(years, y); });
    const intern = /\bintern(ship)?s?\b|co-?op\b/i.test(title) || /\b(this|the|our) internship\b|summer intern/i.test(lc);
    const level = intern ? "internship" : /new grad|entry[- ]level|recent graduate|early career|university grad/i.test(lc) && years <= 2 ? "entry" : years >= 5 ? "experienced" : years >= 2 ? "early career (" + years + "+ yrs)" : "entry";
    // the whole clause, cut at a sentence or clause end, never mid-word
    let degree = (all.match(/(currently (enrolled|pursuing)[^.;\n]{0,140}|pursuing an? (bachelor|master|undergraduate|graduate)[^.;\n]{0,120}|(bachelor|master)'?s? degree[^.;\n]{0,120}|\bMBA\b[^.;\n]{0,80})/i) || [""])[0].trim();
    degree = degree.replace(/,\s*graduating\b.*$/i, "").trim();
    if (degree.length > 110) degree = degree.slice(0, 110).replace(/[,\s]+\S*$/, "") + "…";
    const city = (lines.slice(0, 6).join("\n").match(/\b([A-Z][a-z]+(?: [A-Z][a-z]+){0,2}, (?:[A-Z]{2}|[A-Z][a-z]+))\b/) || [])[1];
    const mode = (all.match(/\b(remote|hybrid|on-?site|in[- ]office)\b/i) || [])[1];
    const loc = meta.location || [city, mode && mode.toLowerCase()].filter(Boolean).join(" · ");
    const pay = meta.pay || parsePay(all);
    // Skills: where they appear matters. Required/what-you'll-do counts more than "nice to have".
    // Leave the company's own name out of skill matching ("TikTok" is the employer, not a social media skill).
    const co = company && company.length > 2 ? new RegExp("\\b" + company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g") : null;
    const strip = t => co ? t.replace(co, " ") : t;
    // "SQL is a plus" inside a requirement line is a nice-to-have, not a requirement
    const PLUS = /\b(is a plus|a plus\b|nice to have|is a bonus|bonus points|preferred|ideally|not required)\b/i;
    const reqC = [], prefC = [];
    sec.req.forEach(l => l.split(/;|\.\s+(?=[A-Z])/).forEach(c => (PLUS.test(c) ? prefC : reqC).push(c)));
    const where = { resp: strip(sec.resp.join("\n")), req: strip(reqC.join("\n")), pref: strip(sec.pref.concat(prefC).join("\n")), intro: strip(sec.intro.join("\n")) };
    const skills = LEX.map(([id, label, re]) => {
      const w = (re.test(where.req) ? 3 : 0) + (re.test(where.resp) ? 2 : 0) + (re.test(where.pref) ? 1 : 0) + (re.test(where.intro) ? 0.5 : 0) + (re.test(title) ? 2 : 0);
      return { id, label, w, must: re.test(where.req) || re.test(where.resp), core: re.test(where.resp) || re.test(title), soft: SOFT.has(id) };
    }).filter(s => s.w > 0).sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1));
    const ok = raw.trim().length >= 300 && (sec.resp.length + sec.req.length) >= 3;
    return {
      ok, title, short: title.replace(/\s*(\(|\s[–—-]\s|,|\|).*$/, "").trim() || title, company, location: loc, level, years, degree, pay,
      resp: sec.resp.slice(0, 12), req: sec.req.slice(0, 12), pref: sec.pref.slice(0, 8), about: sec.about.slice(0, 4).join(" ").slice(0, 400),
      skills: skills.slice(0, 14), chars: raw.length, source: meta.source || "paste", url: meta.url || "",
    };
  }

  /* ---------- 2. classify ---------- */
  const STOP = new Set("a an and or the of to in for with on at by from as is are be this that you your we our will their it its into across using use who what how about can all more new other such any each work team role job help own".split(" "));
  const tok = s => norm(s).toLowerCase().replace(/[^a-z0-9+#/ -]/g, " ").split(/[\s/-]+/).filter(w => w.length > 2 && !STOP.has(w));
  const grams = s => { const t = tok(s), out = [...t]; for (let i = 0; i < t.length - 1; i++) out.push(t[i] + " " + t[i + 1]); return out; };
  // Title core: drop level/season words so "Product Marketing Manager Intern, Summer 2026" -> "product marketing".
  const LEVEL_W = /\b(intern(ship)?|co-?op|summer|fall|spring|winter|20\d\d|sr|senior|junior|jr|lead|principal|staff|associate|assistant|entry|level|i{1,3}|iv|head|chief|vp|director|manager|specialist|coordinator|representative|analyst|trainee|apprentice|fellow|program|student|undergraduate|graduate|new|grad|remote|hybrid|part|full|time|contract|temporary)\b/gi;
  const titleCore = t => norm(t).toLowerCase().replace(/\(.*?\)/g, " ").replace(/(,|\||:|\s[–—-]\s).*$/, "").replace(LEVEL_W, " ").replace(/[^a-z& ]/g, " ").replace(/\s+/g, " ").trim();
  const jacc = (a, b) => { const A = new Set(a.split(" ").filter(Boolean)), B = new Set(b.split(" ").filter(Boolean)); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => B.has(x) && n++); return n / (A.size + B.size - n); };

  // match: data/careers-match.json ({profiles:[{id,f,name,titles:[core],terms:{term:w}}]}) or null.
  // fields: [{id, t, kw: RegExp}] from the app (fallback for fields without research yet).
  function classify(job, match, fields) {
    const tCore = titleCore(job.title);
    const body = [job.resp.join(" "), job.resp.join(" "), job.req.join(" "), job.title].join(" ");
    const tf = {}; grams(body).forEach(g => tf[g] = (tf[g] || 0) + 1);
    const cands = [];
    const researched = new Set();
    if (match && match.profiles) {
      let maxSim = 0;
      const sims = match.profiles.map(p => {
        let dot = 0, n1 = 0;
        for (const [t, w] of Object.entries(p.terms)) { n1 += w * w; if (tf[t]) dot += w * Math.min(3, tf[t]); }
        const sim = n1 ? dot / Math.sqrt(n1) : 0; if (sim > maxSim) maxSim = sim; return sim;
      });
      match.profiles.forEach((p, i) => {
        researched.add(p.f);
        // title match, weighted down when many profiles share that title (tw from the build)
        const ts = Math.max(0, ...p.titles.map((c, j) => (c && tCore ? (c === tCore ? 1 : (c.includes(" ") && tCore.includes(c)) || (tCore.includes(" ") && c.includes(tCore)) ? 0.8 : jacc(c, tCore)) : 0) * (p.tw ? p.tw[j] : 1)));
        const text = maxSim ? sims[i] / maxSim : 0;
        const why = Object.keys(p.terms).filter(t => tf[t] && t.includes(" ")).slice(0, 4);
        cands.push({ id: p.id, field: p.f, name: p.name, score: 2.5 * ts + 2 * text, title: ts, text, why });
      });
    }
    // Fields with no research file yet: field-level evidence from the title (strong) and the responsibilities (weak).
    (fields || []).forEach(d => {
      if (researched.has(d.id) || !d.kw) return;
      const re = new RegExp(d.kw.source, "gi");
      const inTitle = re.test(job.title) ? 1 : 0;
      const hits = (body.match(new RegExp(d.kw.source, "gi")) || []).length;
      if (!inTitle && hits < 2) return;
      cands.push({ id: null, field: d.id, name: d.t, score: 1.6 * inTitle + Math.min(1.2, hits * 0.15), title: inTitle * 0.6, text: 0, why: [] });
    });
    cands.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1));
    const top = cands[0];
    if (!top || top.score < 0.6) return { field: null, spec: null, name: job.title || "", conf: "low", cands: cands.slice(0, 3) };
    const gap = cands[1] ? top.score - cands[1].score : top.score;
    const conf = top.title >= 0.8 && gap >= 0.5 ? "high" : gap >= 0.4 || top.score >= 2.5 ? "medium" : "low";
    return { field: top.field, spec: top.id, name: top.name, conf, why: top.why, cands: cands.slice(0, 4).map(c => ({ id: c.id, field: c.field, name: c.name, score: Math.round(c.score * 100) / 100 })) };
  }

  /* ---------- 3. what the student has shown vs what the posting asks ---------- */
  // sources: {resume: text, answer: text (why answers etc.)}. Returns each top requirement with where it was shown.
  // What to check the student against: the work itself first (what you'd do), then hard requirements, soft skills last.
  function evidence(job, sources) {
    const rank = s => s.w + (s.core ? 2 : 0) - (s.soft ? 3 : 0);
    const top = (job.skills || []).filter(s => s.must || s.w >= 2).slice().sort((a, b) => rank(b) - rank(a) || (a.id < b.id ? -1 : 1)).slice(0, 8);
    return top.map(s => {
      const re = LEX_BY[s.id] && LEX_BY[s.id][2];
      const inRes = !!(re && sources.resume && re.test(sources.resume));
      const inAns = !!(re && sources.answer && re.test(sources.answer));
      return { id: s.id, label: s.label, w: s.w, must: s.must, resume: inRes, answer: inAns, shown: inRes || inAns };
    });
  }

  const api = { LEX, parse, parsePay, classify, evidence, titleCore, grams, tok };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JobEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
