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

/**
 * The one set of do-it-yourself plans: Marketing, Sites and eCommerce together.
 * Each tier includes everything in the one before it, and any of them opens all
 * three areas. Ids come out as plan-basic, plan-grow and plan-advanced.
 */
export const planRows: ServiceRow[] = [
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
      "2 social accounts, posts written with AI",
      "Step-by-step SEO and keyword tracking",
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
      "3 social accounts",
      "Google and Facebook reviews in one place",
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
      "Automatic payouts every week",
      "5 social accounts",
      "Google Ads tracking and suggestions",
      "Priority support",
    ],
  },
]

/** The free way in, shown as the first card beside the plans. It starts the 30-day trial. */
export const freePlan = {
  title: "Free",
  description: "For solo entrepreneurs",
  features: [
    "Everything in Grow for 30 days",
    "No card needed",
    "Pass visitor sign-in for 5 staff, free for good",
    "Ngai assistant, free for good",
  ],
}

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
    included: "Brand health check, Pass for 5 staff, Ngai",
    features: ["Brand health check across search, social and reviews", "Pass visitor sign-in for up to 5 staff", "Ngai assistant", "30-day free trial of Marketing", "1 newsletter a month, written for you", "1 brand campaign a month, built for you", "100 emails a month"],
  },
  {
    service: "Pro",
    icon: "trending",
    scope: "For Awareness",
    price: { amount: 200000, suffix: "/mo", usd: 500 },
    timeline: "Monthly",
    included: "Social",
    features: ["2 hrs consulting a month", "5 social media posts and replies a month", "2 newsletters a month, written for you", "2 brand campaigns a month, built for you", "Pass visitor sign-in for up to 25 staff", "Marketing: 4 updates a month", "Ngai assistant", "1,000 emails a month", "Client portal for your team", "Slack, Teams and webhook alerts"],
  },
  {
    service: "Max",
    icon: "rocket",
    scope: "For Visibility",
    price: { amount: 500000, suffix: "/mo", usd: 800 },
    timeline: "Monthly",
    included: "Social, ads, SEO",
    features: ["Everything in Pro", "Dedicated manager", "5 hrs consulting a month", "15 social media posts and replies a month", "Community management", "Influencer (creator) recommendations", "4 newsletters a month", "5 brand campaigns a month", "Paid ads management", "SEO", "Pass for up to 50 staff", "Marketing: unlimited updates", "5x Ngai usage", "5,000 emails a month", "10% off extra hours"],
  },
  {
    service: "Ultra",
    icon: "chart",
    scope: "For Presence",
    price: { amount: 850000, suffix: "/mo", usd: 1000 },
    timeline: "Monthly",
    included: "SEO, social, ads, brand health, monitoring",
    features: ["Everything in Max", "10 hrs consulting a month", "30 social media posts and replies a month", "Influencer (creator) management", "8 newsletters a month", "10 brand campaigns a month", "Pass for unlimited staff", "Ongoing brand health", "Monitoring and alerts", "10x Ngai usage", "20,000 emails a month", "20% off extra hours", "Priority support"],
  },
]

/** Emails a client company can send a month on each Growth plan. The agency's own staff aren't limited. */
export const EMAIL_LIMITS = { "growth-free": 100, "growth-pro": 1000, "growth-max": 5000, "growth-ultra": 20000 } as const
export type GrowthTierId = keyof typeof EMAIL_LIMITS

/** A cell in the plan comparison: a tick, a cross, or a short tag like "5 hrs a month". */
export type ComparisonCell = boolean | string

/** The Growth plan comparison table, one cell per plan in order: Free, Pro, Max, Ultra. */
export const GROWTH_COMPARISON: { title: string; rows: { label: string; cells: [ComparisonCell, ComparisonCell, ComparisonCell, ComparisonCell] }[] }[] = [
  {
    title: "Strategy",
    rows: [
      { label: "Consulting time", cells: [false, "2 hrs a month", "5 hrs a month", "10 hrs a month"] },
      { label: "Dedicated manager", cells: [false, false, true, true] },
      { label: "Extra hours", cells: ["Hourly rate", "Hourly rate", "10% off", "20% off"] },
    ],
  },
  {
    title: "Security (Visual Pass)",
    rows: [
      { label: "Visitor sign-in", cells: ["Up to 5 staff", "Up to 25 staff", "Up to 50 staff", "Unlimited"] },
      { label: "Front-desk tablet", cells: [true, true, true, true] },
      { label: "Slack, Teams and webhook alerts", cells: [false, true, true, true] },
    ],
  },
  {
    title: "Marketing",
    rows: [
      { label: "Brand health", cells: ["1 check", false, false, "Ongoing"] },
      { label: "Marketing updates", cells: ["30-day trial", "4 a month", "Unlimited", "Unlimited"] },
      { label: "Social media posts and replies", cells: [false, "5 a month", "15 a month", "30 a month"] },
      { label: "Community management", cells: [false, false, true, true] },
      { label: "Influencers (creators)", cells: [false, false, "Recommendations", "Management"] },
      { label: "Newsletters, written for you", cells: ["1 a month", "2 a month", "4 a month", "8 a month"] },
      { label: "Brand campaigns, built for you", cells: ["1 a month", "2 a month", "5 a month", "10 a month"] },
      { label: "Ads", cells: [false, false, true, true] },
      { label: "SEO", cells: [false, false, true, true] },
      { label: "Monitoring and alerts", cells: [false, false, false, true] },
    ],
  },
  {
    title: "AI (Ngai)",
    rows: [
      { label: "Ngai assistant", cells: [true, true, true, true] },
      { label: "Usage", cells: ["Limited", "1x", "5x", "10x"] },
    ],
  },
  {
    title: "Email",
    rows: [
      { label: "Emails a month", cells: [EMAIL_LIMITS["growth-free"], EMAIL_LIMITS["growth-pro"], EMAIL_LIMITS["growth-max"], EMAIL_LIMITS["growth-ultra"]].map((count) => count.toLocaleString("en-US")) as [string, string, string, string] },
      { label: "Scheduled sending", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Support",
    rows: [
      { label: "Priority support", cells: [false, false, false, true] },
    ],
  },
]

/** G&D (Growth and Development) Support: monthly upkeep. Every tier has the same features, with more of each going up. */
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
