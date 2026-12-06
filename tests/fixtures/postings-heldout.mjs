// Second test set, written separately from the classifier (its author never saw job-engine.js or the first set).
// First run, before any change informed by it: specialization 88% (of 26 with a single answer), function 87% (of 30),
// 0 confident-but-wrong. The parser fixes it exposed (section headings, pay lines read as outcomes) are now in;
// it is no longer unseen, so it guards against regressions rather than measuring accuracy.
// Held-out job postings for evaluating the job-posting classifier.
// Written blind: without looking at the classifier, its eval script, or its fixtures.
// All companies, people and places are made up.
//
// Fields:
//   spec       acceptable specialization ids (empty for some ambiguous postings)
//   fn         extra acceptable function ids (beyond the functions of the ids in spec)
//   not        specialization ids that would be clearly wrong
//   ambiguous  true for genuinely mixed or too-vague postings
//
// Groups (by array position):
//   0-11   look-alike traps (same or similar title, different work)
//   12-19  industry differs from function
//   20-25  straightforward postings outside marketing/tech
//   26-27  genuinely mixed postings (ambiguous)
//   28-29  short or vague postings (ambiguous)

export const HELDOUT = [
  // ---------------------------------------------------------------------------
  // Look-alike traps (12)
  // ---------------------------------------------------------------------------
  {
    id: "account_manager_creative_agency",
    spec: ["agency.account_management"],
    fn: [],
    not: ["sales.account_management", "sales.customer_success", "sales.account_executive"],
    ambiguous: false,
    text: `Account Manager
Oxbow Lantern Creative | Chicago, IL (Hybrid, 3 days in studio)

About us: Oxbow Lantern is an independent creative and digital shop of about 60 people. We make campaigns, social content and packaging refreshes for food, beverage and outdoor brands.

What you'll do
- Be the day-to-day contact for two consumer packaged goods clients: run the weekly status call and send recap notes the same day
- Write creative briefs with our strategy lead and get client sign-off before anything goes to the creative team
- Keep project timelines current with our traffic manager; spot scope creep early and draft change orders
- Sit in on creative presentations, then gather and consolidate client feedback into one clear round of notes
- Track hours against each SOW and the monthly retainer; help build the QBR deck

What you bring
- 1-2 years in an agency account role (agency internships count)
- Very organized and unflappable when three deadlines land on the same Friday
- Clear, quick writer; comfortable in Google Slides and Smartsheet or Workfront

Salary: $52,000 - $60,000 plus annual bonus. Medical, dental, 401(k) match, summer Fridays.`,
  },
  {
    id: "account_manager_saas_renewals",
    spec: ["sales.account_management"],
    fn: [],
    not: ["agency.account_management", "agency.media_planning", "hosp.restaurant_management"],
    ambiguous: false,
    text: `Account Manager, SMB
Fernhollow Software | Remote (US)

Fernhollow makes scheduling, tip pooling and payroll software for independent restaurants and coffee shops. 9,000+ locations run on us.

Responsibilities:
* Own a book of roughly 250 existing small-business customers and manage every renewal in it
* Find expansion opportunities (new locations, the payroll add-on, premium support) and run discovery calls and demos
* Hit a quarterly net revenue retention quota; forecast renewals and upsell pipeline in Salesforce every Monday
* Negotiate pricing and multi-year terms within discount approval guidelines
* Loop in Support and Onboarding quickly when an account looks like it might churn

Requirements:
* 1+ year in a quota-carrying role (SDR, closing, or retail/restaurant sales management)
* Comfortable talking about money and asking for the deal
* Organized enough to touch 50+ accounts a week without dropping any

Compensation: $55K base / $85K OTE, uncapped commission. Equity, home office stipend.`,
  },
  {
    id: "analyst_county_budget_office",
    spec: ["accounting.budget_analysis", "policy.fiscal_economic"],
    fn: ["gov.admin"],
    not: ["finance.investment_banking", "finance.equity_research", "data.business_intelligence"],
    ambiguous: false,
    text: `Analyst I
Brannock County Government, Office of Budget & Management | Full-time, exempt

The Office of Budget & Management prepares the County's $640 million annual operating and capital budget and monitors spending throughout the year.

Essential Duties
- Review departmental budget requests for assigned departments (Sheriff, Parks & Recreation, Public Works) and draft recommended funding levels
- Monitor monthly expenditures and revenues against appropriations and write variance explanations
- Prepare fiscal impact statements for items going before the Board of County Commissioners
- Process budget transfers and amendments in the County's ERP system
- Assist in producing the annual budget book and the GFOA Distinguished Budget Presentation submission

Minimum Qualifications
- Bachelor's degree in public administration, finance, accounting, economics or a related field
- Strong Excel skills (pivot tables, lookups); public-sector or internship experience preferred

Salary range: $54,912 - $68,640 annually. State retirement system, 12 paid holidays. EOE.`,
  },
  {
    id: "policy_analyst_trust_safety",
    spec: ["legal.trust_safety"],
    fn: [],
    not: ["policy.government_analyst", "policy.think_tank", "legis.legislative_assistant", "insure.underwriting"],
    ambiguous: false,
    text: `Policy Analyst
Chattercove | New York, NY or Remote (US)

Chattercove is a group-chat and community app with 40M monthly users. Our Policy team writes the Community Guidelines and makes sure they can actually be enforced at scale.

In this role you will:
- Draft and update policy language for harassment, hate speech, spam and impersonation, plus the internal enforcement guidelines and edge-case examples our moderators use
- Review escalated reports and make final calls on gray-area content and account suspensions
- Dig into enforcement data (appeal overturn rates, prevalence estimates) to find where a rule is unclear or inconsistently applied
- Work with Product and ML on labeling guidelines for the automated detection models
- Track new abuse patterns (coded slurs, coordinated brigading, new scam formats) and brief leadership

You have:
- A bachelor's degree and 0-2 years in content moderation, trust & safety, or related research
- Sharp, precise writing and good judgment under ambiguity
- Ability to work with disturbing content (wellness support provided). SQL or a second language is a plus

Pay: $85,000 - $105,000 + equity.`,
  },
  {
    id: "talent_coordinator_recruiting",
    spec: ["recruit.coordination"],
    fn: [],
    not: ["creator.talent_management", "music.artist_management", "sports.athlete_marketing"],
    ambiguous: false,
    text: `Talent Coordinator
Gridlane | Austin, TX (Hybrid)

Gridlane builds payroll and benefits software for companies with 20-500 employees. We're hiring 150 people this year and need someone to make every interview run like clockwork.

What you'll own:
- Scheduling phone screens and 4-6 person interview loops across time zones for Engineering, Sales and G&A roles
- All candidate communication in Greenhouse: confirmations, reminders, reschedules and decline emails
- Onsite interview days: travel booking, visitor badges, lunch and room setup
- Generating offer letters and kicking off background checks once an offer is accepted
- Keeping ATS data clean and pulling a weekly pipeline report for the recruiters

What we're looking for:
- Bachelor's degree or equivalent; 0-1 years in recruiting, HR, admin or a customer-facing job
- You are a calendar wizard in Google Workspace
- Discretion with confidential salary and candidate information

$24 - $28/hour, full benefits.`,
  },
  {
    id: "talent_coordinator_creator_mgmt",
    spec: ["creator.talent_management"],
    fn: [],
    not: ["recruit.coordination", "recruit.sourcing", "recruit.corporate_recruiting"],
    ambiguous: false,
    text: `Talent Coordinator
Velvetfern Creator Management | Los Angeles, CA

About: We represent 30+ creators across beauty, gaming and food on TikTok, YouTube and Instagram, and handle their brand deals start to finish.

Day to day:
- Triage inbound brand partnership requests for your managers' roster and flag the ones worth pursuing
- Build and update rate cards and media kits with current audience demographics and performance stats
- Track deliverables, posting dates, exclusivity and usage terms for every live campaign; chase brand approvals on drafts
- Send invoices and follow up with brands and agencies on late payments
- Research brands and agencies to pitch our talent to for Q4 gifting and holiday campaigns

You:
- Live and breathe the creator economy (you know what a whitelisting fee is)
- Answer email fast and never lose track of a thread
- Have interned at a talent agency, management company or PR firm (preferred)

$45,000 - $50,000 + health benefits.`,
  },
  {
    id: "associate_producer_mobile_game",
    spec: ["games.game_production"],
    fn: [],
    not: ["film.production_management", "agency.producer", "film.unscripted_producing", "journal.broadcast_audio"],
    ambiguous: false,
    text: `Associate Producer
Mossglow Games | Seattle, WA

Mossglow is a 70-person studio making free-to-play mobile puzzle games played by 6 million people a month.

Responsibilities
- Run sprint planning, daily standups and retros for a 12-person feature team of engineers, artists and designers
- Maintain the Jira backlog and the milestone roadmap so tasks are estimated and dependencies are visible
- Track risks to the live-ops event calendar and bring scope tradeoffs to the Senior Producer
- Coordinate build submissions to the App Store and Google Play with QA and release engineering
- Write the weekly status update for studio leadership

Requirements
- 1+ year in game development, a games internship, or a shipped student or jam project
- Working knowledge of Agile/Scrum and Jira (or Hansoft)
- You play mobile games and understand F2P economies and live events

Compensation: $65,000 - $78,000 + bonus.`,
  },
  {
    id: "producer_ad_agency",
    spec: ["agency.producer"],
    fn: [],
    not: ["games.game_production", "pm.technical_program", "journal.broadcast_audio"],
    ambiguous: false,
    text: `Junior Producer, Integrated Production
Halfmoon & Hart Advertising | New York, NY

Halfmoon & Hart is a full-service agency for national retail, auto and insurance brands.

What you'll be doing:
• Sending approved scripts out to bid with production companies and post houses; building bid comparisons and cost summaries for client approval
• Building and tracking production budgets and reconciling estimates against actuals after wrap
• Managing talent usage, music licensing and union paperwork with our business affairs team
• Attending pre-production meetings and shoots and keeping the client and agency creatives aligned
• Coordinating final deliverables (:30, :15 and :06 cutdowns, social versions, captioning) and trafficking them to broadcast and digital

What you'll need:
• 1-2 years at an agency or production company
• Working knowledge of production budgets and AICP bid forms
• Calm on set and obsessive about details

Salary: $60,000 - $70,000.`,
  },
  {
    id: "designer_workplace_interiors",
    spec: ["arch.commercial_interiors"],
    fn: [],
    not: ["ux.product_design", "ux.ui_visual_design", "visual.marketing_design", "pm.technical_platform"],
    ambiguous: false,
    text: `Designer I
Quarry Lane Design Studio | San Francisco, CA

We design offices and labs for tech and life-science companies, from 10,000 RSF startups to multi-floor headquarters.

Responsibilities
- Develop test fits and space plans for prospective tenants
- Produce drawings in Revit and AutoCAD from schematic design through construction documents, including reflected ceiling plans and finish plans
- Research and present finish, material and lighting selections; keep the materials library current
- Prepare FF&E specifications and coordinate pricing and lead times with furniture dealers
- Join site visits and help build punch lists during construction

Qualifications
- Bachelor's in Interior Design or Interior Architecture (CIDA-accredited preferred)
- 0-2 years of experience; Revit required, Enscape and Bluebeam a plus
- Portfolio required. We support NCIDQ exam prep and fees.

$62,000 - $72,000 DOE.`,
  },
  {
    id: "designer_furniture_ecommerce_ux",
    spec: ["ux.product_design", "ux.ui_visual_design"],
    fn: [],
    not: ["arch.residential_interiors", "arch.commercial_interiors", "fashion.visual_merchandising"],
    ambiguous: false,
    text: `Junior Designer
Hearthwell Home | Remote (US)

Hearthwell sells furniture and decor online. Our Digital Experience team owns the website, the iOS app and our AR "see it in your room" feature.

What you'll work on
- Map user flows and design screens in Figma for checkout, delivery scheduling and returns
- Build clickable prototypes and help our researcher run moderated usability sessions
- Contribute components and documentation to the design system
- Join sprint rituals with PMs and engineers, write clear handoff specs, and QA what gets built
- Use analytics and session recordings to find where shoppers drop off

What we're looking for
- A portfolio that shows your process (problem, iterations, outcome), not just polished final screens
- Fluency in Figma: auto layout, components, variants
- 0-2 years of experience, including internships

Base pay: $75,000 - $90,000.`,
  },
  {
    id: "summer_associate_law_firm",
    spec: ["legal.litigation_attorney", "legal.transactional_attorney"],
    fn: [],
    not: ["consult.strategy", "finance.investment_banking", "finance.private_equity"],
    ambiguous: false,
    text: `2027 Summer Associate Program
Whitcombe Ardley & Sparrow LLP | Boston, MA

A 220-lawyer full-service firm with practices in corporate, litigation, intellectual property and real estate.

Summer associates will:
- Work on live matters in two practice groups of their choosing (e.g., Corporate/M&A, Commercial Litigation, Real Estate)
- Research legal issues and write memos for partners and senior associates
- Draft portions of briefs, motions and discovery requests, and ancillary deal documents and disclosure schedules
- Attend depositions, client meetings, closings and court hearings
- Take on at least one pro bono matter through our legal aid partnership

Who should apply:
- Second-year JD students in good standing (Class of 2028)
- Strong research and writing skills; law review or journal experience a plus

Weekly salary: $4,400. 10-week program.`,
  },
  {
    id: "associate_economic_consulting",
    spec: ["consult.economic"],
    fn: [],
    not: ["legal.litigation_attorney", "legal.litigation_paralegal", "finance.investment_banking"],
    ambiguous: false,
    text: `Associate
Halberd Economics Group | Washington, DC

We support economists who serve as expert witnesses in antitrust, securities and complex commercial disputes.

What Associates do:
- Clean and analyze large transaction and pricing datasets in Stata, R or Python
- Build regression models and overcharge and damages calculations under the direction of PhD economists and testifying experts
- Draft sections of expert reports, prepare exhibits, and check every number before anything is filed
- Review produced documents and deposition transcripts for relevant facts
- Help prepare experts for depositions and trial testimony

Requirements:
- BA/BS in economics, mathematics, statistics or a related field with a strong academic record
- Coursework in econometrics; experience with Stata, R or Python
- Excellent writing and attention to detail

Starting salary $95,000 plus signing bonus and overtime-eligible annual bonus.`,
  },

  // ---------------------------------------------------------------------------
  // Industry differs from function (8)
  // ---------------------------------------------------------------------------
  {
    id: "data_analyst_apparel_brand",
    spec: ["data.business_intelligence"],
    fn: [],
    not: ["fashion.buying", "fashion.apparel_design", "fashion.styling", "fashion.technical_design"],
    ambiguous: false,
    text: `Data Analyst
Ondine & Rye | Columbus, OH (Hybrid)

Ondine & Rye is a women's apparel brand with 85 stores and a fast-growing e-commerce business.

Responsibilities:
- Build and maintain Tableau dashboards for daily sales, traffic, conversion and inventory across stores and dot-com
- Write SQL against our Snowflake warehouse to answer ad-hoc questions from Retail, Finance and Planning
- Own the weekly business review pack: comp sales, sell-through, AUR, store rankings
- Validate data feeds from the POS and e-commerce platform and track down discrepancies with IT
- Automate recurring Excel reports so the team stops copy-pasting

Requirements:
- BA/BS in a quantitative field; 0-2 years of experience
- SQL required; Tableau or Power BI
- Interest in retail or fashion is a plus, not a requirement

$68,000 - $78,000 + 40% employee discount.`,
  },
  {
    id: "nurse_recruiter_hospital",
    spec: ["recruit.high_volume", "recruit.corporate_recruiting"],
    fn: [],
    not: ["nursing.bedside_rn", "nursing.patient_care_tech", "health.healthcare_admin"],
    ambiguous: false,
    text: `Talent Acquisition Specialist - Nursing
St. Brigid Valley Medical Center | Fresno, CA

St. Brigid Valley is a 410-bed acute care hospital and Level II trauma center.

Key Responsibilities
- Full-cycle recruiting for RNs, CNAs and patient care techs on med-surg, ED and ICU units (40-60 open requisitions at a time)
- Screen applicants for license and certification requirements and conduct phone screens
- Partner with nurse managers on staffing needs, interview schedules and offer approvals
- Plan and staff nursing school career fairs and monthly on-site hiring events
- Extend offers, explain shift differentials and sign-on bonuses, and move hires through pre-employment (drug screen, health clearance)
- Track time-to-fill and source of hire in Workday

Qualifications
- 1+ year of recruiting experience; healthcare preferred, agency experience welcome
- Comfortable carrying a high-volume desk and being on the phone much of the day

Pay range: $28.00 - $35.00/hour. Benefits start day one.`,
  },
  {
    id: "software_engineer_regional_bank",
    spec: ["swe.backend", "swe.full_stack"],
    fn: [],
    not: ["bank.business_banking", "bank.credit_underwriting", "bank.treasury_management", "finance.sales_trading"],
    ambiguous: false,
    text: `Software Engineer I - Digital Banking
Prairie Hollow Bank | Omaha, NE (Hybrid)

Prairie Hollow is a $14B regional bank. Our Digital Banking Engineering team builds the mobile and online banking platform and the APIs behind it.

What you'll do
- Build and maintain Java / Spring Boot microservices for account opening, transfers and person-to-person payments
- Write unit and integration tests and take part in code review
- Work with PostgreSQL and Kafka; ship through CI/CD pipelines to AWS
- Join the on-call rotation to investigate production incidents and fix defects
- Partner with Information Security on secure coding and PCI requirements

What you need
- BS in Computer Science or equivalent experience; internships or projects in Java, C# or Python
- Understanding of REST APIs, SQL and git

$88,000 - $105,000 + annual incentive. Equal Opportunity Employer, including veterans and individuals with disabilities.`,
  },
  {
    id: "staff_accountant_nonprofit",
    spec: ["accounting.corporate_accounting"],
    fn: [],
    not: ["fundraise.major_gifts", "fundraise.annual_giving", "program.program_coordination", "socwork.community_case_mgmt"],
    ambiguous: false,
    text: `Staff Accountant
Lanternwell Youth Housing | Portland, OR

Lanternwell runs transitional housing and support services for young adults aging out of foster care. Annual budget: $11M.

Responsibilities
- Record cash receipts, grant revenue and contributions, and reconcile them to the development team's donor database each month
- Process accounts payable twice a month and code expenses to programs and funding sources
- Prepare month-end journal entries and bank and balance sheet reconciliations
- Track restricted vs. unrestricted funds and help prepare expense reports for government grants
- Support the annual audit and Form 990 with schedules and PBC lists

Requirements
- Bachelor's degree in accounting; 0-2 years of experience
- QuickBooks or Sage Intacct, and strong Excel
- Nonprofit or fund accounting experience is a plus

Salary: $58,000 - $64,000. Generous PTO, 403(b) with 4% match.`,
  },
  {
    id: "social_media_coordinator_credit_union",
    spec: ["social.organic_social", "social.community_management"],
    fn: [],
    not: ["bank.business_banking", "wealth.financial_advisor", "ops.customer_support"],
    ambiguous: false,
    text: `Social Media Coordinator
Copperline Federal Credit Union | Tucson, AZ

Copperline serves 140,000 members across 22 branches in southern Arizona.

Job Duties
- Plan and publish content on Instagram, Facebook, LinkedIn and TikTok using our scheduling tool
- Shoot and edit short videos at branches and community events
- Respond to comments and DMs within our response-time goals, and route account questions to the member contact center
- Write captions and short financial-wellness posts, working with Compliance on approvals
- Report monthly on reach, engagement and follower growth

Requirements
- Bachelor's in marketing, communications or a related field; 0-2 years of experience
- A portfolio of social work (personal accounts or student orgs count)
- Comfortable on camera

$46,000 - $52,000, full benefits, hybrid after 90 days.`,
  },
  {
    id: "hr_generalist_snack_plant",
    spec: ["people.hr_generalist"],
    fn: [],
    not: ["manufact.production_supervision", "manufact.quality", "agri.food_safety_quality", "agri.food_product_dev"],
    ambiguous: false,
    text: `HR Generalist
Quilby Snack Foods | Lancaster, PA (on-site; some second-shift hours)

Our Lancaster plant makes pretzels and kettle chips around the clock with about 600 team members.

What you'll handle
- First point of contact for employee relations issues across three shifts; investigate complaints and document outcomes
- Administer the attendance policy and progressive discipline alongside production supervisors
- Manage leaves of absence (FMLA, ADA accommodations, workers' comp) with our third-party administrator
- Lead new-hire orientation for production associates and keep training records with EHS
- Support union contract administration and sit in on grievance meetings

What you'll need
- Bachelor's in HR or business; 1-3 years of HR experience, manufacturing preferred
- Bilingual English/Spanish strongly preferred
- aPHR or SHRM-CP a plus

$60,000 - $70,000 + annual bonus.`,
  },
  {
    id: "it_technician_school_district",
    spec: ["itsupport.desktop_field", "itsupport.service_desk"],
    fn: [],
    not: ["teaching.secondary_subject", "teaching.paraprofessional", "teaching.cte", "edu.instructional_design"],
    ambiguous: false,
    text: `IT Support Technician I
Alder Creek Unified School District | 12-month classified position

Alder Creek serves 9,000 students across 14 schools.

Duties include:
- Respond to help desk tickets from teachers and staff; troubleshoot Chromebooks, Windows laptops, projectors and interactive panels
- Image and deploy devices, and enroll student Chromebooks in the Google Admin console
- Run summer device collection, repair and redistribution
- Set up classroom AV and computer labs for state testing windows
- Keep device inventory and asset tags accurate

Minimum qualifications:
- High school diploma; CompTIA A+ or one year of IT support experience
- Valid driver's license (you'll travel between sites)
- Must clear fingerprint background check

Salary: $22.40 - $28.10/hour on the classified schedule, plus state pension.`,
  },
  {
    id: "financial_analyst_pro_soccer_club",
    spec: ["finance.corporate_finance"],
    fn: [],
    not: ["sports.team_operations", "data.sports_analytics", "sales.sports_ticket_sales", "sports.fan_marketing"],
    ambiguous: false,
    text: `Financial Analyst
Bayport Kestrels FC | Bayport, FL

The Kestrels are a professional soccer club that also operates our 18,000-seat stadium for concerts and private events.

Responsibilities
- Build the annual operating budget with department heads (ticketing, partnerships, stadium operations, soccer)
- Prepare the monthly P&L, variance analysis and quarterly reforecasts for the CFO
- Model profitability for each event: matches, concerts and private rentals
- Track first-team payroll against the league's salary budget rules with Soccer Operations
- Support month-end close and board reporting decks

Requirements
- BA/BS in finance, accounting or economics; 1-2 years in FP&A, audit or banking
- Advanced Excel modeling; Adaptive or Anaplan a plus
- A love of sports helps but is not required

Salary: $70,000 - $80,000 plus season tickets.`,
  },

  // ---------------------------------------------------------------------------
  // Straightforward, outside marketing/tech (6)
  // ---------------------------------------------------------------------------
  {
    id: "patient_care_tech_med_surg",
    spec: ["nursing.patient_care_tech"],
    fn: [],
    not: ["medicine.pharmacy_technician", "medicine.physician", "health.healthcare_admin"],
    ambiguous: false,
    text: `Patient Care Technician - Med/Surg (Nights)
Calloway Regional Health | 36 hrs/week, 7p-7a

Responsibilities:
- Take and record vital signs, blood glucose and intake/output for 8-10 patients per shift
- Help patients bathe, use the bathroom, reposition and get out of bed safely
- Perform 12-lead EKGs and blood draws once trained and signed off
- Answer call lights and report changes in a patient's condition to the RN right away
- Restock supplies and keep rooms clean and safe

Requirements:
- Current CNA certification, OR completion of first semester of an accredited nursing program (nursing students encouraged to apply)
- BLS certification within 30 days of hire
- Able to lift up to 50 lbs

Pay: $19.50 - $24.00/hr + $3/hr night differential. Tuition assistance available.`,
  },
  {
    id: "hvac_install_helper",
    spec: ["hvac.installer"],
    fn: [],
    not: ["elec.residential", "plumb.service_repair", "construct.framing"],
    ambiguous: false,
    text: `HVAC Install Helper / Apprentice - No Experience Needed
Two Pines Heating & Air | Raleigh-Durham, NC

Family-owned residential heating and cooling contractor, 40 trucks on the road.

What you'll do:
- Help lead installers pull out old furnaces, air handlers and outdoor condensers
- Set new equipment, run line sets, and fabricate and connect sheet metal ductwork
- Load and unload equipment and keep the truck and job site clean
- Learn brazing, vacuum and system start-up procedures
- Work in attics and crawlspaces in all weather

What you need:
- Valid driver's license, clean driving record, reliable transportation to the shop
- Able to lift 75 lbs and work on ladders and roofs
- EPA 608 a plus (we'll pay for it if you don't have it)

$17 - $21/hr to start, paid apprenticeship classes, tools provided, raises every 6 months.`,
  },
  {
    id: "constituent_services_rep_state_senate",
    spec: ["legis.constituent_services"],
    fn: [],
    not: ["campaign.field_organizing", "polcomms.press_office", "ops.customer_support"],
    ambiguous: false,
    text: `Constituent Services Representative (District Office)
Office of State Senator Marisol Ventrano, 14th Senate District

About: The district office helps residents of the 14th District navigate state government.

Responsibilities
- Answer phones, emails and walk-ins from residents and open cases in the office's constituent database
- Help constituents with unemployment claims, DMV problems, Medicaid eligibility and delayed state tax refunds by working directly with state agency liaisons
- Follow up on open cases and close the loop with residents in writing
- Draft response letters to constituents about legislation for the Senator's review and signature
- Staff the Senator at community office hours and district events

Qualifications
- Bachelor's degree preferred; 0-2 years of experience
- Patience, empathy and an excellent phone manner; Spanish a plus
- Must live in or near the district

Salary: $42,000 - $48,000 with state benefits.`,
  },
  {
    id: "special_ed_paraprofessional",
    spec: ["teaching.paraprofessional"],
    fn: [],
    not: ["edu.admissions", "edu.student_affairs", "nursing.patient_care_tech"],
    ambiguous: false,
    text: `Paraprofessional - Special Education (Elementary)
Tamsin Hills Public Schools

Duties
- Support students with IEPs in a K-2 inclusion classroom and in the resource room
- Lead small reading and math groups using plans written by the special education teacher
- Carry out behavior intervention plans and collect daily data on student goals
- Help students with transitions, lunch, recess and personal care as needed
- Share observations with the classroom teacher and case manager

Requirements
- Associate degree, 48 college credits, OR a passing score on the ParaPro assessment
- Experience working with children (camp, tutoring, babysitting, coaching) preferred
- De-escalation training provided

$18.75/hour, 6.5 hours/day on the school-year calendar. Health insurance eligible.`,
  },
  {
    id: "research_associate_biotech_assays",
    spec: ["labsci.biotech_rd"],
    fn: [],
    not: ["labsci.clinical_lab", "health.clinical_research", "labsci.forensic_science", "medicine.pharmacist"],
    ambiguous: false,
    text: `Research Associate I, Discovery Biology
Aurelith Therapeutics | South San Francisco, CA (on-site)

Aurelith is a clinical-stage biotech developing antibody therapies for autoimmune disease.

Responsibilities
- Maintain mammalian cell lines (CHO, HEK293) and primary immune cells using aseptic technique
- Run cell-based and binding assays (ELISA, flow cytometry, MSD) to rank antibody candidates
- Analyze data in GraphPad Prism and FlowJo and present results at weekly team meetings
- Keep detailed, audit-ready records in our electronic lab notebook
- Order reagents and help keep the lab organized

Requirements
- BS or MS in biology, immunology, biochemistry or a related field; 0-2 years of experience, including academic lab work
- Hands-on mammalian cell culture experience required

Base salary: $75,000 - $88,000 + equity + annual bonus.`,
  },
  {
    id: "front_desk_agent_hotel",
    spec: ["hosp.hotel_operations"],
    fn: [],
    not: ["hosp.hotel_sales", "hosp.revenue_management", "hosp.hotel_investment", "events.social_weddings"],
    ambiguous: false,
    text: `Front Desk Agent (Guest Service Agent)
The Wrenfield Hotel | Savannah, GA

A 180-room boutique hotel in the historic district.

What you'll do
- Check guests in and out in our property management system; handle deposits, keys and room moves
- Answer the phone and guest requests, and send housekeeping and maintenance tickets to the right team
- Resolve complaints on the spot and log them for the manager on duty
- Recommend local restaurants and tours, and offer room upgrades at check-in
- Balance your cash drawer each shift and run night audit reports when covering overnights

What you need
- Customer service or hospitality experience preferred; hospitality students welcome
- Availability for weekends, holidays and rotating shifts

$15.50 - $17.00/hour + upsell incentives, free hotel nights across our sister properties.`,
  },

  // ---------------------------------------------------------------------------
  // Genuinely mixed (2)
  // ---------------------------------------------------------------------------
  {
    id: "marketing_ops_associate_dtc_startup",
    spec: [],
    fn: ["biz.ops", "mkt.social", "mkt.growth", "biz.support"],
    not: ["swe.backend", "vet.vet_technician", "agri.animal_science"],
    ambiguous: true,
    text: `Marketing & Operations Associate
Pebblecrust Pet Co. | Denver, CO

We're a 9-person startup making freeze-dried dog treats, sold online and in 300 independent pet stores.

What you'll do:
- Run our Instagram and TikTok: plan the content calendar, shoot product content, answer DMs
- Send the weekly email campaign and manage our online store (product listings, discount codes)
- Count inventory with our 3PL and place packaging reorders
- Handle customer service tickets: lost packages, refunds, subscription changes
- Reconcile store payouts and prep monthly bookkeeping documents for our outside accountant
- Plan our booths at farmers markets and pet expos

What you need:
- You like switching between ten different things in a day
- Some experience with social media or e-commerce; basic Excel/Sheets

$50,000 - $55,000 + equity. Dogs welcome in the office.`,
  },
  {
    id: "comms_development_associate_nonprofit",
    spec: [],
    fn: ["impact.fundraising", "mkt.social", "comms.pr", "comms.public_affairs"],
    not: ["swe.frontend", "accounting.external_audit", "hosp.culinary_management"],
    ambiguous: true,
    text: `Communications & Development Associate
Common Pantry Alliance | Milwaukee, WI

Common Pantry Alliance supports a network of 30 neighborhood food pantries.

Responsibilities
- Write and lay out the monthly e-newsletter and post 4-5 times a week across our social channels
- Draft press releases and pitch local TV and radio for the holiday food drive
- Enter and acknowledge donations in our donor database and send thank-you letters within 48 hours
- Research foundations and draft letters of inquiry and grant reports with the Development Director
- Keep website content and the annual report up to date

Qualifications
- Bachelor's degree and excellent writing skills
- Canva and an email platform; donor database experience a plus

$44,000 - $48,000, full-time with benefits.`,
  },

  // ---------------------------------------------------------------------------
  // Short or vague (2)
  // ---------------------------------------------------------------------------
  {
    id: "vague_entry_level_associate",
    spec: [],
    fn: ["sales.consumer", "sales.new_business", "sales.field"],
    not: ["swe.backend", "nursing.bedside_rn", "labsci.biotech_rd"],
    ambiguous: true,
    text: `Entry Level Associate - Immediate Openings!
Kestrelgate Group, Inc.

We are expanding and looking for motivated, competitive people ready to grow with our team. No experience necessary - full paid training provided.
Fast track to management for top performers. Weekly pay + bonuses.`,
  },
  {
    id: "vague_operations_intern",
    spec: [],
    fn: ["biz.ops", "biz.site_ops", "supply.logistics"],
    not: ["nursing.bedside_rn", "film.camera_lighting", "teaching.elementary"],
    ambiguous: true,
    text: `Operations Intern (Summer 2027)
Tallow & Finch Co.

Support the operations team on a variety of projects across the business.
Help improve processes and keep things running smoothly.
Strong Excel and communication skills preferred.`,
  },
];
