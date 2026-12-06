// Representative job postings for the classifier, weighted toward look-alike roles (similar titles, different work,
// or same work, different title). All companies are made up. Each case says which specializations are right
// (spec), which functions are acceptable when the spec is a judgment call (fn), and which answers are wrong (not).
// ambiguous: the posting genuinely mixes jobs, so the classifier must NOT be confident.
export const POSTINGS = [
  { id: "pmm_b2b", spec: ["brand.product_marketing"], not: ["pm.core_product", "pm.b2b_saas"], text: `Associate Product Marketing Manager
Northwind Analytics · Remote (US) · Full-time
About the role
- Own positioning and messaging for two product lines and keep it consistent across web, sales decks and in-app
- Plan and run feature launches with product managers: launch tiers, timelines, launch emails and release notes
- Build sales enablement: pitch decks, battlecards, objection handling and a monthly enablement session for reps
- Interview customers and write case studies that show the product's value
- Track competitors' pricing and releases and turn it into competitive briefs
- Report on launch results: pipeline influenced, feature adoption and win rates
Qualifications
- 1-2 years in product marketing, marketing or consulting at a B2B software company
- Excellent writing; you can explain a technical feature in one sentence
- Comfortable with data in spreadsheets
Salary: $85,000 - $100,000` },

  { id: "apm", spec: ["pm.core_product", "pm.growth_pm"], fn: ["product.pm"], not: ["brand.product_marketing"], text: `Associate Product Manager
Pine Fitness App · New York, NY
What you'll do
- Write product requirement docs and user stories for new features in our workout app
- Prioritize the backlog and run sprint planning with engineering and design
- Define success metrics, design A/B tests and read the results with our analysts
- Talk to users every week and turn their problems into roadmap ideas
- Make trade-off calls on scope so features ship on time
What we're looking for
- 0-2 years of experience; CS, engineering or business degree
- Strong analytical skills (SQL a plus) and clear written communication
- You've shipped something: a side project, a club app, or an internship feature` },

  { id: "brand_abm", spec: ["brand.brand_management"], not: ["visual.brand_identity", "brand.product_marketing"], text: `Assistant Brand Manager, Salty Snacks
Crunchwell Foods · Chicago, IL
Responsibilities
- Help manage the P&L for a $200M snack brand: volume forecasts, pricing and trade promotion spend
- Pull weekly Circana scan data and explain why market share moved by retailer and by pack size
- Partner with sales on retailer promotions and with supply chain on forecasts
- Brief the creative and media agencies and manage the annual brand plan calendar
- Lead one innovation project from consumer concept test to shelf
- Track brand health (awareness, consideration, purchase) from the quarterly tracker
Requirements
- MBA or 2+ years of CPG brand, sales or consulting experience
- Strong Excel and analytical skills; comfortable with syndicated data` },

  { id: "agency_ae", spec: ["agency.account_management"], not: ["sales.account_executive", "sales.sales_development"], text: `Account Executive
Blue Lantern Creative (advertising agency) · Los Angeles, CA
About Blue Lantern
We are an independent creative agency making campaigns for beverage, beauty and tech brands.
What you'll do
- Be the day-to-day contact for two client brands: calls, status reports and next steps
- Write creative briefs with strategy and walk the creative team through them
- Keep campaigns on time and on budget: timelines, scopes of work and estimates
- Present creative work to clients with the creative directors and gather feedback
- Coordinate with production, media and the client's legal team before launch
What you bring
- 1-3 years of agency account management experience
- Organized, calm under pressure and great at client relationships` },

  { id: "saas_ae", spec: ["sales.account_executive"], not: ["agency.account_management"], text: `Account Executive, Mid-Market
Ledgerly (B2B payments software) · Austin, TX
The role
- Own the full sales cycle from first call to signed contract for mid-market companies
- Run discovery calls and product demos for finance teams
- Build and manage your pipeline in Salesforce and forecast accurately every week
- Negotiate pricing and contract terms with procurement and close deals
- Hit a quarterly quota of new annual recurring revenue
Requirements
- 1-3 years of closing experience in SaaS sales, or a strong SDR track record
- Competitive, coachable and comfortable with rejection
Compensation: $70,000 base + commission (OTE $140,000)` },

  { id: "sdr", spec: ["sales.sales_development"], not: ["sales.account_executive", "recruit.sourcing"], text: `Sales Development Representative
Fieldnote CRM · Denver, CO
What you'll do
- Make 60+ cold calls and send personalized emails and LinkedIn messages every day
- Research target accounts and find the right contacts
- Qualify inbound leads and book discovery meetings for account executives
- Log every touch in Salesforce and Outreach
- Hit a monthly quota of qualified meetings
About you
- Bachelor's degree or equivalent experience
- Resilient, curious and good on the phone
Pay: $55,000 base + commission` },

  { id: "data_analyst", spec: ["data.business_intelligence"], fn: ["data.analytics"], not: ["data.data_science", "data.data_engineering"], text: `Data Analyst, Merchandising
Harbor & Pine (retail) · Seattle, WA
Responsibilities
- Write SQL to pull sales, inventory and margin data for the merchandising team
- Build and maintain Tableau dashboards for weekly business reviews
- Answer ad hoc questions such as why a category missed plan last week
- Automate recurring reports and check the numbers before leaders see them
- Present findings and recommendations to buyers and planners
Qualifications
- Strong SQL and Excel; Tableau or Power BI
- Clear communicator who can explain numbers to non-technical teams` },

  { id: "data_scientist", spec: ["data.data_science"], not: ["data.business_intelligence", "ai.ml_engineering"], text: `Data Scientist
Orbit Telecom · Remote
What you'll work on
- Build models that predict which customers will cancel and why
- Design experiments and measure the impact of retention offers
- Use Python (pandas, scikit-learn) and statistics to test hypotheses
- Work with engineers to put models into production and monitor drift
- Explain model results and trade-offs to marketing and finance leaders
Requirements
- MS in statistics, computer science or a quantitative field, or BS + 2 years
- Strong Python and SQL; regression, classification and causal inference` },

  { id: "data_engineer", spec: ["data.data_engineering"], not: ["data.business_intelligence", "data.data_science"], text: `Data Engineer
Kestrel Logistics · Chicago, IL
What you'll do
- Build and maintain batch and streaming pipelines with Airflow, Spark and Kafka
- Ingest data from internal services and third-party APIs into our Snowflake warehouse
- Own data quality checks, alerting and pipeline reliability
- Optimize slow jobs and manage cloud infrastructure costs on AWS
- Work with analytics engineers and data scientists on data models they depend on
Qualifications
- 2+ years of Python and SQL in production data systems
- Experience with orchestration, distributed processing and cloud data platforms` },

  { id: "analytics_engineer", spec: ["data.analytics_engineering"], not: ["data.data_science"], text: `Analytics Engineer
Brightside Health · Remote
Responsibilities
- Turn raw tables into clean, tested models in dbt that analysts can trust
- Write and review SQL transformations in Snowflake
- Document metrics definitions and maintain our semantic layer
- Add tests and data contracts so dashboards don't break silently
- Partner with analysts to understand what questions the data must answer
Requirements
- Advanced SQL; dbt experience
- Understanding of dimensional modeling and version control (git)` },

  { id: "product_designer", spec: ["ux.product_design"], not: ["visual.marketing_design", "visual.brand_identity"], text: `Product Designer
Tandem Banking App · San Francisco, CA
What you'll do
- Design end-to-end flows for onboarding and payments: user flows, wireframes and prototypes
- Run usability tests with customers and iterate on what you learn
- Work daily with product managers and engineers from discovery to launch
- Contribute components to our design system in Figma
- Present design decisions and the reasoning behind them
What we look for
- Portfolio showing interaction design and problem solving
- 2+ years designing digital products; Figma` },

  { id: "ui_designer", spec: ["ux.ui_visual_design", "ux.design_systems"], fn: ["design.ux"], not: ["visual.marketing_design"], text: `UI Designer
Lumen Studio · Remote
The role
- Create high-fidelity screens for our iOS and web apps
- Own visual details: typography, color, spacing, icons and illustration style
- Build and maintain the component library and UI kit in Figma
- Hand off specs and redlines to engineers and check the build matches
- Keep visual consistency across every product surface
Requirements
- Strong visual design portfolio for apps
- Expert in Figma, auto layout and variants` },

  { id: "ux_researcher", spec: ["ux.ux_research"], not: ["brand.consumer_insights", "research.market_research"], text: `UX Researcher
Cartwheel (travel booking app) · Boston, MA
What you'll do
- Plan and run user interviews, usability tests and diary studies
- Synthesize findings into insights, journey maps and recommendations for product teams
- Partner with designers and PMs to decide what to learn before they build
- Run quick unmoderated tests on prototypes in UserTesting and Maze
- Share research in readouts and keep the research repository up to date
Qualifications
- Degree in HCI, psychology, anthropology or similar
- Experience with qualitative methods; surveys a plus` },

  { id: "graphic_designer", spec: ["visual.marketing_design"], not: ["ux.product_design", "visual.brand_identity"], text: `Graphic Designer, Marketing
Sunday Candle Co. · Brooklyn, NY
What you'll do
- Design social posts, email banners, web graphics and paid ad creative every week
- Make print pieces: in-store signage, packaging inserts and lookbooks
- Follow and protect our brand guidelines across every asset
- Resize and adapt campaign key art into dozens of formats on deadline
- Work with the marketing team on briefs and turn around feedback quickly
Requirements
- Portfolio of marketing and social design
- Adobe Creative Suite (Photoshop, Illustrator, InDesign); Figma a plus` },

  { id: "recruiter", spec: ["recruit.corporate_recruiting", "recruit.sourcing"], fn: ["people.recruiting"], not: ["people.hr_generalist", "sales.sales_development"], text: `Technical Recruiter
Quarry Software · Remote
What you'll do
- Run full-cycle recruiting for engineering and product roles
- Source candidates on LinkedIn and GitHub and write outreach that gets replies
- Screen candidates, coordinate interview loops and debrief with hiring managers
- Manage offers and close candidates
- Keep the pipeline clean in Greenhouse and report on time to hire
Requirements
- 1-3 years of recruiting experience (agency or in-house)
- Strong communicator, organized, comfortable with a high volume of conversations` },

  { id: "hr_generalist", spec: ["people.hr_generalist", "people.people_ops"], fn: ["people.hr"], not: ["recruit.corporate_recruiting"], text: `HR Generalist
Maple Health Clinics · Columbus, OH
Responsibilities
- Be the first point of contact for employee questions on policies, pay and benefits
- Handle employee relations issues and investigations with managers
- Run onboarding and offboarding and keep HRIS records accurate
- Administer leaves of absence, open enrollment and FMLA
- Keep us compliant with employment law and update the handbook
Qualifications
- 2+ years in HR; SHRM-CP or PHR a plus
- Discreet, fair and organized` },

  // a generalist coordinator: the calendar-and-channels job is integrated campaign marketing
  { id: "fashion_mkt_coord", spec: ["brand.integrated_campaigns"], fn: ["mkt.social", "mkt.creator", "mkt.campaigns", "mkt.experiential", "mkt.brand"], not: ["fashion.apparel_design", "fashion.buying"], text: `Marketing Coordinator
Ivy Lane (women's fashion brand) · New York, NY
What you'll do
- Keep the marketing calendar: launches, emails, social posts and events
- Coordinate influencer gifting and track posts
- Help plan photo shoots for lookbooks and the website
- Support pop-up events and store openings
- Pull weekly results from social, email and site traffic
Requirements
- 1-2 years of marketing experience, fashion preferred
- Super organized, great taste, strong writer` },

  { id: "fashion_buyer", spec: ["fashion.buying", "supply.retail_buying"], fn: ["supply.merchandising"], not: ["fashion.apparel_design", "brand.brand_management"], text: `Assistant Buyer, Women's Contemporary
Lindell & Co. (department store) · New York, NY
Responsibilities
- Analyze weekly sell-through and recommend markdowns and reorders
- Write purchase orders and follow up with vendors on deliveries
- Attend market appointments and help choose the assortment for next season
- Negotiate costs, margin support and return terms with vendors
- Partner with planning on open-to-buy and with allocation on store distribution
Requirements
- 1-2 years in buying, planning or retail; strong Excel
- Passion for fashion and a sharp eye for what sells` },

  { id: "merch_planner", spec: ["fashion.merchandise_planning"], fn: ["supply.merchandising"], not: ["fashion.apparel_design"], text: `Merchandise Planner
Coastline Outfitters · San Diego, CA
What you'll do
- Build seasonal sales, inventory and margin plans by category and channel
- Manage open-to-buy and weekly reforecasts in season
- Forecast demand and recommend chase buys or cuts
- Partner with buyers on assortment depth and with allocation on store flow
- Present weekly business reviews with what is selling and what is not
Requirements
- 2+ years in merchandise planning or allocation
- Advanced Excel; experience with planning systems` },

  { id: "fashion_designer", spec: ["fashion.apparel_design", "fashion.technical_design"], fn: ["design.fashion"], not: ["fashion.buying", "visual.marketing_design"], text: `Assistant Designer, Knits
Willow Row Apparel · Los Angeles, CA
Responsibilities
- Research trends and build mood boards for each season
- Sketch and create CADs in Illustrator for tops and dresses
- Build tech packs and work with technical design on fit comments
- Source fabrics and trims and track lab dips and strike-offs
- Attend fittings and communicate changes to overseas factories
Requirements
- BFA in fashion design
- Strong Illustrator and sketching skills; knowledge of knit construction` },

  { id: "political_social", spec: ["polcomms.digital_comms", "campaign.digital", "social.organic_social"], fn: ["mkt.social", "impact.fundraising", "comms.public_affairs"], not: ["brand.brand_management"], text: `Social Media Manager
Rivera for Congress · Phoenix, AZ
What you'll do
- Write and post daily content on X, Instagram and TikTok about the candidate and the race
- Film and edit short videos at events and town halls
- Turn the news of the day into rapid response posts within minutes
- Grow followers and track engagement, and report what is working
- Work with the press team so messaging matches what the candidate says on the record
Requirements
- Experience running social for a campaign, cause or brand
- Fast, accurate writer who can stay on message` },

  { id: "ops_analyst", spec: ["strategy.strategy_ops", "ops.process_improvement"], fn: ["biz.ops"], not: ["cyber.soc_analysis"], text: `Operations Analyst
Fernway Delivery · Atlanta, GA
Responsibilities
- Track weekly operating metrics like on-time rate and cost per order and explain changes
- Dig into root causes when a market misses its targets
- Map current processes and recommend fixes, then help roll them out
- Build reports and dashboards for the operations leadership team
- Write SOPs and train teams on new processes
Requirements
- 1-2 years in operations, consulting or analytics
- Strong Excel/Sheets and SQL; structured problem solving` },

  { id: "consulting_ba", spec: ["consult.strategy", "consult.operations"], fn: ["biz.consulting"], not: ["data.business_intelligence"], text: `Business Analyst
Granite Partners (management consulting) · Boston, MA
What you'll do
- Work on client teams solving growth and cost problems for Fortune 500 companies
- Build Excel models and analyses that answer one key question at a time
- Interview client experts and synthesize findings into slides
- Present recommendations to client executives with your manager
- Work on new industries every few months
Requirements
- Bachelor's degree with a strong academic record
- Structured thinking, strong Excel and PowerPoint` },

  { id: "social_beauty", spec: ["social.organic_social", "social.community_management", "social.social_video"], fn: ["mkt.social"], not: ["beauty.retail_beauty_advisor", "hosp.beauty"], text: `Social Media Coordinator
Glossary Skincare · Remote
What you'll do
- Post every day on TikTok and Instagram and keep the content calendar
- Reply to comments and DMs in our brand voice
- Spot trends and sounds early and turn them into posts the same day
- Film and edit quick product videos and behind-the-scenes content
- Report weekly on reach, engagement and follower growth
Requirements
- You live on TikTok and know what makes people stop scrolling
- CapCut or Premiere; strong writing` },

  { id: "influencer", spec: ["creator.creator_partnerships", "creator.influencer_seeding"], fn: ["mkt.creator"], not: ["creator.talent_management"], text: `Influencer Marketing Coordinator
Kindred Kitchen (cookware brand) · Remote
Responsibilities
- Find creators who fit the brand and build relationships with them
- Negotiate rates and deliverables and manage contracts and usage rights
- Run product seeding: shipping lists, follow-ups and tracking who posts
- Track campaign performance in CreatorIQ and report on reach and sales
- Brief creators and review content before it goes live
Requirements
- 1-2 years in influencer or social marketing
- Organized and good at negotiation` },

  { id: "paid_social", spec: ["social.paid_social"], fn: ["mkt.growth"], not: ["growth.paid_search", "social.organic_social"], text: `Paid Social Specialist
Oakmoss Home (DTC) · Remote
What you'll do
- Build and manage campaigns on Meta and TikTok Ads Manager
- Set budgets, audiences and bids and optimize to ROAS and CPA targets
- Run creative tests with the design team and kill what doesn't work
- Report weekly on spend, conversions and return on ad spend
- Set up tracking with the pixel and conversions API
Requirements
- 1-3 years managing paid social budgets
- Analytical; comfortable in spreadsheets` },

  { id: "paid_search", spec: ["growth.paid_search"], fn: ["mkt.growth"], not: ["social.paid_social", "growth.seo"], text: `PPC Specialist
Trailhead Gear · Salt Lake City, UT
What you'll do
- Manage Google Ads and Microsoft Ads search and Shopping campaigns
- Do keyword research, write ad copy and manage negative keywords
- Optimize bids and budgets to hit cost-per-acquisition goals
- Keep the Merchant Center product feed clean and approved
- Set up conversion tracking and report results weekly
Requirements
- 1-2 years in paid search; Google Ads certification a plus
- Excel and analytics skills` },

  { id: "seo", spec: ["growth.seo"], fn: ["mkt.growth"], not: ["social.content_marketing", "growth.paid_search"], text: `SEO Specialist
Homestead Recipes · Remote
Responsibilities
- Run technical SEO audits: crawl errors, site speed, indexing and structured data
- Do keyword research and map keywords to pages
- Optimize titles, meta descriptions, headers and internal links
- Monitor rankings and traffic in Google Search Console and GA4
- Work with developers to fix technical issues
Requirements
- 2+ years in SEO; Screaming Frog, Ahrefs or Semrush` },

  { id: "lifestyle_pr", spec: ["comms.lifestyle_pr", "comms.media_relations"], fn: ["comms.pr"], not: ["polcomms.press_office", "social.organic_social"], text: `PR Coordinator
Velvet Rope Communications (lifestyle PR agency) · New York, NY
What you'll do
- Build media lists and pitch fashion, beauty and lifestyle editors
- Write press releases and press kits for product launches
- Send samples to editors and track coverage
- Pull coverage reports for clients every month
- Support press events and desksides
Requirements
- 1 year of PR agency experience or internships
- Strong writer who reads magazines and follows editors` },

  { id: "press_sec", spec: ["polcomms.press_office"], fn: ["comms.public_affairs"], not: ["comms.lifestyle_pr", "advocacy.advocacy_communications"], text: `Deputy Press Secretary
Office of Congresswoman Dana Hill · Washington, DC
Responsibilities
- Respond to reporters' questions quickly and accurately on behalf of the Congresswoman
- Draft press releases, statements and talking points
- Send daily news clips to staff and track coverage
- Staff the member at media availabilities and interviews
- Coordinate with legislative staff on bill announcements
Requirements
- Experience on Capitol Hill, a campaign or in political communications
- Excellent writing under deadline pressure` },

  { id: "pharm_tech", spec: ["medicine.pharmacy_technician"], fn: ["health.pharmacy"], not: ["medicine.pharmacist", "labsci.clinical_lab"], text: `Pharmacy Technician
Corner Drug Pharmacy · Tampa, FL
What you'll do
- Fill prescriptions: count, pour, label and check medications for the pharmacist's review
- Enter prescriptions and process insurance claims and rejections
- Help customers at pickup and the drive-through
- Manage inventory and order medications
- Keep the pharmacy clean and compliant
Requirements
- State pharmacy technician registration; PTCB certification preferred
- Accurate, friendly and fast` },

  { id: "game_qa", spec: ["games.qa_testing"], not: ["swe.qa_automation"], text: `QA Tester
Lantern Bay Games · Austin, TX
What you'll do
- Play early builds of our next action game to find bugs
- Reproduce issues and write clear bug reports in Jira with steps and video
- Run test passes, regression tests and checklists before each milestone
- Verify fixes and flag gameplay or balance problems to designers
- Test on PC, PlayStation and Xbox
Requirements
- Love of games and an eye for detail
- Clear writer; patient with repetitive testing` },

  { id: "qa_automation", spec: ["swe.qa_automation"], not: ["games.qa_testing"], text: `QA Automation Engineer
Saltbox Software · Remote
Responsibilities
- Write and maintain automated end-to-end tests with Playwright and Selenium
- Build API test suites and run them in the CI pipeline
- Work with developers to make features testable
- Track flaky tests and improve test infrastructure
- Report quality metrics before every release
Requirements
- 2+ years of test automation in Python, Java or TypeScript
- Experience with CI tools like GitHub Actions or Jenkins` },

  { id: "sales_engineer", spec: ["sales.sales_engineering"], not: ["itsupport.solutions_architecture"], text: `Sales Engineer
Vaultline Security · Remote
What you'll do
- Run technical demos and proofs of concept for prospects with account executives
- Answer security questionnaires and RFPs
- Understand each customer's systems and show how our product fits
- Pass product feedback from deals to the product team
- Help close deals and hit the team's revenue target
Requirements
- 2+ years in a technical role (IT, engineering or support) and comfort presenting
- Knowledge of networking and cloud security` },

  { id: "startup_generalist", ambiguous: true, fn: ["biz.ops", "mkt.social", "mkt.campaigns", "mkt.experiential", "sales.ops", "biz.strategy"], text: `Marketing & Operations Intern
Pebble (seed-stage startup) · San Francisco, CA
What you'll do
- Write a few social posts each week
- Keep the CRM up to date
- Research competitors
- Help plan our community events
- Help improve internal processes as we grow
Requirements
- Curious, scrappy and organized` },
];
