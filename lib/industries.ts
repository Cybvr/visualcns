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
  body: "At VisualCNS we build the software and then run it with you, so what you see on this page is the system we would put in front of your team, not a mock-up.",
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
      "The US Bureau of Labor Statistics finds that about one in five new businesses closes within its first year, and CB Insights puts the failure rate among technology startups at around 70 percent. The usual cause is not the technology but a product nobody needed yet, which is a question the market answers quickly once there is something to sell.",
      "The work that decides it is unglamorous. You need a site that explains the offer, a way to take payment and a way for people to find you, and most founders build all three at night while running the business during the day.",
      "The products here cover those three jobs from one account. Start with the site, add the store when someone asks to buy, and turn on marketing once you know which message lands.",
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
      "Online selling is no longer a side channel. UNCTAD has e-commerce at roughly 22 percent of global retail sales, and the same report shows digital trade growing faster than retail overall.",
      "Getting someone to checkout is the cheap part. Cart abandonment sits near 70 percent worldwide, and the common causes are avoidable: forced account creation, unclear costs, slow pages and a checkout that behaves differently from what the buyer expects.",
      "The products here cover the path from being found to being paid and recorded. They share one customer record, so a sale in the store shows up next to the emails, the questions and the next campaign.",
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
      "A firm that sells expertise spends its money on people, and a lot of their day goes somewhere other than the client. McKinsey's research found that employees spend around 1.8 hours a day looking for information or for the colleague who has it, which is roughly a fifth of the working week.",
      "The paperwork compounds it. APQC's benchmark for accounts payable puts the median cost of processing a single invoice at about 21 dollars, and that figure assumes a dedicated finance team. Smaller firms pay more per document because the same person does everything.",
      "The products here keep the client-facing work and the back office on one account. Clients get a site and a portal, the office gets a visitor record, and documents that need checking are checked before they leave.",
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
      "Creative work is regularly interrupted by the work around it. McKinsey's research suggests people spend close to a fifth of the week looking for information or chasing colleagues, and on a creative team that shows up as approval chains, lost files and the wrong version of a document.",
      "Publishing adds another round of checks. Originality, grammar and structure are the three things that most often send a deck, report or article back for revision, and none of them are the part the team was hired for.",
      "The products here take the scheduling, the checks and the admin. The decisions stay with the people whose names are on the work.",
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
      "Compliance has become one of the largest line items in financial services. Benchmark work puts compliance at 13 to 19 percent of operating costs, and Deloitte reports that banks' spending on it has risen by more than 60 percent since the financial crisis.",
      "Currency is a second exposure. On a large import or export order, a move of a few percent takes a quarter's margin, and most small treasury teams still track it on a spreadsheet that one person maintains.",
      "The products here screen the counterparties, watch the rates you set and keep the evidence with the file, so the next review starts from records rather than from scratch.",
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
      "The World Bank's Doing Business data put documentary compliance for imports in Nigeria at about 96 hours, against 3.4 hours in high-income OECD economies. Most of that time is not transport.",
      "It is paperwork. A study of manifest filings found error rates as high as 90 percent, and each correction costs around half a day before the cargo can be cleared.",
      "The products here check the documents before dispatch and watch the rates while the goods are in transit, so the border is a formality rather than a surprise.",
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
      "Legal work is mostly reading, and the reading is expensive. McKinsey's research found employees spend around 1.8 hours a day looking for information, and in a law firm a good share of that is finding the right version of a document.",
      "Due diligence adds a second layer. You need to know who the counterparty is, what they are subject to, and whether the writing in front of you is original.",
      "The products here run those checks and keep the results with the file, so a review starts from evidence rather than a blank page.",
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
