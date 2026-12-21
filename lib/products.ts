import type { ComponentType } from "react"

import {
  CampaignsMark,
  ComplianceSearchMark,
  EcommerceMark,
  MarketResearchMark,
  MarketingMark,
  PasiveMark,
  SchedulesMark,
  SecurityMark,
  SentinelMark,
  SitesMark,
  ThesisAuditMark,
} from "@/components/brand/product-marks"
import { ENTERPRISE_GROUP } from "@/lib/cart"
import { growthPlanRows } from "@/lib/plans"
import { FREE_STAFF, GROWTH_MAX_STAFF, naira, PLANS, TRIAL_DAYS } from "@/lib/subscription"

/** Growth plan prices in Naira, for the Pass pricing answer. */
const GROWTH_NGN = Object.fromEntries(growthPlanRows.map((row) => [row.service.toLowerCase(), row.price === "free" ? 0 : row.price.amount])) as Record<string, number>

/**
 * Every product, in one place: what the menu, the product pages and the
 * "other products" list all read. Content lives here; layout lives in
 * components/product-page.tsx.
 */

export type ProductGroup = "Marketing" | "eCommerce" | "Security" | "Intelligence"

/** The groups, in menu order. */
export const PRODUCT_GROUPS: ProductGroup[] = ["Marketing", "eCommerce", "Security", "Intelligence"]

export type ProductSection = { icon: string; title: string; body: string }
export type ProductStep = { title: string; body: string }
export type ProductFaq = { question: string; answer: string }

export type ProductPage = {
  headline: string
  description: string
  /** Short lines under the hero description. */
  bullets?: string[]
  /** What the product actually is and does, one string per paragraph, before the feature cards. */
  content?: string[]
  /** The hero's buttons, in order. `style` defaults to a filled button; "link" renders as text. */
  heroCtas?: Array<{ label: string; href: string; style?: "primary" | "link" }>
  /** A photo beside the hero copy. */
  image?: { src: string; alt: string }
  /** A full-bleed photo behind the hero; the gradient is the fallback when there is none. */
  banner?: { src: string; alt: string }
  sections?: ProductSection[]
  sectionsTitle?: string
  sectionsIntro?: string
  /** The pricing tab this product sells on, e.g. "Sites". Omit when it has none. */
  plans?: { group: string; title: string; description: string }
  steps?: ProductStep[]
  stepsTitle?: string
  faqs?: ProductFaq[]
  closing?: { title: string; body: string; ctaLabel: string; ctaHref: string; secondaryLabel?: string; secondaryHref?: string }
}

export type Product = {
  slug: string
  name: string
  group: ProductGroup
  /** The one-line description used in the menu and lists. */
  blurb: string
  /** The product's logo, rendered exactly as stored here. */
  logo: ComponentType<{ className?: string }>
  href: string
  /** Industry slugs (from lib/industries.ts) this product is relevant to. */
  industries: string[]
  page?: ProductPage
}

export const products: Product[] = [
  {
    slug: "marketing",
    name: "Marketing Suite",
    group: "Marketing",
    blurb: "Get found by customers who are already looking.",
    logo: MarketingMark,
    href: "/products/marketing",
    industries: ["startups", "commerce", "professional-services", "creative-teams"],
  },
  {
    slug: "sites",
    name: "Sites",
    group: "Marketing",
    blurb: "Build your site in minutes and change it whenever you like.",
    logo: SitesMark,
    href: "/products/sites",
    industries: ["startups", "commerce", "professional-services", "creative-teams"],
    page: {
      headline: "Your business deserves a website that feels like you.",
      description: "You build at your own pace and make the choices yourself. You publish when you are ready.",
      bullets: [
        "Start with a template or a blank canvas.",
        "Make the words, images and design your own.",
        "Preview every detail before your site goes live.",
        "Connect your domain when you are ready.",
        "Keep customer enquiries together in one inbox.",
      ],
      heroCtas: [
        { label: "See plans", href: "#plans" },
        { label: "Book a call", href: "/contact", style: "link" },
      ],
      image: { src: "/images/sites-owner-reviewing-website.png", alt: "A small business owner reviewing their website on a laptop" },
      sectionsIntro: "You create a site that represents your business and publish it when it feels right. Enquiries from your forms land in the same dashboard as the rest of your work, and you do not need a separate hosting account.",
      sections: [
        { icon: "template", title: "A useful place to start", body: "Choose a ready-made starting point for your kind of business. Then make it yours with your own pages, writing and images." },
        { icon: "chat", title: "You stay in the driving seat", body: "Shape your site around your business. Use the tools that suit you, and ask for help only when you want it." },
        { icon: "publish", title: "Publish when you are ready", body: "Review your work and put your site online, with hosting included. You decide when it is ready to share." },
        { icon: "domain", title: "Bring your own domain", body: "Connect a domain like yourbusiness.com so customers can find you at an address that is yours." },
        { icon: "inbox", title: "Keep enquiries in one place", body: "Contact and booking forms send messages to your dashboard inbox, where you can read and follow up." },
        { icon: "mobile", title: "Ready for every screen", body: "Your site is designed to work across phones, tablets and computers, wherever customers find you." },
      ],
      plans: { group: "Plans", title: "Pick a plan", description: "One plan covers your website, your store and your marketing. Start free for 30 days, then pick the one that fits." },
      steps: [
        { title: "Choose how to begin", body: "Pick a template for a head start. Or open a blank canvas and build at your own pace." },
        { title: "Make it yours", body: "Add your own content and adjust the look and feel. Help is there if you want it. You never have to use it." },
        { title: "Review and publish", body: "Check your site and publish when you are happy. Connect your domain whenever you are ready." },
      ],
      faqs: [
        { question: "How much does a website cost?", answer: "Every plan includes a website, starting with Basic. The same plan also covers your store and your marketing." },
        { question: "Do I need any help to build my site?", answer: "No. Start from a template and add your own content. Make the decisions yourself." },
        { question: "Do I need to know how to code or design?", answer: "No. Start with a ready-made template and use the site tools to make it your own. You can also ask for help if you want it." },
        { question: "Can I use my own domain name?", answer: "Yes. Connect a domain you already own and your site will appear at that address." },
        { question: "Where do messages from my site go?", answer: "Entries from your site forms go to the Messages inbox in your dashboard, where you can read and follow up on each one." },
        { question: "Can I change my site after it is live?", answer: "Yes. Update your site whenever you need to and publish again when you are ready." },
        { question: "Can your team build the site for me?", answer: "Yes. Talk to our team about a custom build and the support you need." },
      ],
      closing: {
        title: "Make a home for your business online",
        body: "Start with a template and shape it into something that feels like you. Publish when you are ready.",
        ctaLabel: "Start building",
        ctaHref: "/signup",
        secondaryLabel: "Talk to us",
        secondaryHref: "/contact",
      },
    },
  },
  {
    slug: "ecommerce",
    name: "eCommerce",
    group: "eCommerce",
    blurb: "Set up your store in minutes to sell what you make.",
    logo: EcommerceMark,
    href: "/products/ecommerce",
    industries: ["commerce", "creative-teams"],
    page: {
      headline: "Everything you need to sell online in one plan.",
      description: "You get your own store, checkout and orders, and every sale carries 0% transaction fees. Set it up in minutes and start selling what you make.",
      bullets: [
        "Open your store and add your first product.",
        "Take payments by card and bank transfer.",
        "Deliver files and course access straight away.",
        "Keep orders, customers and payouts in one place.",
        "Sell from your own address as you grow.",
      ],
      heroCtas: [
        { label: "See plans", href: "#plans" },
        { label: "Book a call", href: "/contact", style: "link" },
      ],
      sectionsIntro: "Sell your own products from a store that carries your name. Every order, buyer and payout sits in the same dashboard as the rest of your work, and you do not need a separate shop account.",
      sections: [
        { icon: "store", title: "A store that is yours", body: "You get your own page with your name, your bio and your products. It is ready to share with a single link." },
        { icon: "products", title: "Sell whatever you make", body: "Sell digital downloads, courses, tickets, coaching and memberships from the same store." },
        { icon: "checkout", title: "Simple, familiar checkout", body: "Buyers pay by card or bank transfer. You keep every naira and dollar you charge because the transaction fee is 0%." },
        { icon: "orders", title: "Every order, handled", body: "Files and course access are delivered the moment a payment lands, and each order is listed with its buyer." },
        { icon: "customers", title: "Know who buys from you", body: "You see buyers and subscribers in one list, with what they have bought and what they have spent." },
        { icon: "payouts", title: "Get paid, your way", body: "Withdraw to your bank whenever you like. Or let payouts go out automatically every week." },
      ],
      plans: { group: "Plans", title: "Pick a plan", description: "Start with the 30-day free trial and choose a plan when you are ready. Every plan charges 0% transaction fees, and you do not need a card to begin." },
      steps: [
        { title: "Pick a plan", body: "Start with the 30-day free trial. Choose Basic, Grow or Advanced when you are ready." },
        { title: "Add your products", body: "Upload a file or write a course, set a price, and publish. Your store is live straight away." },
        { title: "Share your store", body: "Send your link. Take payments and watch orders and payouts come in." },
      ],
      faqs: [
        { question: "How much does it cost?", answer: "Your first 30 days are free, then plans start with Basic. Every plan charges 0% transaction fees, so you keep what you sell." },
        { question: "What can I sell?", answer: "Digital files, courses, tickets, coaching and memberships. Each product type has its own delivery, so buyers get what they paid for straight away." },
        { question: "How do buyers pay?", answer: "Buyers pay by card or bank transfer at checkout. You can withdraw to your bank yourself or let payouts go out every week." },
        { question: "Do I need my own domain?", answer: "No. Your store gets an address the moment you open it, and you can connect a domain of your own on the Advanced plan." },
        { question: "Are there transaction fees?", answer: "No. You pay for your plan and keep every sale. Nothing is taken from your products." },
        { question: "Can I start small?", answer: "Yes. Try everything free for 30 days with no card. Move up when you start selling more." },
      ],
      closing: {
        title: "Start selling what you make",
        body: "Set up your store in minutes and keep every sale. Grow when you are ready.",
        ctaLabel: "Start selling",
        ctaHref: "/signup",
        secondaryLabel: "Talk to us",
        secondaryHref: "/contact",
      },
    },
  },
  {
    slug: "pasive",
    name: "Pasive",
    group: "eCommerce",
    blurb: "Run storefronts, ordering, checkout and the workflows behind online sales.",
    logo: PasiveMark,
    href: "/brands/pasive",
    industries: ["commerce", "creative-teams"],
  },
  {
    slug: "pass",
    name: "Pass",
    group: "Security",
    blurb: "Sign visitors in, print badges and keep every visit on record.",
    logo: SecurityMark,
    href: "/pass",
    industries: ["professional-services", "startups", "commerce"],
    page: {
      headline: "Know who's in your building.",
      description: "Pass is the VisualCNS visitor sign-in system. It handles digital sign-in, prints visitor badges and keeps a record of every visit.",
      heroCtas: [
        { label: "Try the demo", href: "/visitors/demo" },
        { label: "See plans", href: "#plans", style: "link" },
      ],
      banner: { src: "/images/visualcns-visitor-reception-nigeria.png", alt: "A visitor signing in at a VisualCNS Pass tablet" },
      bullets: [
        "Visitors sign in on a tablet or their own phone.",
        "Print a badge with their name and host.",
        "Hosts are told the moment their guest arrives.",
        "Every visit is recorded, ready when you need it.",
      ],
      sectionsIntro: "Pass handles sign-in, tells hosts their guest is here and keeps a record of every visit.",
      sections: [
        { icon: "signature", title: "Quick sign-in and signed agreements", body: "Visitors sign in on a tablet at the front desk or scan a QR code with their phone. They sign your visitor agreement on screen, and the record is saved straight away." },
        { icon: "badge", title: "Visitor badges", body: "Print a visitor badge with the guest's name, who they are visiting and your logo." },
        { icon: "users", title: "Your staff list", body: "Add the people visitors can pick as their host. Each host gets told when their guest arrives." },
        { icon: "bell", title: "Instant alerts", body: "Hosts get an email when their visitor arrives. You can also send alerts to Slack, Microsoft Teams or any webhook." },
      ],
      plans: {
        group: ENTERPRISE_GROUP,
        title: "Pass comes with every Enterprise plan",
        description: "Pick the plan that covers your team. Every Enterprise plan includes Pass, and our team runs your marketing at the same time.",
      },
      steps: [
        { title: "Add your staff", body: "Add your hosts and turn on Slack or Teams alerts if you use them." },
        { title: "Open it on a tablet", body: "Open your sign-in page on a tablet at the front desk." },
        { title: "Keep every record", body: "Every visit is saved, so you can find any visitor in seconds." },
      ],
      faqs: [
        { question: "What is Pass?", answer: "Pass is VisualCNS Visitor Sign-in, a digital visitor book for your front desk. Visitors sign in on a tablet at reception, or on their own phone by scanning a QR code. The person they're visiting gets an email, and every visit is kept on record." },
        { question: "How does it work?", answer: "A visitor signs in on the tablet at reception, or on their own phone. They pick who they're here to see, and that person gets an email straight away. You always know who's in the building, and they sign out when they leave." },
        { question: "What else can it do?", answer: "Visitors can sign in and out on their own phone with a QR code. You can add your visitor terms, NDA or safety rules for visitors to agree to. Visitors can print a badge. Sign-in alerts can go to Slack, Microsoft Teams or a webhook. You can see who's in now, look back at past visits and download them as a spreadsheet. If the internet drops, the tablet saves sign-ins and sends them when it's back." },
        { question: "How much does it cost?", answer: `Pass is free for up to ${FREE_STAFF} staff. Beyond that it's part of every Enterprise plan: Pro is ${naira(GROWTH_NGN.pro)} a month for up to ${PLANS.business.staff} staff, Max is ${naira(GROWTH_NGN.max)} a month for up to ${GROWTH_MAX_STAFF} staff, and Ultra is ${naira(GROWTH_NGN.ultra)} a month for unlimited staff. Paid plans also include Pulse, and every plan includes Gaia.` },
        { question: "Is there a free trial?", answer: `Yes. Every new office gets a ${TRIAL_DAYS}-day trial with Pulse, no card needed. After that, Pass stays free for up to ${FREE_STAFF} staff.` },
        { question: "What does staff mean?", answer: "Staff are the people visitors can choose to visit. They get an email when their visitor arrives." },
        { question: "What if our sign-in link gets shared?", answer: "You can swap it for a new link or QR code in seconds, and the old one stops working straight away." },
        { question: "Can I try it first?", answer: "Yes. The demo shows exactly what visitors see. It doesn't save anything." },
      ],
      closing: {
        title: "Ready to replace your paper visitor book?",
        body: "Try the demo to see how your visitors will sign in.",
        ctaLabel: "Try the demo",
        ctaHref: "/visitors/demo",
      },
    },
  },
  {
    slug: "compliance-search",
    name: "Compliance Search",
    group: "Security",
    blurb: "Screen partners, suppliers and companies against global regulatory records.",
    logo: ComplianceSearchMark,
    href: "/products/compliance-search",
    industries: ["professional-services", "commerce", "finance", "legal"],
    page: {
      headline: "Know who you are doing business with.",
      description: "Screen partners, suppliers and companies against global regulatory records.",
      heroCtas: [{ label: "Book a call", href: "/contact" }],
      content: [
        "Compliance Search screens a person, company or topic word against enforcement and regulatory records. Each match comes back with its source, date and name-match strength, alongside the reason for the search, such as client onboarding.",
        "The records it covers include EFCC conviction registers from 2020 to 2024, EFCC press releases and news archives, the EFCC wanted list and interim forfeiture snapshots, and Nigeria sanctions list snapshots. There is a limited free check allowance before subscription, and every result carries caveats about register dates, name matching and the need for manual review.",
      ],
      sections: [
        { icon: "search", title: "Entity screening", body: "Search a name or a registration number and see what the records say before you sign." },
        { icon: "shield", title: "Global registry coverage", body: "It checks sanctions, watchlists and public registries across jurisdictions together." },
        { icon: "clipboard", title: "Audit-ready records", body: "You can save each check with its date and sources, ready for the next review." },
      ],
      closing: { title: "See it on your own data", body: "Bring a real example and we will walk through it with you.", ctaLabel: "Book a call", ctaHref: "/contact" },
    },
  },
  {
    slug: "market-research",
    name: "Market Research",
    group: "Intelligence",
    blurb: "Track country risk, sector news and currency signals.",
    logo: MarketResearchMark,
    href: "/products/market-research",
    industries: ["startups", "commerce", "professional-services", "finance"],
    page: {
      headline: "See the market before it moves.",
      description: "Track country risk, sector news, and currency signals with your team.",
      heroCtas: [{ label: "Book a call", href: "/contact" }],
      content: [
        "Market Research tracks public news, risk signals and connections across 12 African markets over the prior seven days, with updates every ten minutes. The markets covered are Nigeria, Ghana, Kenya, South Africa, Egypt, Côte d'Ivoire, Ethiopia, Tanzania, Uganda, Senegal, Rwanda and Cameroon.",
        "It surfaces weekly fieldwork risk across currency and prices, regulation and tax, security, strikes and labour, fuel and power, politics and elections, and ports and logistics. Teams can filter by market, sector or topic, inspect headlines and the connections between them, and carry research into projects with member chat, staged tasks with due dates, and a manager view with printable summaries.",
      ],
      sections: [
        { icon: "globe", title: "Country risk monitoring", body: "The tool shows what is changing in the places you buy from and sell to." },
        { icon: "chart", title: "Sector news monitoring", body: "It gathers the stories moving your market in one place." },
        { icon: "search", title: "Currency signal tracking", body: "It shows the rates that matter to you, the direction they are heading, and shares them with your team." },
      ],
      closing: { title: "See it on your own market", body: "Tell us where you buy and sell, and we will walk through what it shows.", ctaLabel: "Book a call", ctaHref: "/contact" },
    },
  },
  {
    slug: "sentinel",
    name: "Sentinel",
    group: "Intelligence",
    blurb: "Get alerted when rates and markets move against you.",
    logo: SentinelMark,
    href: "/products/sentinel",
    industries: ["commerce", "professional-services", "finance", "logistics"],
    page: {
      headline: "Watch the rates that move your margins.",
      description: "Watch currency rates and market shifts, and get alerted before margins move against you.",
      heroCtas: [{ label: "Book a call", href: "/contact" }],
      content: [
        "Sentinel is a market-awareness tool that runs in a web browser. It tracks a set of markets live, including crypto and instruments such as semiconductors, and runs standard technical indicators on them across several timeframes, from one minute to one day. It shows trend direction, momentum and the key long-term price levels in one place, and it can alert the team when conditions they choose are met. It does not trade, give investment advice or handle money. It describes what the market is doing and how it has behaved in similar conditions before, so a team can stay informed without checking several sites.",
        "Because the markets it tracks are a list we control, we can add the ones that a customer cares about, such as gold, silver and platinum, as long as there is a reliable data source for them. We would set up a watchlist around those metals, and could add a short daily summary the team can use alongside the market commentary, guides and videos they already publish. We would confirm exactly which metals and data sources are available before agreeing the scope.",
      ],
      sections: [
        { icon: "chart", title: "FX rate monitoring", body: "Follow the pairs you trade in without checking five tabs a day." },
        { icon: "radar", title: "Volatility detection", body: "See a move as it builds, not after it has eaten your margin." },
        { icon: "bell", title: "Threshold alerting", body: "You get a message when a rate crosses the line you set, so someone can act." },
      ],
      closing: { title: "Watch your own pairs", body: "Tell us the rates that matter and we will set it up with you.", ctaLabel: "Book a call", ctaHref: "/contact" },
    },
  },
  {
    slug: "thesis-audit",
    name: "ThesisAudit",
    group: "Intelligence",
    blurb: "Audit an academic project against your university's template.",
    logo: ThesisAuditMark,
    href: "/products/thesis-audit",
    industries: ["professional-services", "legal"],
    page: {
      headline: "Check the project before your department does.",
      description: "ThesisAudit checks an academic project against the template your university expects and returns an audit report.",
      heroCtas: [{ label: "Book a call", href: "/contact" }],
      content: [
        "ThesisAudit is an academic auditing product. You choose a university template and upload a project, and it generates an audit report. Word documents get the full audit, while PDFs are checked for references only.",
        "Templates include a generic Nigerian science and engineering template with its expected APA style, and you can flag a template that is not listed so we can add it. Run the audit and the report opens in the browser, showing what needs fixing before submission.",
      ],
      sections: [
        { icon: "layout", title: "University templates", body: "Pick the template your department expects, or flag one that is missing so we can add it." },
        { icon: "file-search", title: "Full audit or reference check", body: "Word files get the complete audit, while PDFs are checked for their references only." },
        { icon: "clipboard", title: "Readable audit report", body: "The report lists what to fix, in the order the project needs it." },
      ],
      closing: { title: "Run an audit before you submit", body: "Upload a project and see what the report finds.", ctaLabel: "Book a call", ctaHref: "/contact" },
    },
  },
]

/** Stage product pages served by /products/[id] alongside the catalogue products. */
export const stageProducts: Product[] = [
  {
    slug: "explore",
    name: "Explore",
    group: "Marketing",
    blurb: "Know your market before you spend.",
    logo: MarketResearchMark,
    href: "/products/explore",
    industries: ["startups", "commerce", "professional-services", "creative-teams"],
    page: {
      headline: "Know your market before you spend.",
      description: "Paste your website. Gaia researches your business, finds your competitors and defines the audiences most likely to buy from you.",
      heroCtas: [
        { label: "Start free", href: "/signup" },
        { label: "Book a call", href: "/contact", style: "link" },
      ],
      sections: [
        { icon: "globe", title: "Competitor discovery", body: "See who else is competing for your buyers and how they position themselves." },
        { icon: "customers", title: "Audience profiles", body: "Define the exact buyers most likely to purchase from you, ready for approval." },
        { icon: "search", title: "Market signals", body: "Spot shifts in demand, pricing and regulation before they affect your margin." },
      ],
      closing: {
        title: "Start with what the market is telling you",
        body: "Paste your website and let Gaia map your competitors and audiences in minutes.",
        ctaLabel: "Get started",
        ctaHref: "/signup",
        secondaryLabel: "Talk to us",
        secondaryHref: "/contact",
      },
    },
  },
  {
    slug: "measure",
    name: "Measure",
    group: "Intelligence",
    blurb: "See exactly where you stand.",
    logo: SentinelMark,
    href: "/products/measure",
    industries: ["startups", "commerce", "professional-services", "finance"],
    page: {
      headline: "See exactly where you stand.",
      description: "How strong your site is in Google next to each competitor, the searches they win that you don't, and the ads they are running right now.",
      heroCtas: [
        { label: "Start free", href: "/signup" },
        { label: "Book a call", href: "/contact", style: "link" },
      ],
      sections: [
        { icon: "chart", title: "Site strength benchmark", body: "Compare your search visibility directly against your closest competitors." },
        { icon: "search", title: "Search gap analysis", body: "Find the high-intent searches your competitors win that your site is missing." },
        { icon: "radar", title: "Live ad monitoring", body: "Track the active ads and messaging your competitors are running right now." },
      ],
      closing: {
        title: "Measure what actually moves the needle",
        body: "Benchmark your site and spot the gaps you can win.",
        ctaLabel: "Get started",
        ctaHref: "/signup",
        secondaryLabel: "Talk to us",
        secondaryHref: "/contact",
      },
    },
  },
  {
    slug: "act",
    name: "Act",
    group: "Marketing",
    blurb: "Get the work done, not a to-do list.",
    logo: SchedulesMark,
    href: "/products/act",
    industries: ["startups", "commerce", "professional-services", "creative-teams"],
    page: {
      headline: "Get the work done, not a to-do list.",
      description: "Leads with the right person to contact, outreach emails, pages, articles and posts, all drafted and waiting for you to check.",
      heroCtas: [
        { label: "Start free", href: "/signup" },
        { label: "Book a call", href: "/contact", style: "link" },
      ],
      sections: [
        { icon: "inbox", title: "Outreach & leads", body: "Qualified leads with the right contact person and tailored outreach emails ready to send." },
        { icon: "template", title: "Pages & articles", body: "New landing pages and articles drafted for your site, waiting for your approval." },
        { icon: "chat", title: "Scheduled posts", body: "Consistent social posts prepared for your channels so nothing slips." },
      ],
      closing: {
        title: "Move from insight to execution",
        body: "Review drafted emails, pages and posts in one place and approve what goes out.",
        ctaLabel: "Get started",
        ctaHref: "/signup",
        secondaryLabel: "Talk to us",
        secondaryHref: "/contact",
      },
    },
  },
  {
    slug: "advertise",
    name: "Advertise",
    group: "Marketing",
    blurb: "Reach buyers where they already are.",
    logo: CampaignsMark,
    href: "/products/advertise",
    industries: ["startups", "commerce", "professional-services", "creative-teams"],
    page: {
      headline: "Reach buyers where they already are.",
      description: "Ads with copy, images and video for each audience, aimed by job title and sending people to your site or store.",
      heroCtas: [
        { label: "Start free", href: "/signup" },
        { label: "Book a call", href: "/contact", style: "link" },
      ],
      sections: [
        { icon: "badge", title: "Audience-targeted creative", body: "Ad copy, images and video tailored for each buyer group you want to reach." },
        { icon: "customers", title: "Job-title precision", body: "Aim campaigns by role and intent so your budget reaches decision-makers." },
        { icon: "store", title: "Built to convert", body: "Send clicks straight to your site, store or landing page to capture enquiries and sales." },
      ],
      closing: {
        title: "Launch campaigns backed by your market data",
        body: "Turn what Explore and Measure found into ads ready to launch.",
        ctaLabel: "Get started",
        ctaHref: "/signup",
        secondaryLabel: "Talk to us",
        secondaryHref: "/contact",
      },
    },
  },
]

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug) ?? stageProducts.find((product) => product.slug === slug)
}

/** The other products, same group first (or the other Platform stages for stage pages). */
export function otherProducts(slug: string, limit = 4): Product[] {
  if (stageProducts.some((product) => product.slug === slug)) {
    return stageProducts.filter((product) => product.slug !== slug).slice(0, limit)
  }
  const current = getProduct(slug)
  return products
    .filter((product) => product.slug !== slug)
    .sort((a, b) => Number(b.group === current?.group) - Number(a.group === current?.group))
    .slice(0, limit)
}

/** The products tagged for one industry, in catalogue order. */
export function productsForIndustry(industrySlug: string): Product[] {
  return products.filter((product) => product.industries.includes(industrySlug))
}
