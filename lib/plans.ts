export type Currency = "NGN" | "USD"
export type Price = "free" | { amount: number; prefix?: string; suffix?: string; /** A set dollar price, instead of converting the Naira one. */ usd?: number }

/** The one feature list every build card shows, in this order: a tick, a cross, or a short value. */
export const BUILD_FEATURES = ["Pages / screens", "Content editor", "Blog", "Login", "Database", "Payments", "Animations", "SEO", "Launch"] as const
export type BuildFeatures = Record<(typeof BUILD_FEATURES)[number], boolean | string>

export type ServiceRow = {
  service: string
  scope: string
  /** Who it's for, shown under the name on the pricing cards. */
  description?: string
  /** For website and app builds: the shared feature list. */
  build?: BuildFeatures
  /** For add-ons: what they add, one line each. */
  features?: string[]
  price: Price
  timeline: string
  included: string
  icon?: string
  tools?: string[]
}

export type GrowthPlan = ServiceRow & {
  features: string[]
}

export const NGN_PER_USD = 1360

export const customDevelopmentRows: ServiceRow[] = [
  {
    service: "Discovery & Scoping",
    icon: "compass",
    scope: "Fit, scope & build roadmap",
    price: "free",
    timeline: "45 min",
    included: "Fixed quote after call",
  },
  {
    service: "MVP Web App",
    description: "Test an idea with a clickable product",
    build: { "Pages / screens": "5", "Content editor": false, "Blog": false, "Login": false, "Database": false, "Payments": false, "Animations": "Basic", "SEO": "Basic", "Launch": true },
    icon: "layout",
    scope: "Up to 5 screens - 1 user role - frontend only",
    price: { amount: 1632000 },
    timeline: "1 week",
    included: "Static frontend (no auth, DB or backend)",
  },
  {
    service: "Full Web App",
    description: "A working app for a small business or startup",
    build: { "Pages / screens": "12", "Content editor": true, "Blog": false, "Login": true, "Database": true, "Payments": false, "Animations": "Basic", "SEO": "Basic", "Launch": true },
    icon: "layers",
    scope: "Up to 12 screens - 2-3 roles - auth, DB, integrations",
    price: { amount: 3808000 },
    timeline: "2 weeks",
    included: "Frontend + backend + auth + DB + API integrations",
  },
  {
    service: "Custom Web App",
    description: "Complex products: marketplaces, streaming, real-time, payments",
    build: { "Pages / screens": "Unlimited", "Content editor": true, "Blog": true, "Login": true, "Database": true, "Payments": true, "Animations": "Custom", "SEO": "Full", "Launch": true },
    icon: "code",
    scope: "Marketplaces, streaming, real-time, payments",
    price: { amount: 6120000, prefix: "From " },
    timeline: "4+ weeks",
    included: "Scoped per project",
  },
  {
    service: "Add-on: Backend/API",
    description: "Add a backend to a site or app you already have",
    features: ["Login", "Database", "API endpoints"],
    icon: "server",
    scope: "Extends an existing build",
    price: { amount: 1020000 },
    timeline: "3-5 days",
    included: "Auth, DB, endpoints",
  },
  {
    service: "Additional / Out-of-scope",
    icon: "clock",
    scope: "Extra revisions & work beyond agreed scope",
    price: { amount: 54400, suffix: "/hr" },
    timeline: "As needed",
    included: "Billed hourly",
  },
]

export const platformRows: ServiceRow[] = [
  {
    service: "Webflow Site",
    description: "A fast marketing site you can edit yourself",
    build: { "Pages / screens": "7", "Content editor": true, "Blog": true, "Login": false, "Database": false, "Payments": false, "Animations": true, "SEO": "Basic", "Launch": true },
    icon: "globe",
    scope: "Up to 7 pages - CMS - responsive",
    price: { amount: 1292000 },
    timeline: "3-5 days",
    included: "Design, build, CMS setup & launch",
    tools: ["Webflow"],
  },
  {
    service: "Framer Site",
    description: "A site with rich animation",
    build: { "Pages / screens": "7", "Content editor": true, "Blog": true, "Login": false, "Database": false, "Payments": false, "Animations": "Advanced", "SEO": "Basic", "Launch": true },
    icon: "zap",
    scope: "Up to 7 pages - interactive & animated",
    price: { amount: 1156000 },
    timeline: "2-4 days",
    included: "Design, animations & publish",
    tools: ["Framer"],
  },
  {
    service: "WordPress Site",
    description: "A content site with a blog",
    build: { "Pages / screens": "7", "Content editor": true, "Blog": true, "Login": false, "Database": true, "Payments": false, "Animations": "Basic", "SEO": "Basic", "Launch": true },
    icon: "edit",
    scope: "Up to 7 pages - blog - custom theme",
    price: { amount: 1088000 },
    timeline: "3-5 days",
    included: "Theme, plugins, SEO basics & launch",
    tools: ["WordPress"],
  },
  {
    service: "Add-on: WooCommerce",
    description: "Add a shop to your WordPress site",
    features: ["Product catalogue", "Cart and checkout", "Payments"],
    icon: "cart",
    scope: "E-commerce layer on WordPress",
    price: { amount: 612000, prefix: "+" },
    timeline: "+2-3 days",
    included: "Product catalogue, cart & checkout",
    tools: ["WooCommerce"],
  },
]

/** A cell in the plan comparison: a tick, a cross, or a short tag like "5 hrs a month". */
export type ComparisonCell = boolean | string

/** The plan comparison table, one cell per plan in order: Free, Starter, Growth, Scale. */
export const PLANS_COMPARISON: { title: string; rows: { label: string; cells: [ComparisonCell, ComparisonCell, ComparisonCell, ComparisonCell] }[] }[] = [
  {
    title: "Marketing",
    rows: [
      { label: "Campaigns", cells: ["1", "1", "5", "15"] },
      { label: "Gaia usage", cells: ["Limited", "20x Free", "3x Starter", "7x Starter"] },
      { label: "No 5-hour limit", cells: [false, false, false, true] },
      { label: "Leads per month", cells: ["25", "1,000", "3,200", "7,500"] },
      { label: "Emails per month", cells: ["100", "1,000", "1,000", "5,000"] },
      { label: "Competitor and keyword research", cells: [true, true, true, true] },
      { label: "Customer replies and follow-ups", cells: [true, true, true, true] },
      { label: "Google review requests", cells: [true, true, true, true] },
      { label: "Ads with images and video", cells: [true, true, true, true] },
      { label: "Articles and social posts", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Website and reports",
    rows: [
      { label: "Website, built and edited with AI", cells: [true, true, true, true] },
      { label: "Your own domain", cells: [true, true, true, true] },
      { label: "Website and social analytics", cells: [true, true, true, true] },
      { label: "Bookings, tasks and reminders", cells: [true, true, true, true] },
      { label: "Integrations", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Team and support",
    rows: [
      { label: "Team seats", cells: ["5", "5", "5", "5"] },
      { label: "Priority support", cells: [false, false, true, true] },
    ],
  },
]

/** What each plan sold now allows, by its id. Older plans aren't listed: they keep the rules they were sold with. */
export type PlanLimits = {
  /** Projects open at once. */
  projects: number
  /** AI credits every 5 hours, or null for no 5-hour limit. Customers see a percentage, never these numbers. */
  session: number | null
  /** AI credits a week. */
  week: number
  /** New leads and contacts found a month. They use paid data services, which credits don't cover. */
  leads: number
  /** People on the team. */
  seats: number
}
export const PLAN_LIMITS: Record<string, PlanLimits> = {
  "plan-starter": { projects: 1, session: 1000, week: 2500, leads: 1000, seats: 5 },
  "plan-growth": { projects: 5, session: 3200, week: 8000, leads: 3200, seats: 5 },
  "plan-scale": { projects: 15, session: null, week: 18_750, leads: 7500, seats: 5 },
}
/** With no plan running: never bought one, or a trial or plan that has ended. */
export const FREE_LIMITS: PlanLimits = { projects: 1, session: 50, week: 125, leads: 25, seats: 5 }

/** Credits follow what the AI really costs us (lib/server/ai-meter.ts): a dollar of AI is this many. */
export const CREDITS_PER_DOLLAR = 1000
/** A video's cost is known before it starts: 10 seconds at $0.08. */
export const VIDEO_CREDITS = 800
/** Roughly what an image takes. The real amount is taken once it's made. */
export const IMAGE_CREDITS = 10

/**
 * The plans sold now. Ids come out as plan-starter, plan-growth and plan-scale.
 * What they allow is in PLAN_LIMITS; keep the two in step.
 */
export const planRows: ServiceRow[] = [
  {
    service: "Starter",
    scope: "One campaign",
    description: "For solo founders",
    price: { amount: 20000, suffix: "/mo", usd: 39 },
    timeline: "Monthly",
    included: "1 campaign, 1,000 leads a month",
    icon: "globe",
    features: [
      "Everything in Free",
      "1,000 leads per month",
      "1,000 emails per month",
      "20x more Gaia usage",
      "Email support",
    ],
  },
  {
    service: "Growth",
    scope: "Five campaigns",
    description: "For growing teams",
    price: { amount: 65000, suffix: "/mo", usd: 129 },
    timeline: "Monthly",
    included: "5 campaigns, 3,200 leads a month, priority support",
    icon: "trending",
    features: [
      "Everything in Starter",
      "3,200 leads per month",
      "5 campaigns",
      "3x more Gaia usage than Starter",
      "Priority support",
    ],
  },
  {
    service: "Scale",
    scope: "Fifteen campaigns",
    description: "For multiple brands",
    price: { amount: 150000, suffix: "/mo", usd: 299 },
    timeline: "Monthly",
    included: "15 campaigns, 7,500 leads a month, priority support",
    icon: "rocket",
    features: [
      "Everything in Growth",
      "7,500 leads per month",
      "5,000 emails per month",
      "15 campaigns",
      "7x more Gaia usage than Starter",
    ],
  },
]

/** The first card: what a company has with no plan running. Its limits are FREE_LIMITS. */
export const freePlan = {
  title: "Free",
  description: "For trying it out",
  features: [
    "Gaia AI assistant",
    "25 leads per month",
    "100 emails per month",
    "1 campaign",
    "Competitor and keyword research",
    "Emails, social posts, articles and ads",
    "Website builder",
    "Customer replies and follow-ups",
    "Google review requests",
    "Bookings, tasks and reminders",
  ],
}

/** Agreed with our team, so it has no card: a line under the plans links to /enterprise. */
export const enterprisePlan = {
  title: "Enterprise",
  description: "For agencies and large organizations",
  price: { amount: 300000, usd: 599, suffix: "+/mo" } satisfies Price,
  features: [
    "Separate workspaces for your clients",
    "More AI usage, shared across workspaces",
    "Custom webhooks and integrations",
    "Custom domain hosting",
    "More team seats and permissions",
    "Account manager and agreed response times",
    "AI set up for your business",
  ],
}

/*
 * Retired: Basic, Grow and Advanced, replaced by planRows. No longer sold, but
 * companies already on one keep it and still renew.
 */
export const oldPlanRows: ServiceRow[] = [
  {
    service: "Basic",
    scope: "Site, store and marketing",
    description: "For small teams",
    price: { amount: 20000, suffix: "/mo", usd: 15 },
    timeline: "Monthly",
    included: "1 site, a store with up to 25 products, social and SEO",
    icon: "globe",
    features: [
      "1 website, built and edited with AI",
      "A store with up to 25 products",
      "0% transaction fees",
      "2 social accounts, AI posts and SEO",
      "Pass for 5 staff and Gaia, free for good",
    ],
  },
  {
    service: "Grow",
    scope: "More sites, products and reviews",
    description: "For global reach",
    price: { amount: 35000, suffix: "/mo", usd: 26 },
    timeline: "Monthly",
    included: "3 sites, your own domain, unlimited products, reviews",
    icon: "trending",
    features: [
      "Everything in Basic",
      "3 websites and your own domain",
      "Unlimited products, courses and memberships",
      "3 social accounts and reviews in one place",
      "Pass for 5 staff and Gaia, free for good",
    ],
  },
  {
    service: "Advanced",
    scope: "Everything, at scale",
    description: "For complex businesses",
    price: { amount: 50000, suffix: "/mo", usd: 37 },
    timeline: "Monthly",
    included: "10 sites and domains, weekly payouts, Google Ads, priority support",
    icon: "rocket",
    features: [
      "Everything in Grow",
      "10 websites and domains",
      "Weekly automatic payouts",
      "5 social accounts",
      "Google Ads tracking and priority support",
      "Pass for 5 staff and Gaia, free for good",
    ],
  },
]

/*
 * Retired: the separate Marketing, Sites and eCommerce plans, replaced by planRows.
 * They're no longer sold, but companies already on one keep it, so the cart and
 * billing still know their ids (marketing-pro, sites-starter, ecommerce-pro, ...).
 */
export const marketingPlanRows: ServiceRow[] = [
  {
    service: "Essential",
    scope: "Social + SEO",
    description: "For Getting Found",
    price: { amount: 20000, suffix: "/mo", usd: 15 },
    timeline: "Monthly",
    included: "Social Media, SEO, Insights",
    icon: "trending",
    features: ["2 social accounts", "Create posts with AI help", "Schedule unlimited posts", "Step-by-step SEO tasks", "Keyword tracking", "Marketing insights and score"],
  },
  {
    service: "Pro",
    scope: "Social + SEO + Reviews",
    description: "For Building Trust",
    price: { amount: 35000, suffix: "/mo", usd: 26 },
    timeline: "Monthly",
    included: "Social Media, SEO, Reviews, Insights",
    icon: "chart",
    features: ["Everything in Essential", "3 social accounts", "See all your Google and Facebook reviews", "Reply to reviews in one place", "Google Business Profile tracking", "Average rating over time"],
  },
  {
    service: "Advanced",
    scope: "Social + SEO + Reviews + Ads",
    description: "For Winning Leads",
    price: { amount: 50000, suffix: "/mo", usd: 37 },
    timeline: "Monthly",
    included: "Social Media, SEO, Reviews, Google Ads, Insights",
    icon: "rocket",
    features: ["Everything in Pro", "5 social accounts", "Track Google Ads spend, clicks and leads", "Cost per lead over time", "Ad suggestions", "Ad spend paid separately"],
  },
]

/** Sites: the do-it-yourself website plans. More sites and domains going up. */
export const sitesPlanRows: ServiceRow[] = [
  {
    service: "Starter",
    scope: "1 site",
    description: "For Getting Online",
    price: { amount: 10000, suffix: "/mo", usd: 8 },
    timeline: "Monthly",
    included: "1 site, free web address",
    icon: "globe",
    features: ["1 website", "AI builds and edits your site", "All templates", "Free web address", "Works on every phone", "Messages inbox for your forms"],
  },
  {
    service: "Pro",
    scope: "3 sites + own domain",
    description: "For Your Own Brand",
    price: { amount: 20000, suffix: "/mo", usd: 15 },
    timeline: "Monthly",
    included: "3 sites, 1 custom domain",
    icon: "layout",
    features: ["Everything in Starter", "3 websites", "Connect 1 domain of your own", "Contact and booking forms", "Search engine basics"],
  },
  {
    service: "Business",
    scope: "10 sites + domains",
    description: "For Several Brands",
    price: { amount: 35000, suffix: "/mo", usd: 26 },
    timeline: "Monthly",
    included: "10 sites, 10 custom domains",
    icon: "layers",
    features: ["Everything in Pro", "10 websites", "Connect up to 10 domains", "Priority help with your sites"],
  },
]

/** eCommerce: the store plans, built like the Marketing plans. Each tier includes everything in the one before it. */
export const ecommercePlanRows: ServiceRow[] = [
  {
    service: "Starter",
    scope: "Sell products",
    description: "For Selling Your First Products",
    price: { amount: 2700, suffix: "/mo", usd: 2 },
    timeline: "Monthly",
    included: "Storefront, products and checkout",
    icon: "cart",
    features: [
      "0% transaction fees, no setup fee",
      "Your own storefront and web address",
      "Up to 25 products",
      "Card and bank-transfer checkout",
      "Orders and customer list",
      "Instant delivery for digital files",
    ],
  },
  {
    service: "Pro",
    scope: "Sell courses and memberships",
    description: "For Growing Your Store",
    price: { amount: 4050, suffix: "/mo", usd: 3 },
    timeline: "Monthly",
    included: "Everything in Starter, plus courses, tickets and memberships",
    icon: "layers",
    features: [
      "0% transaction fees",
      "Everything in Starter",
      "Unlimited products",
      "Courses, tickets, coaching and memberships",
      "Discounts and pay-what-you-want pricing",
      "Payouts and bank withdrawals",
    ],
  },
  {
    service: "Advanced",
    scope: "Sell at scale",
    description: "For Stores Doing It Full Time",
    price: { amount: 10800, suffix: "/mo", usd: 8 },
    timeline: "Monthly",
    included: "Everything in Pro, plus your own domain and priority support",
    icon: "rocket",
    features: [
      "0% transaction fees",
      "Everything in Pro",
      "Connect your own domain",
      "Automatic payout every week",
      "Priority support",
    ],
  },
]

export const growthPlanRows: GrowthPlan[] = [
  {
    service: "Free",
    icon: "pulse",
    scope: "For Design",
    price: "free",
    timeline: "One-off",
    included: "Brand health check, Pass for 5 staff, Gaia",
    features: ["Brand health check across search, social and reviews", "Pass visitor sign-in for up to 5 staff", "Gaia assistant", "Free trial of Marketing", "1 newsletter a month, written for you", "1 brand campaign a month, built for you", "100 emails a month"],
  },
  {
    service: "Pro",
    icon: "trending",
    scope: "For Awareness",
    price: { amount: 200000, suffix: "/mo", usd: 500 },
    timeline: "Monthly",
    included: "Social",
    features: ["2 hrs consulting a month, in 1 meeting", "5 social media posts and replies a month", "2 newsletters a month, written for you", "2 brand campaigns a month, built for you", "2 content edits a month", "Monthly site, social and ads audits", "2 Google Business updates a month", "A report every month", "Replies within 48 hours", "Pass visitor sign-in for up to 25 staff", "Marketing: 4 updates a month", "Gaia assistant", "1,000 emails a month", "Client portal for your team", "Slack, Teams and webhook alerts"],
  },
  {
    service: "Max",
    icon: "rocket",
    scope: "For Visibility",
    price: { amount: 500000, suffix: "/mo", usd: 800 },
    timeline: "Monthly",
    included: "Social, ads, SEO",
    features: ["Everything in Pro", "Dedicated manager", "5 hrs consulting a month, in 2 meetings", "15 social media posts and replies a month", "5 content edits a month", "4 Google Business updates a month", "Replies within 24 hours", "Community management", "Influencer (creator) recommendations", "4 newsletters a month", "5 brand campaigns a month", "Paid ads management", "SEO", "Pass for up to 50 staff", "Marketing: unlimited updates", "5x Gaia usage", "5,000 emails a month", "10% off extra hours"],
  },
  {
    service: "Ultra",
    icon: "chart",
    scope: "For Presence",
    price: { amount: 850000, suffix: "/mo", usd: 1000 },
    timeline: "Monthly",
    included: "SEO, social, ads, brand health, monitoring",
    features: ["Everything in Max", "10 hrs consulting a month, in 3 meetings", "30 social media posts and replies a month", "10 content edits a month", "Site, social and ads audits twice a month", "8 Google Business updates a month", "Same-day replies", "Influencer (creator) management", "8 newsletters a month", "10 brand campaigns a month", "Pass for unlimited staff", "Ongoing brand health", "Monitoring and alerts", "10x Gaia usage", "20,000 emails a month", "20% off extra hours", "Priority support"],
  },
]

/** Emails a client company can send a month on each Growth plan. VisualCNS's own staff aren't limited. */
export const EMAIL_LIMITS = { "growth-free": 100, "growth-pro": 1000, "growth-max": 5000, "growth-ultra": 20000 } as const
export type GrowthTierId = keyof typeof EMAIL_LIMITS

/**
 * Retired: G&D (Growth and Development) Support, once sold on its own. Its contents are now part of
 * the Growth plans (Basic in Pro, Priority in Max, Pro in Ultra). No longer listed, but kept so
 * companies already paying for one still renew.
 */
export const retainers: Array<{
  /** Kept from the old tier names so saved carts still match. */
  id: string
  name: string
  description: string
  amount: number
  icon?: string
  /** Meetings and response time, for the cart artwork. */
  highlights: [string, string]
  features: string[]
}> = [
  {
    id: "maintenance-basic",
    name: "Basic",
    description: "Keep your business ticking over",
    icon: "tool",
    amount: 340000,
    highlights: ["1 meeting", "48-hour"],
    features: [
      "Consulting meetings: 1 a month",
      "Content edits: 2 a month",
      "Site health audit: 1 a month",
      "Social media audit: 1 a month",
      "Ads audit: 1 a month",
      "Google Business updates: 2 a month",
      "Report: 1 a month",
      "Response: within 48 hours",
    ],
  },
  {
    id: "maintenance-priority",
    name: "Priority",
    description: "For a busy business",
    icon: "zap",
    amount: 612000,
    highlights: ["2 meetings", "24-hour"],
    features: [
      "Consulting meetings: 2 a month",
      "Content edits: 5 a month",
      "Site health audit: 1 a month",
      "Social media audit: 1 a month",
      "Ads audit: 1 a month",
      "Google Business updates: 4 a month",
      "Report: 1 a month",
      "Response: within 24 hours",
    ],
  },
  {
    id: "maintenance-growth",
    name: "Pro",
    description: "Hands-on help for a growing business",
    icon: "trending",
    amount: 800000,
    highlights: ["3 meetings", "Same-day"],
    features: [
      "Consulting meetings: 3 a month",
      "Content edits: 10 a month",
      "Site health audit: 2 a month",
      "Social media audit: 2 a month",
      "Ads audit: 2 a month",
      "Google Business updates: 8 a month",
      "Report: 1 a month",
      "Response: same day",
    ],
  },
]

export function ngnToUsd(amount: number) {
  const raw = amount / NGN_PER_USD
  const roundTo = raw < 50 ? 1 : 10
  return Math.round(raw / roundTo) * roundTo
}

export function formatPrice(price: Price, currency: Currency) {
  if (price === "free") return "Free"
  const { amount, prefix = "", suffix = "" } = price
  if (currency === "USD") {
    return `${prefix}$${(price.usd ?? ngnToUsd(amount)).toLocaleString("en-US")}${suffix}`
  }
  return `${prefix}₦${amount.toLocaleString("en-NG")}${suffix}`
}
