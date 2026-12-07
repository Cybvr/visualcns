export interface Capability {
  slug: string
  title: string
  description: string
  image?: string
  imageAlt?: string
  /** Long-form copy for the service detail page, one string per paragraph. */
  body?: string[]
  /** Service areas typically included in an engagement. */
  includes?: string[]
}

export const capabilities: Capability[] = [
  {
    slug: "brand-design",
    title: "Brand Design and Consulting",
    description: "We define what your brand stands for, then build the system that keeps it consistent across every launch, campaign and product.",
    image: "/services/brand-design.png",
    imageAlt: "Brand system in a website launch",
    body: [
      "A brand is what people see, read and feel every time they deal with you. We start by working out what yours stands for and who it is for, then turn that into a growth strategy the rest of the work can follow. From there we build the identity: the name, logo, type, colour and voice.",
      "Brands drift when the rules live in one designer's head. We write them down as a brand system, with an architecture that shows how your products and sub-brands fit together, so a new hire or an agency partner can make something on brand without asking.",
    ],
    includes: [
      "Growth strategy",
      "Brand identity",
      "Brand foundation",
      "Brand systems",
      "Brand architecture",
      "Naming and messaging",
      "Guidelines and governance",
    ],
  },
  {
    slug: "web-development",
    title: "Web Development",
    description: "We build fast, accessible websites that carry your brand and stay simple for your own team to run.",
    image: "/marketing/website-launch.jpg",
    imageAlt: "Website at launch",
    body: [
      "A website has to do three jobs at once: explain the business, load quickly on a phone, and let your team change it without calling a developer. We start from the content and the pages people actually need, then build the site around them.",
      "Every build ships with editing tools your team can use, sensible defaults for search and accessibility, and documentation for whoever runs it next. If you already have a site, we work with what is there instead of starting again for the sake of it.",
    ],
    includes: [
      "Website strategy and structure",
      "Design and build",
      "Content management",
      "Performance and accessibility",
      "Search foundations",
      "Hosting and maintenance",
    ],
  },
  {
    slug: "software-development",
    title: "Software Development",
    description: "We design and ship the platforms and internal tools your business runs on, and stay involved after launch.",
    image: "/services/product-experience-design.png",
    imageAlt: "Engineers reviewing a build",
    body: [
      "Some work cannot be bought off a shelf: the scheduling system that matches how your operation actually runs, the portal your clients log into, the tool that joins two systems nobody else has joined. We scope it, prototype the risky parts early, and build in small releases so you see progress before the budget is gone.",
      "We favour boring, well-supported technology over novelty, because software you cannot maintain is a liability. Every build comes with tests, documentation and a handover, and we can keep supporting it once your own team takes it over.",
    ],
    includes: [
      "Product discovery",
      "Platform architecture",
      "Application development",
      "Integrations and APIs",
      "Design systems",
      "Support and maintenance",
    ],
  },
  {
    slug: "market-research",
    title: "Market Research",
    description: "We gather the evidence behind a decision: what the market is doing, what customers want, and where the risk sits.",
    image: "/services/crm-relationship-design.png",
    imageAlt: "Research readout with market data",
    body: [
      "A decision is only as good as the evidence under it. We size the market, interview the customers, read the competitors and check the regulatory ground, then say plainly what the evidence supports and what it does not.",
      "Findings arrive as a short readout with the data behind it, not a deck of charts. Where the numbers raise a question, we go back out and test it, and where the answer changes the plan, we say so before the budget is committed.",
    ],
    includes: [
      "Market sizing",
      "Customer interviews",
      "Competitor analysis",
      "Country and sector risk",
      "Pricing research",
      "Reporting and readouts",
    ],
  },
  {
    slug: "product-experience-design",
    title: "Product and Experience Design",
    description: "We design digital products and the experience around them, from the first sketch to a system your team can extend.",
    image: "/services/product-experience-design.png",
    imageAlt: "Product team reviewing an early build",
    body: [
      "We design and build the digital products your customers use, starting with the vision: what problem the product solves, who it is for, and how you will know it is working. We prototype early and put it in front of real users before anyone writes production code, because changing a sketch is cheaper than changing a release.",
      "Our team covers web platforms, mobile apps and commerce. Every build comes with a design system, so the next feature looks and works like the last one and your own team can keep going after launch.",
    ],
    includes: [
      "Product strategy and vision",
      "Experience design",
      "Interface and interaction design",
      "Prototyping and testing",
      "Design systems",
      "Web and mobile products",
    ],
  },
  {
    slug: "product-management",
    title: "Product Management",
    description: "We run the product as a business: the priorities, the roadmap and the decisions that keep a build on course.",
    image: "/services/ai-design.png",
    imageAlt: "Product review session",
    body: [
      "Most builds fail on sequencing rather than engineering. We hold the roadmap, decide what ships next and why, and keep the trade-offs visible to the people funding the work.",
      "That means running discovery, writing requirements the team can act on, and saying no to the requests that do not move the metric. We report progress in outcomes rather than ticket counts, so everyone can see whether the product is earning its place.",
    ],
    includes: [
      "Roadmap and prioritisation",
      "Discovery and requirements",
      "Delivery management",
      "Stakeholder alignment",
      "Metrics and reporting",
      "Launch planning",
    ],
  },
  {
    slug: "marketing-management",
    title: "Marketing Management",
    description: "We plan, run and report the marketing that brings customers in, across the channels that matter to your business.",
    image: "/services/campaign-content-design.png",
    imageAlt: "Campaign and content system",
    body: [
      "Marketing works when one team owns the whole path from the first impression to the sale. We plan the channels, produce the content, run the campaigns and report what each one returned.",
      "The work is measured against pipeline rather than impressions. When something underperforms we change it while the campaign is running, and when something works we write it down so it can be repeated without starting from scratch.",
    ],
    includes: [
      "Marketing strategy",
      "Campaign planning",
      "Content production",
      "Social and influencer",
      "Paid media",
      "Reporting and optimisation",
    ],
  },
  {
    slug: "ai-automation",
    title: "AI Automation",
    description: "We build agents that take on the repetitive work inside a team: the checking, routing and reporting that eats the week.",
    image: "/services/ai-design.png",
    imageAlt: "Automated workflow running between systems",
    body: [
      "Most teams lose time to work that has a clear rule but no owner: matching an invoice to a purchase order, routing a request to the right desk, pulling the same numbers into a weekly report. We map where that work happens, decide which steps a model can be trusted with, and build the agent around the tools you already use.",
      "Every agent ships with limits. It asks for approval on the steps that carry risk, logs what it did and why, and hands back to a person when it is unsure. We test it against real cases before it runs unsupervised, and we monitor it after launch because a workflow that drifts quietly is worse than no workflow at all.",
    ],
    includes: [
      "Workflow mapping",
      "Agent design and evaluation",
      "Tool and API integration",
      "Human-in-the-loop review",
      "Guardrails and monitoring",
      "Deployment and support",
    ],
  },
]

export function getCapabilities(): Capability[] {
  return capabilities
}

export function getCapabilityBySlug(slug: string): Capability | undefined {
  return capabilities.find((capability) => capability.slug === slug)
}
