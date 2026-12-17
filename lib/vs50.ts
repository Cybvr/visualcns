/**
 * VS50: fifty people changing how startups are built and run.
 * Honorees are added here as they are confirmed. Until a slot has a name it
 * shows as "To be announced" on /vs50.
 */
export type Vs50Honoree = {
  /** The VS50 year this person was named in. */
  year: number
  name: string
  company: string
  role: string
  /** One or two sentences on what they changed. */
  note: string
  imageUrl?: string
  link?: string
  sourceUrl?: string
}

export type Vs50Category = {
  /** The VS50 year this group belongs to. */
  year: number
  slug: string
  title: string
  description: string
  honorees: Vs50Honoree[]
}

/** The year shown on /vs50. */
export const VS50_YEAR = 2026
export const VS50_2017_COVER = "/vs50/2017-cover.png"
export const VS50_2026_COVER = "/vs50/2026-cover.png"
export const VS50_TOTAL = 50
export const VS50_PER_CATEGORY = 10

export const vs50Categories: Vs50Category[] = [
  {
    year: 2026,
    slug: "founders",
    title: "Founders",
    description: "People who started something new and made it work.",
    honorees: [
      {
        year: 2026,
        name: "Tosin Eniolorunda",
        company: "Moniepoint",
        role: "Co-founder and group CEO",
        note: "Moniepoint’s microfinance bank reported disbursing over ₦1 trillion in credit to small businesses in 2025.",
        sourceUrl: "https://ng.moniepoint.com/blog/moniepoint-celebrates-a-decade-of-impact-microfinance-bank-disburses-over-naira1-trillion-in-credit-to-empower-small-businesses-in-2025",
      },
      {
        year: 2026,
        name: "Femi Aluko",
        company: "Chowdeck",
        role: "Co-founder and CEO",
        note: "Built a delivery channel for restaurants and shops. Endeavor reported nearly 9,000 vendors in 14 cities in Nigeria and Ghana in October 2026.",
        sourceUrl: "https://nigeria.endeavor.org/chowdeck-co-founders-join-endeavor-nigerias-global-network/",
      },
      {
        year: 2026,
        name: "Samuel Okwuada",
        company: "Remedial Health",
        role: "Co-founder and CEO",
        note: "Gives independent pharmacies tools to source medicines, manage inventory, and finance stock.",
        sourceUrl: "https://www.remedial.health/about-us",
      },
      {
        year: 2026,
        name: "Affiong Williams",
        company: "ReelFruit",
        role: "Founder and CEO",
        note: "Built a Nigerian fruit-processing and export business that trains local farmers and creates demand for their produce.",
        sourceUrl: "https://agrinnovators.org/impact-stories/impact-story-reelfruit/",
      },
      {
        year: 2026,
        name: "Seun Alley",
        company: "Fez Delivery",
        role: "Co-founder and CEO",
        note: "Built a last-mile delivery network that helps merchants reach customers beyond Nigeria’s largest cities.",
        sourceUrl: "https://acasia.ventures/founder/seun-alley/",
      },
    ],
  },
  {
    year: 2026,
    slug: "builders",
    title: "Builders",
    description: "Engineers, designers and product people behind the products others rely on.",
    honorees: [
      {
        year: 2026,
        name: "Segun Adebayo",
        company: "Chakra UI",
        role: "Creator",
        note: "Built an open-source component library that helps teams ship accessible interfaces without building every component from scratch.",
        sourceUrl: "https://github.com/readme/stories/segun-adebayo",
      },
      {
        year: 2026,
        name: "Douglas Kendyson",
        company: "Selar",
        role: "Founder and CEO",
        note: "Built storefront and payment tools for digital creators. Techpoint reported ₦18 billion in creator payouts on Selar in 2025.",
        sourceUrl: "https://techpoint.africa/insight/nigerias-creator-economy-may-finally-be-coming-of-age/",
      },
      {
        year: 2026,
        name: "Musty Mustapha",
        company: "Kuda",
        role: "Co-founder and former CTO",
        note: "Led the decision to build Kuda’s core banking software in-house, giving the team control over its own banking infrastructure.",
        sourceUrl: "https://techcabal.com/2026/03/03/how-nigerian-neobank-kuda-built-its-in-house-core-banking-application/",
      },
      {
        year: 2026,
        name: "Ebi Atawodi",
        company: "YouTube Studio",
        role: "Product leader",
        note: "Led product work on YouTube Studio, the tools creators use to manage their channels and publish their work.",
        sourceUrl: "https://blog.youtube/inside-youtube/ebi-atawodi/",
      },
      {
        year: 2026,
        name: "Chidi Williams",
        company: "Rulebase",
        role: "Co-founder and CTO",
        note: "Built Buzz, an open-source offline transcription tool. His Y Combinator profile reports more than 300,000 downloads.",
        sourceUrl: "https://www.ycombinator.com/companies/rulebase",
      },
    ],
  },
  {
    year: 2026,
    slug: "backers",
    title: "Backers",
    description: "Investors, mentors and programmes that helped young companies get going.",
    honorees: [
      {
        year: 2026,
        name: "Kola Aina",
        company: "Ventures Platform",
        role: "Founding and managing partner",
        note: "Built a Lagos-based early-stage investment firm. Ventures Platform closed its second fund at a reported $84 million in 2026.",
        sourceUrl: "https://nairametrics.com/2026/08/26/ventures-platform-secures-84-million-for-second-pan-african-tech-fund/",
      },
      {
        year: 2026,
        name: "Eloho Omame",
        company: "FirstCheck Africa",
        role: "Co-founder",
        note: "Helped create a path to first institutional capital for women-led startups through FirstCheck Africa.",
        sourceUrl: "https://www.firstcheck.africa/",
      },
      {
        year: 2026,
        name: "Tokunboh Ishmael",
        company: "Alitheia Capital",
        role: "Co-founder",
        note: "Helped build a fund that invests in growing African businesses through a gender lens. Its investments include Nigerian food processor ReelFruit.",
        sourceUrl: "https://thealitheia.com/a-partnership-in-progress-alitheia-capital-and-reelfruit-driving-gender-lens-impact-in-nigeria/",
      },
      {
        year: 2026,
        name: "Tony Elumelu",
        company: "Tony Elumelu Foundation",
        role: "Founder",
        note: "His foundation and its partners selected 3,200 African entrepreneurs in 2026 for seed funding, training, and mentorship.",
        sourceUrl: "https://www.tonyelumelufoundation.org/news/the-tony-elumelu-foundation-announces-2026-cohort-of-3200-african-entrepreneurs",
      },
      {
        year: 2026,
        name: "Iyinoluwa Aboyeji",
        company: "Future Africa",
        role: "Founding partner",
        note: "Future Africa reports backing more than 130 founders across 16 countries from 2020 to 2026 through capital and coaching.",
        sourceUrl: "https://future.africa/how-we-build",
      },
    ],
  },
  {
    year: 2026,
    slug: "operators",
    title: "Operators",
    description: "The people who turned early ideas into teams, sales and steady growth.",
    honorees: [
      {
        year: 2026,
        name: "Amandine Lobelle",
        company: "Paystack",
        role: "Chief operating officer",
        note: "Helped guide Paystack through expansion and its move to profitability. She discussed the operating decisions behind that shift in 2026.",
        sourceUrl: "https://www.youtube.com/watch?v=WNy0AuPNZzw",
      },
      {
        year: 2026,
        name: "Odunayo Eweniyi",
        company: "Piggyvest",
        role: "Co-founder and COO",
        note: "Helped grow Piggyvest from a small team to a savings platform that reported more than six million users at its tenth anniversary.",
        sourceUrl: "https://blog.piggyvest.com/save/announcement/piggyvest-at-10-anniversary-gala/",
      },
      {
        year: 2026,
        name: "Anita Eboigbe",
        company: "Big Cabal Media",
        role: "Chief operating officer",
        note: "Builds the teams and processes behind TechCabal, Zikoko, and TC Insights, helping the media group grow sustainably.",
        sourceUrl: "https://www.worldbank.org/en/events/2025/10/27/entertaining-change-next-generation-media-partnerships-for-socia",
      },
      {
        year: 2026,
        name: "Chika Nwosu",
        company: "PalmPay Nigeria",
        role: "Managing director",
        note: "Oversaw an operation that uses agents and regional offices to support merchants and customers across Nigeria.",
        sourceUrl: "https://guardian.ng/news/fintech-bank-expands-offices-nationwide-to-deepen-financial-inclusion/",
      },
      {
        year: 2026,
        name: "Temidayo Ojo",
        company: "Jumia Nigeria",
        role: "CEO",
        note: "Took over Jumia’s Nigerian operation in 2025, using its JForce agent network to expand access to e-commerce.",
        sourceUrl: "https://group.jumia.com/news/weve-been-at-the-forefront-of-e-commerce-setting-trends-driving-adoption-across-the-market-jumia-nigeria-ceo",
      },
    ],
  },
  {
    year: 2026,
    slug: "community",
    title: "Community",
    description: "Organisers, writers, educators and influencers who opened doors for other founders.",
    honorees: [
      {
        year: 2026,
        name: "Ada Nduka Oyom",
        company: "She Code Africa",
        role: "Founder and executive director",
        note: "Built pathways into tech for African women and girls through training, mentorship, and local communities.",
        sourceUrl: "https://summit.shecodeafrica.org/",
      },
      {
        year: 2026,
        name: "Peace Itimi",
        company: "Founders Connect",
        role: "Founder and host",
        note: "Built a resource for African entrepreneurs through in-depth founder interviews and live events, including the 2026 Lagos edition.",
        sourceUrl: "https://techcabal.com/2026/07/01/founders-connect-live-in-lagos-is-back/",
      },
      {
        year: 2026,
        name: "Nneka Okekearu",
        company: "Enterprise Development Centre",
        role: "Director",
        note: "Leads the entrepreneurship centre at Pan-Atlantic University, which offers practical training and mentorship including programmes for women-led businesses.",
        sourceUrl: "https://businessday.ng/companies/article/more-female-entrepreneurs-gain-tech-business-skills-through-standard-chartered-edc-cohort/",
      },
      {
        year: 2026,
        name: "Samson Goddy",
        company: "Open Source Community Africa",
        role: "Co-founder",
        note: "Helped build a community that supports African developers in contributing to and maintaining open-source projects.",
        sourceUrl: "https://github.com/readme/stories/samson-goddy",
      },
      {
        year: 2026,
        name: "Fisayo Fosudo",
        company: "Independent",
        role: "Creator and educator",
        note: "Teaches creators how to earn from their work and build sustainable businesses, including through workshops with Selar.",
        sourceUrl: "https://selar.com/t1f17k31s0",
      },
    ],
  },
]

/** The groups for one year, each with only that year's honorees. */
export function vs50CategoriesFor(year: number): Vs50Category[] {
  return vs50Categories
    .filter((category) => category.year === year)
    .map((category) => ({ ...category, honorees: category.honorees.filter((honoree) => honoree.year === year) }))
}
