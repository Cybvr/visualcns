/** The industry a company picks from on its profile. Kept as plain strings, so it reads and sorts fine wherever it's shown. */
export const INDUSTRIES = [
  "Agriculture",
  "Automotive",
  "Banking & Finance",
  "Construction & Real Estate",
  "Consulting",
  "Consumer Goods",
  "Education",
  "Energy & Utilities",
  "Entertainment & Media",
  "Fashion & Apparel",
  "Fintech",
  "Food & Beverage",
  "Government & Public Sector",
  "Healthcare",
  "Hospitality & Tourism",
  "Insurance",
  "Legal Services",
  "Logistics & Transportation",
  "Manufacturing",
  "Marketing & Advertising",
  "Non-profit",
  "Oil & Gas",
  "Pharmaceuticals",
  "Professional Services",
  "Retail & E-commerce",
  "Sports",
  "Technology",
  "Telecommunications",
  "Other",
] as const

export type CompanyIndustry = (typeof INDUSTRIES)[number]

export interface Industry {
  slug: string
  name: string
  /** Short line used in lists and metadata. */
  description: string
  /** The banner's headline above the description. */
  headline: string
  /** What the numbers say and why the products matter, one string per paragraph. */
  body: string[]
  /** The closing line under the body, with the call to action that follows it. */
  outro: { body: string; ctaLabel: string; ctaHref: string }
  /** Where the figures in the body come from. */
  sources?: Array<{ label: string; href: string }>
}

/** The line every industry page closes on, and the way in from there. */
const industryOutro = {
  body: "VisualCNS puts modern operating software within reach of businesses that need practical tools without enterprise overhead. Teams should not have to pick between winning customers and staying compliant, solvent, and safe. We build modular software you can adopt as you grow and stick around until the work actually improves. Dream. Execute.",
  ctaLabel: "Book a demo",
  ctaHref: "/contact",
}

/** Industries used by the marketing site’s directory and detail pages. */
export const industries: Industry[] = [
  {
    slug: "startups",
    name: "Startups",
    description: "You can get a website, a store and a way to be found before you hire anyone.",
    headline: "Ship the first version before you hire for it.",
    outro: industryOutro,
    body: [
      "US Bureau of Labor Statistics data shows roughly one in five new businesses shuts down in its first year, and CB Insights puts tech startup failure around 70 percent. Most of the time it comes down to building something people do not want enough to buy yet, which you only find out by putting an offer in front of real buyers.",
      "Early on, founders usually end up wiring together a landing page, payments, and basic search visibility late at night while running everything else during the day.",
      "These tools put those basics under one login. You can launch the site first, add checkout when buyers show up, and push marketing once you see which pitch gets traction.",
    ],
    sources: [
      { label: "US Bureau of Labor Statistics, business survival rates", href: "https://www.bls.gov/bdm/bdmage.htm" },
      { label: "CB Insights, why startups fail", href: "https://www.cbinsights.com/research/startup-failure-reasons-top/" },
    ],
  },
  {
    slug: "commerce",
    name: "Commerce",
    description: "You get a storefront, checkout, payments and the customer records that go with them.",
    headline: "Sell and market from the same place you keep the records.",
    outro: industryOutro,
    body: [
      "UNCTAD estimates e-commerce makes up around 22 percent of global retail sales, with digital trade outpacing broader retail growth.",
      "Driving traffic is only half the battle when global cart abandonment hovers near 70 percent. Forced logins, surprise fees, sluggish pages, and clunky checkout flows lose buyers right at the finish line.",
      "Here, discovery, checkout, payments, and customer data live in one system. When someone buys, that order sits right next to their emails, support threads, and follow-up campaigns.",
    ],
    sources: [
      { label: "UNCTAD, e-commerce and digital trade", href: "https://unctad.org/topic/ecommerce-and-digital-economy" },
      { label: "Statista, global cart abandonment rate", href: "https://www.statista.com/statistics/477804/online-shopping-cart-abandonment-rate-worldwide/" },
    ],
  },
  {
    slug: "professional-services",
    name: "Professional Services",
    description: "You get the website, client portal and internal tools that a firm selling expertise runs on.",
    headline: "Keep the client side and the office side together.",
    outro: industryOutro,
    body: [
      "Service firms live and die by billable time, yet McKinsey research indicates employees spend about 1.8 hours a day—close to a fifth of the workweek—hunting for information or tracking down whoever has it.",
      "Back-office overhead eats into that further. APQC benchmarks put median accounts payable processing at roughly $21 per invoice for teams with dedicated finance staff, and lean firms often absorb even more manual work per bill.",
      "This setup connects client-facing tools with internal operations on one account: a site and portal for clients, visitor logs at the office, and document checks before files go out.",
    ],
    sources: [
      { label: "McKinsey, the social economy", href: "https://www.mckinsey.com/industries/technology-media-and-telecommunications/our-insights/the-social-economy" },
      { label: "APQC, process benchmarks", href: "https://www.apqc.org/" },
    ],
  },
  {
    slug: "creative-teams",
    name: "Creative Teams",
    description: "You get the tools a creative team needs to make the work and get it in front of people.",
    headline: "Spend your time on the work instead of the admin.",
    outro: industryOutro,
    body: [
      "McKinsey's findings on time lost searching for information or chasing coworkers—roughly a fifth of a week—hit creative teams hard through stalled approvals, scattered assets, and outdated drafts.",
      "Before anything ships, teams also get bogged down checking originality, grammar, and structure across decks, reports, and copy.",
      "These tools handle scheduling, routine checks, and operational busywork so the people making the work keep control over the creative calls.",
    ],
    sources: [
      { label: "McKinsey, the social economy", href: "https://www.mckinsey.com/industries/technology-media-and-telecommunications/our-insights/the-social-economy" },
    ],
  },
  {
    slug: "finance",
    name: "Financial Services",
    description: "You can watch rates, screen counterparties and keep the evidence in one place.",
    headline: "Watch the numbers that move your margins.",
    outro: industryOutro,
    body: [
      "Compliance eats up a huge share of operating budgets—benchmarks often land between 13 and 19 percent, and Deloitte notes bank compliance spending has climbed more than 60 percent since the financial crisis.",
      "FX swings add extra pressure on cross-border deals, where a few percentage points can wipe out thin margins—especially when small teams still rely on one-off spreadsheets.",
      "Here you can screen counterparties, monitor target rates, and attach audit evidence directly to each file so reviews build on existing records.",
    ],
    sources: [
      { label: "Deloitte, risk and financial advisory", href: "https://www.deloitte.com/global/en/services/risk-advisory.html" },
      { label: "Benchmark notes on compliance cost", href: "https://www.naltilia.com/resources/blog/costbenefit-analysis-of-compliance" },
    ],
  },
  {
    slug: "logistics",
    name: "Logistics & Transportation",
    description: "You get the paperwork checked and the rates watched before the freight moves.",
    headline: "Clear customs before the freight moves.",
    outro: industryOutro,
    body: [
      "World Bank Doing Business data showed import documentary compliance taking around 96 hours in Nigeria compared to 3.4 hours in high-income OECD economies, largely tied up in border and paperwork steps rather than road or sea miles.",
      "Manifest mistakes slow things down even more—one study found error rates up to 90 percent, with fixes taking roughly half a day before cargo clears.",
      "Catching paperwork issues early and tracking rates in transit helps keep shipments moving without last-minute border snags.",
    ],
    sources: [
      { label: "World Bank, Doing Business: trading across borders", href: "https://archive.doingbusiness.org/en/data/exploretopics/trading-across-borders" },
      { label: "Study of manifest errors and clearance time", href: "https://wtocentre.iift.ac.in/study/TF%20Final%20Study%20Report%202.pdf" },
    ],
  },
  {
    slug: "legal",
    name: "Legal Services",
    description: "You can check who you are dealing with and whether the writing holds up before you rely on it.",
    headline: "Check the record before you rely on it.",
    outro: industryOutro,
    body: [
      "Legal work leans heavily on document review, where time spent tracking down files or verifying versions—alongside the ~1.8 hours a day McKinsey associates with searching for information—adds up fast.",
      "Vetting parties and checking text originality or exposure takes extra care before you sign off or rely on a draft.",
      "These tools run those checks and store findings alongside the matter file so reviews start with verified context.",
    ],
    sources: [
      { label: "McKinsey, the social economy", href: "https://www.mckinsey.com/industries/technology-media-and-telecommunications/our-insights/the-social-economy" },
    ],
  },
]

export function getIndustries(): Industry[] {
  return industries
}

export function getIndustryBySlug(slug: string): Industry | undefined {
  return industries.find((industry) => industry.slug === slug)
}