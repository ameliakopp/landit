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
    ["resp", /^(what you('| wi)ll (do|be doing|work on|own)|what you do|responsibilities|key responsibilities|essential (duties|functions)|your role|the role|in this role|about the role|role overview|day[- ]to[- ]day|a day in the life|job duties|duties|you will\b|your impact|what the job involves|the opportunity|job description|how you('| wi)ll (help|contribute)|[\w ]{2,30}\b(will|you('| wi)ll)\s*:?\s*$)/i],
    ["pref", /^(preferred|nice[- ]to[- ]have|bonus|pluses|it('s| is) a plus|additional qualifications)/i],
    ["req", /^(qualifications|minimum qualifications|basic qualifications|required qualifications|requirements|what you('| wi)ll need|what you need|what we('| a)re looking for|what we need|who you are|who should apply|who we('| a)re looking for|you have\b|you should have|you('| wi)ll bring|what you bring|must[- ]haves?|about you|skills|ideal candidate|eligibility)/i],
    ["pay", /^(compensation|salary|pay( range)?|base pay|benefits|perks|what we offer)/i],
    ["team", /^(about the team|the team|meet the team|team (overview|description)|who you('| wi)ll work with|where you('| wi)ll sit|reporting (line|structure|to))/i],
    ["about", /^(about (us|the team|the company|[A-Z][\w&.' -]{1,30})|who we are|our mission|company overview)/i],
    ["eeo", /^(equal (employment )?opportunity|eeo|we are an equal|accommodation)/i],
  ];
  const ROLE_NOUN = /\b(intern(ship)?|co-?op|analyst|associate|coordinator|specialist|manager|engineer|designer|developer|scientist|strategist|assistant|representative|consultant|researcher|writer|editor|producer|planner|administrator|technician|apprentice|fellow|lead|director|marketer|recruiter|accountant|buyer|merchandiser|teacher|nurse|officer|secretary|aide|organizer|tester|clerk|attorney|paralegal|counsel|agent|advocate|therapist|pharmacist|hygienist|dentist|physician|counselor|coach|trainer|stylist|artist|architect|programmer|copywriter|merchandiser|generalist|partner|representative|rep)\b/i;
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

  const TEAM_RE = /\b(report(s|ing)? (directly )?(in)?to|join(ing)? (our|the|a)\b[^.]{0,60}\bteam|part of (our|the)\b[^.]{0,60}\bteam|(work|partner|collaborate) (closely )?with (the|our)\b|sit(s|ting)? (on|within|in) (the|our)\b)/i;
  // text: the posting as plain text. meta: {title, company, location, pay, url, source} when an API gave them.
  function parse(text, meta) {
    meta = meta || {};
    const raw = norm(text);
    const lines = raw.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
    const sec = { intro: [], resp: [], req: [], pref: [], pay: [], about: [], team: [], eeo: [] };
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
      intro: sec.intro.slice(0, 6).join(" ").slice(0, 600),
      // who the role sits with / reports to: evidence #4 for classification
      team: [...new Set([...sec.team, ...lines.filter(l => TEAM_RE.test(l))])].map(l => l.slice(0, 240)).slice(0, 4),
      skills: skills.slice(0, 14), chars: raw.length, source: meta.source || "paste", url: meta.url || "",
    };
  }

  /* ---------- 2. classify ---------- */
  // Classifies a posting on the shared taxonomy (data/taxonomy: family -> function -> specialization, with industry
  // and seniority kept separate). Evidence is weighed in a fixed order, highest first:
  //   1 responsibilities (what you'll do)  2 competencies (requirements, skills)  3 outcomes (what you're measured on)
  //   4 team / reporting line  5 title  6 industry keywords (industry only; never moves the function)
  // A title can only break near-ties when the posting has real responsibilities: it never overrides them.
  // When two functions stay close, both are returned with probabilities (alts, ambiguous: true).
  const STOP = new Set("a an and or the of to in for with on at by from as is are be this that you your we our will their it its into across using use who what how about can all more new other such any each work team role job help own per via etc including within".split(" "));
  // light plural folding so "campaigns" matches "campaign" and "strategies" matches "strategy"
  const stem = w => w.length > 5 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 4 && /[^su]s$/.test(w) && !/ics$/.test(w) ? w.slice(0, -1) : w;
  const tok = s => norm(s).toLowerCase().replace(/[^a-z0-9+#/ -]/g, " ").split(/[\s/-]+/).filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  // words plus two-word phrases; a phrase never spans punctuation or a dropped word ("decide what to build" gives no
  // "decide build"), so phrases stay real phrases like "user stories" or "brand guidelines"
  const grams = s => {
    const out = [];
    for (const seg of norm(s).toLowerCase().split(/[.,;:!?()\[\]\n•·|"]+/)) {
      let prev = null;
      for (const w0 of seg.replace(/[^a-z0-9+#/ -]/g, " ").split(/[\s/-]+/)) {
        if (!w0) continue;
        if (w0.length < 3 || STOP.has(w0)) { prev = null; continue; }
        const w = stem(w0); out.push(w); if (prev) out.push(prev + " " + w); prev = w;
      }
    }
    return out;
  };
  // Title core: drop level/season words so "Product Marketing Manager Intern, Summer 2026" -> "product marketing".
  const LEVEL_W = /\b(intern(ship)?|co-?op|summer|fall|spring|winter|20\d\d|sr|senior|junior|jr|lead|principal|staff|associate|assistant|entry|level|i{1,3}|iv|head|chief|vp|director|manager|specialist|coordinator|representative|analyst|trainee|apprentice|fellow|program|student|undergraduate|graduate|new|grad|remote|hybrid|part|full|time|contract|temporary)\b/gi;
  const titleCore = t => norm(t).toLowerCase().replace(/\(.*?\)/g, " ").replace(/(,|\||:|\s[–—-]\s).*$/, "").replace(LEVEL_W, " ").replace(/[^a-z& ]/g, " ").replace(/\s+/g, " ").trim();
  const jacc = (a, b) => { const A = new Set(a.split(" ").filter(Boolean)), B = new Set(b.split(" ").filter(Boolean)); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => B.has(x) && n++); return n / (A.size + B.size - n); };
  const PAY_LINE = /\$\s?\d[\d,.]*\s*[kK]?\s*(-|–|—|to|\/|per|an hour|a year)|\b(salary|compensation|pay range|hourly rate|per hour|benefits|equal opportunity)\b/i;
  const OUT_RE = /\b(increase|grow|growth|drive|reduce|improve|boost|lift|achieve|deliver|kpis?|metrics?|revenue|conversion|retention|roi|pipeline|quota|targets?|outcomes?|results|measur\w*|success)\b|%|\$/i;
  const W = { r: 3, c: 1.7, o: 1.2, t: 0.8, title: 0.9 };
  const TITLE_SHARE = 0.1, IND_SHARE = 0.04;
  const FLOOR = { r: 1.2, c: 0.8, o: 0.4, t: 0.3 };
  const tfOf = s => { const tf = {}; grams(s).forEach(g => tf[g] = (tf[g] || 0) + 1); return tf; };
  // sqrt on the profile weights: several shared terms beat one heavily repeated phrase
  const simOf = (vec, tf, minHits) => { if (!vec) return 0; let dot = 0, n1 = 0, hits = 0; for (const t in vec) { const w = Math.sqrt(vec[t]); n1 += w * w; if (tf[t]) { dot += w * Math.min(2, tf[t]); hits++; } } return n1 && hits >= (minHits || 1) ? dot / Math.sqrt(n1) : 0; };
  const reCache = {};
  const reOf = src => reCache[src] || (reCache[src] = new RegExp(src, "i"));

  function seniorityOf(job, match) {
    const L = (match && match.seniority) || [];
    const t = job.title || "", byId = id => L.find(x => x[0] === id);
    if (job.level === "internship") return { id: "intern", name: (byId("intern") || [0, "Intern"])[1] };
    for (const id of ["executive", "director", "lead", "senior", "entry", "mid"]) { const x = byId(id); if (x && reOf("\\b(" + x[2].replace(/^\\b\(|\)\\b$/g, "") + ")\\b").test(t)) return { id, name: x[1] }; }
    const y = job.years || 0, id = y >= 8 ? "senior" : y >= 3 ? "mid" : "entry";
    return { id, name: (byId(id) || [0, id])[1] };
  }
  // words in a company name that describe the sector or the office ("Lantern Bay Games", "Office of Congresswoman
  // Hill") stay: they are real evidence. Only the brand-name words go.
  const CO_KEEP = /^(office|congress\w*|senat\w*|representative|governor|mayor|city|county|state|department|university|college|school|hospital|health\w*|clinics?|medical|bank\w*|foods?|coffee|creative|labs?|games?|gaming|studios?|software|analytics|logistics|delivery|pharmacy|drug|partners|communications|consulting|agency|apparel|fashion|outfitters|beauty|skincare|security|telecom|insurance|energy|solar|capital|ventures|media|news|records|music|sports|fitness|kitchen|home|gear|recipes|travel|hotels?|restaurants?|construction|engineering|design|marketing|advertising|realty|properties|pr)$/i;
  const scrubCo = (s, co) => {
    const w = String(co || "").split(/[^A-Za-z0-9&]+/).filter(x => x.length > 2 && !/^(inc|llc|ltd|corp|company|group|the|and)$/i.test(x) && !CO_KEEP.test(x));
    return w.length ? s.replace(new RegExp("\\b(" + w.map(x => x.replace(/[&]/g, "\\$&")).join("|") + ")\\b", "gi"), " ") : s;
  };
  // Eligibility lines (degree, graduation date, work authorization) say who can apply, not what the work is.
  const BOILER_RE = /\b(pursuing|enrolled|currently (a )?student|bachelor'?s|master'?s|degree|gpa|graduat(e|ing|ion)|class of|authori[sz]\w*|eligib\w*|sponsorship|visa|background check|drug (test|screen)|commute|relocat\w*|years? of age|18\+)\b/i;
  const BOILER_G = new RegExp(BOILER_RE.source, "gi");
  function industryOf(job, match) {
    const L = (match && match.industries) || [];
    // The company's own name is not evidence of its industry ("TikTok" is a tech platform, not a creator business).
    const txt = scrubCo([job.about, job.intro, ...(job.team || [])].filter(Boolean).join(" \n "), job.company);
    if (!txt.trim()) return null;
    const hits = L.map(([id, name, src]) => { const m = txt.match(new RegExp(src, "gi")); return { id, name, n: m ? m.length : 0 }; }).filter(x => x.n).sort((a, b) => b.n - a.n);
    return hits[0] ? { id: hits[0].id, name: hits[0].name, also: hits.slice(1, 3).map(x => x.id) } : null;
  }

  // match: data/careers-match.json (schema 2). fields: [{id, t, kw: RegExp}] fallback for areas with no research.
  function classify(job, match, fields) {
    const tCore = titleCore(job.title), co = job.company;
    const sc = t => scrubCo(t, co);
    const respT = sc(job.resp.join("\n")), reqT = sc([...job.req, ...(job.pref || [])].join("\n").replace(BOILER_G, " "));
    const thin = job.resp.length + job.req.length < 4;
    const tfs = {
      r: tfOf((respT || sc([job.intro, job.about].join(" "))) + "\n" + (thin ? job.title : "")),
      c: tfOf(reqT),
      o: tfOf(sc(job.resp.filter(l => OUT_RE.test(l) && !PAY_LINE.test(l)).join("\n"))),
      t: tfOf(sc((job.team || []).join("\n"))),
    };
    const cands = [], researched = new Set();
    const prof = (match && match.profiles) || [];
    if (prof.length) {
      const raw = { r: [], c: [], o: [], t: [] }, max = { r: 0, c: 0, o: 0, t: 0 };
      prof.forEach((p, i) => {
        for (const k of ["r", "c", "o", "t"]) {
          // requirements often restate the work ("turn complex product details into simple messaging"), so competency
          // evidence also counts the posting's requirements against what the role does, at half weight
          const v = simOf(p[k], tfs[k], k === "o" || k === "t" ? 2 : 1) + (k === "c" ? 0.5 * simOf(p.r, tfs.c) : 0);
          raw[k][i] = v; if (v > max[k]) max[k] = v;
        }
      });
      // a kind whose best match is weak (one stray shared word) cannot hand out full credit
      for (const k of ["r", "c", "o", "t"]) max[k] = Math.max(max[k], FLOOR[k]);
      // title evidence: the specialization's own titles, or its function's title words ("press secretary")
      const FNS = (match && match.functions) || {}, fnTitle = {};
      for (const [id, f] of Object.entries(FNS)) if (f.sig && job.title && reOf("\\b(" + f.sig + ")").test(job.title)) fnTitle[id] = 1;
      const rows = prof.map((p, i) => {
        const ev = {}; let evid = 0;
        for (const k of ["r", "c", "o", "t"]) ev[k] = max[k] ? raw[k][i] / max[k] : 0;
        // outcomes and team only corroborate: they count in full once the duties point the same way
        const cor = Math.min(1, ev.r / 0.3);
        ev.o *= cor; ev.t *= cor;
        for (const k of ["r", "c", "o", "t"]) evid += W[k] * ev[k];
        const own = Math.max(0, ...p.titles.map((c, j) => (c && tCore ? (c === tCore ? 1 : (c.includes(" ") && tCore.includes(c)) || (tCore.includes(" ") && c.includes(tCore)) ? 0.8 : jacc(c, tCore)) : 0) * (p.tw ? p.tw[j] : 1)));
        return { p, ev, evid, ts: Math.max(own, fnTitle[p.fn] ? 0.6 : 0) };
      });
      // The title only breaks near-ties when the posting describes the work: its bonus is a small share of the best
      // evidence score, so it can never outweigh a clear lead from responsibilities and skills. A thin posting
      // (title and a line or two) leans on the title more, and is marked low confidence.
      const topEvid = Math.max(0, ...rows.map(x => x.evid));
      // Industry is the weakest evidence: it only nudges near-ties between careers tied to different industries
      // (social media at a credit union is not political digital comms). It never changes the industry-free ranking much.
      const indP = industryOf(job, match), indSet = indP ? [indP.id, ...(indP.also || [])] : [];
      rows.forEach(({ p, ev, evid, ts }) => {
        researched.add(p.f);
        const inInd = indSet.length && (p.ind || []).length ? ((p.ind || []).includes(indSet[0]) ? 1 : (p.ind || []).some(x => indSet.includes(x)) ? 0.5 : -1) : 0;
        const tb = (thin ? W.title * ts : TITLE_SHARE * topEvid * ts) + IND_SHARE * topEvid * inInd;
        const why = Object.keys(p.r || {}).filter(t => tfs.r[t] && t.includes(" ")).slice(0, 4);
        cands.push({ id: p.id, field: p.f, fn: p.fn, name: p.name, score: evid + tb, evid, title: ts, ev, why });
      });
    }
    (fields || []).forEach(d => {
      if (researched.has(d.id) || !d.kw) return;
      const re = new RegExp(d.kw.source, "gi");
      const body = [respT, reqT, job.title].join(" ");
      const inTitle = re.test(job.title) ? 1 : 0, hits = (body.match(new RegExp(d.kw.source, "gi")) || []).length;
      if (!inTitle && hits < 2) return;
      cands.push({ id: null, field: d.id, fn: null, name: d.t, score: 1.6 * inTitle + Math.min(1.2, hits * 0.15), evid: Math.min(1.2, hits * 0.15), title: inTitle * 0.6, ev: {}, why: [] });
    });
    cands.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1));
    const industry = industryOf(job, match), seniority = seniorityOf(job, match);
    const top = cands[0];
    if (!top || top.score < 0.6) return { field: null, spec: null, fn: null, name: job.title || "", conf: "low", ambiguous: true, alts: [], industry, seniority, cands: cands.slice(0, 3) };
    // Function level: a function scores as its best specialization.
    const FN = (match && match.functions) || {}, FAM = (match && match.families) || {};
    const byFn = new Map();
    cands.forEach(c => { const k = c.fn || "field:" + c.field; if (!byFn.has(k)) byFn.set(k, c); });
    const fnList = [...byFn.entries()].map(([fn, c]) => ({ fn, c }));
    const T = 0.45, ex = fnList.slice(0, 6).map(x => Math.exp((x.c.score - top.score) / T)), Z = ex.reduce((a, b) => a + b, 0);
    const alts = fnList.slice(0, 6).map((x, i) => ({ fn: x.c.fn, fnName: (FN[x.c.fn] || {}).name || x.c.name, fam: (FN[x.c.fn] || {}).fam || null, spec: x.c.id, name: x.c.name, field: x.c.field, p: Math.round(ex[i] / Z * 100) / 100 })).filter((x, i) => i === 0 || x.p >= 0.12).slice(0, 3);
    const gap = fnList[1] ? top.score - fnList[1].c.score : top.score;
    const sameFn = cands.find(c => c !== top && c.fn && c.fn === top.fn);
    const specGap = sameFn ? top.score - sameFn.score : gap;
    const conf = alts[0].p >= 0.8 && specGap >= 0.3 ? "high" : alts[0].p >= 0.55 ? "medium" : "low";
    const f = FN[top.fn] || {};
    return {
      field: top.field, spec: top.id, name: top.name, conf, why: top.why,
      fn: top.fn, fnName: f.name || null, fam: f.fam || null, famName: FAM[f.fam] || null,
      fnConf: alts[0].p, ambiguous: alts.length > 1 && alts[0].p < 0.6, alts, industry, seniority,
      evidence: { resp: +(top.ev.r || 0).toFixed(2), comp: +(top.ev.c || 0).toFixed(2), out: +(top.ev.o || 0).toFixed(2), team: +(top.ev.t || 0).toFixed(2), title: +top.title.toFixed(2) },
      cands: cands.slice(0, 4).map(c => ({ id: c.id, field: c.field, fn: c.fn, name: c.name, score: Math.round(c.score * 100) / 100, e: Object.fromEntries(Object.entries(c.ev || {}).map(([k, v]) => [k, Math.round(v * 100) / 100])), ts: Math.round((c.title || 0) * 100) / 100 })),
    };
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

  const api = { LEX, parse, parsePay, classify, evidence, titleCore, grams, tok, W, FLOOR };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JobEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
