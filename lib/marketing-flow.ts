/*
 * Marketing: the company gives its website and the flow does the rest, one step
 * at a time. Each step reads the ones before it and is saved on the company.
 */

export const FLOW_STEPS = [
  { key: "research", title: "Research your company" },
  { key: "competitors", title: "Explore competitors" },
  { key: "audiences", title: "Define audiences" },
  { key: "customers", title: "Find leads" },
  { key: "emails", title: "Write emails" },
  { key: "social", title: "Social media" },
  { key: "ads", title: "Ads" },
  { key: "articles", title: "Write articles" },
] as const

export type FlowStep = (typeof FLOW_STEPS)[number]["key"]

export const isFlowStep = (value: unknown): value is FlowStep => FLOW_STEPS.some((step) => step.key === value)

export type Research = { name: string; website: string; summary: string; keywords: string[] }

export type Competitors = {
  product: string
  points: string[]
  searches: string[]
  competitors: { name: string; url: string }[]
  /** Meta ads the competitors are running, from Adyntel through Firecrawl. */
  ads?: CompetitorAd[]
  /** How strong each website is in Google, 0 to 100, from Moz through Firecrawl. Keyed by host; includes the business's own site. */
  authority?: Record<string, number>
  /** Google searches the top competitors get found for, from Moz through Firecrawl. */
  keywords?: string[]
}

export type CompetitorAd = { competitor: string; headline: string; text: string; url: string }

export type Audience = { id: string; name: string; offer: string; pain: string; criteria: string[]; examples: string[] }

export type Customer = {
  id: string
  audienceId: string
  name: string
  url: string
  description: string
  country: string
  industry?: string
  /** From local business search, for businesses found on a map. */
  phone?: string
  address?: string
  rating?: number
  reviews?: number
}

export type Person = {
  id: string
  customerId: string
  name: string
  title: string
  company: string
  linkedin: string
  email?: string
  /** apollo/hunter/datalegion: the person's own address from that database. website: published on the company's site. none: looked, found nothing. */
  emailSource?: "apollo" | "hunter" | "datalegion" | "website" | "none"
  /** Hunter's or Data Legion's confidence, 0 to 100. */
  emailScore?: number
}

/** personId is empty on a draft written for an audience, before anyone is found; `to` is the address the company typed in. */
export type Email = {
  id: string; personId: string; audienceId?: string; to?: string; subject: string; body: string; sent?: boolean
  image?: string
  /** The line inboxes show after the subject. */
  previewText?: string
  /** Goes to a saved email list instead of one person. */
  listId?: string
  /** Set while anyone with the link can open it: the id of its share page. */
  shareId?: string
}

export type SocialPlan = { posts: { id: string; title: string; text: string; image?: string; scheduledAt?: string }[] }

/** What an ad's button can say. An ad with none has an empty `cta`. */
export const AD_BUTTONS = [
  "Apply now",
  "Book now",
  "Book travel",
  "Buy tickets",
  "Call now",
  "Contact us",
  "Donate now",
  "Download",
  "Explore more",
  "Get directions",
  "Get offer",
  "Get promotions",
  "Get quote",
  "Get showtimes",
  "Get updates",
  "Install now",
  "Learn more",
  "Like Page",
  "Listen now",
  "Open link",
  "Order now",
  "Play game",
  "Request time",
  "Save",
  "See details",
  "See menu",
  "Send message",
  "Send WhatsApp message",
  "Shop now",
  "Sign up",
  "Subscribe",
  "Use app",
  "View event",
  "Watch more",
]

export type Ad = { id: string; audienceId: string; headline: string; text: string; cta: string; jobTitles: string[]; image?: string; videoId?: string; /** Where its button goes. */ link?: string; /** Set while anyone with the link can open it. */ shareId?: string; /** Ticked off by the company once the ad is live in its own ads account. */ launched?: boolean }

/**
 * An article draft. Each is its own record rather than part of the run, so running
 * Marketing again adds to the Library and never clears it.
 */
export type Article = { id: string; title: string; /** HTML, as the editor saves it. */ body: string; keyword?: string; image?: string; status: "Draft" | "Published"; createdAt: string; updatedAt: string }

export type AdVideo =
  | { status: "queued" | "rendering" }
  | { status: "ready"; url: string }
  | { status: "failed"; message: string; retryable: boolean }

/** Steps the company has checked over and ticked off itself. */
export type ReviewedStep = "audiences"

export type FlowState = {
  website: string
  research?: Research
  competitors?: Competitors
  audiences?: Audience[]
  customers?: Customer[]
  /** Decision makers, one per customer, found together with the customers step. Not a step of its own. */
  people?: Person[]
  emails?: Email[]
  social?: SocialPlan
  ads?: Ad[]
  /** The articles this run wrote, by id. Their words live in the Library. */
  articles?: { ids: string[] }
  /** Steps the company chose to skip. They count as done, with nothing in them. */
  skipped?: FlowStep[]
  reviewed?: ReviewedStep[]
  /** Keywords the company added itself. Kept when Marketing runs again. */
  myKeywords?: string[]
  updatedAt?: string
}

/**
 * Whether a run's results are ready to show. Articles come last and can be written any
 * time from the Library, so runs from before that step existed still count as finished.
 */
export const NEEDED_STEPS = FLOW_STEPS.filter((step) => step.key !== "articles")

/** Steps after this one, which a new run of it makes out of date. */
export function stepsAfter(step: FlowStep): FlowStep[] {
  const index = FLOW_STEPS.findIndex((item) => item.key === step)
  return FLOW_STEPS.slice(index + 1).map((item) => item.key)
}

export function hostOf(url: string) {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "")
  } catch {
    return ""
  }
}

/** What a skipped step holds: nothing, in the shape later steps expect. */
export const EMPTY_STEP: { [K in FlowStep]: NonNullable<FlowState[K]> } = {
  research: { name: "", website: "", summary: "", keywords: [] },
  competitors: { product: "", points: [], searches: [], competitors: [] },
  audiences: [],
  customers: [],
  emails: [],
  social: { posts: [] },
  ads: [],
  articles: { ids: [] },
}
