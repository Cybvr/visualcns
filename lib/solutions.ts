export interface Solution {
  slug: string
  name: string
  /** Short line used in lists and metadata. */
  description: string
  /** The banner's headline above the description. */
  headline: string
  /** What the solution is and why it matters, one string per paragraph. */
  body: string[]
  /** The closing line under the body, with the call to action that follows it. */
  outro: { body: string; ctaLabel: string; ctaHref: string }
}

const solutionOutro = {
  body: "VisualCNS brings research, measurement, execution, and ads into one place so your team spends less time switching tools and more time driving growth. Dream. Execute.",
  ctaLabel: "Book a demo",
  ctaHref: "/contact",
}

/** Audience and team solutions shown in the marketing header, footer, and /solutions pages. */
export const solutions: Solution[] = [
  {
    slug: "smbs",
    name: "SMBs",
    description: "One growth system for small and growing businesses to get found, win customers, and track what works.",
    headline: "Grow your business without stitching five tools together.",
    outro: solutionOutro,
    body: [
      "Small and growing businesses rarely have a dedicated analyst, SEO lead, and ad buyer sitting in separate chairs. Founders and lean teams need to know what is working before spending another dollar.",
      "VisualCNS brings market research, performance tracking, content and outreach execution, and paid campaigns under one login so you can move quickly with clear visibility.",
      "Start with your website to see how customers find you, identify the gaps against competitors, and act on the highest-impact steps right away.",
    ],
  },
  {
    slug: "aeo-teams",
    name: "AEO Teams",
    description: "Track and improve how your brand shows up in AI answers and search discovery.",
    headline: "Own the answers customers see before they ever click.",
    outro: solutionOutro,
    body: [
      "Discovery has expanded beyond blue links. Buyers ask AI assistants and answer engines who to trust, what to compare, and where to buy—and the brands cited most often win the shortlist.",
      "AEO teams need clear visibility into where their brand appears, which prompts and topics drive recommendations, and how competitors are positioned across AI and search.",
      "VisualCNS helps you explore demand, measure AI visibility and sentiment, and ship the content and signals that earn citations consistently.",
    ],
  },
  {
    slug: "content-teams",
    name: "Content Teams",
    description: "Turn research and audience questions into content that ranks, gets cited, and converts.",
    headline: "Publish what your audience is actually looking for.",
    outro: solutionOutro,
    body: [
      "Most content teams spend more time guessing what to write and chasing scattered briefs than shipping work that moves pipeline.",
      "VisualCNS connects keyword and competitor research directly to execution, giving writers and editors clear direction on the topics, gaps, and angles that matter most.",
      "Measure how published work performs across search and AI referrals so every brief gets sharper than the last.",
    ],
  },
  {
    slug: "agencies",
    name: "Agencies",
    description: "Run research, reporting, execution, and campaigns across every client account from one platform.",
    headline: "Deliver sharper client results without multiplying overhead.",
    outro: solutionOutro,
    body: [
      "Agencies balance tight timelines across multiple brands, each with its own competitors, channels, and reporting expectations.",
      "VisualCNS gives your team a repeatable workflow—from onboarding and market research to ongoing measurement, campaigns, and executive-ready reporting—across every client workspace.",
      "Spend less time pulling spreadsheets together and more time advising clients on what to do next.",
    ],
  },
  {
    slug: "brand-teams",
    name: "Brand Teams",
    description: "Monitor brand visibility, sentiment, and competitive share of voice across search and AI.",
    headline: "Know how your brand is being talked about—and shape it.",
    outro: solutionOutro,
    body: [
      "Reputation and perception are built in search results, AI answers, social channels, and press coverage—often faster than manual tracking can keep up.",
      "Brand teams need a single view of how audiences and AI engines describe their company, where competitors are gaining ground, and which narratives are landing.",
      "VisualCNS pairs ongoing sentiment and visibility monitoring with practical execution tools so your team can protect and grow brand equity.",
    ],
  },
]

export function getSolutions(): Solution[] {
  return solutions
}

export function getSolutionBySlug(slug: string): Solution | undefined {
  return solutions.find((solution) => solution.slug === slug)
}
