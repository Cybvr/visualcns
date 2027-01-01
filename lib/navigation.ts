/** Accept only local app destinations for post-auth redirects. */
export function safeReturnTo(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null
  let decoded: string
  try { decoded = decodeURIComponent(value) } catch { return null }
  if (/[\\\u0000-\u0020]/.test(decoded) || decoded.startsWith("//")) return null
  const url = new URL(value, "https://visualhq.invalid")
  const decodedUrl = new URL(decoded, "https://visualhq.invalid")
  if (url.origin !== "https://visualhq.invalid" || /^\/(login|signup)(\/|$)/.test(decodedUrl.pathname)) return null
  return `${url.pathname}${url.search}${url.hash}`
}

/** A company's own pages (dashboard, sections, settings) all live under /dashboard/{company}. */
export function companyPath(company: string): string {
  return `/dashboard/${encodeURIComponent(company)}`
}

/** A written document, open in the company's Library. */
export function companyDocumentPath(company: string, id: string): string {
  return `${companyPath(company)}/marketing/library?doc=${encodeURIComponent(`document:${id}`)}`
}

/** Where links to the old Documents page go. Invoices and contracts open on their own shared pages. */
export function oldDocumentPath(company: string, doc?: string | null): string {
  const [kind, id] = (typeof doc === "string" ? doc : "").split(":")
  if (id && (kind === "invoice" || kind === "contract")) return `/share/${kind}s/${encodeURIComponent(id)}`
  if (id && kind === "document") return companyDocumentPath(company, id)
  return `${companyPath(company)}/marketing/library`
}

export type NavItem = {
  name: string
  href: string
  description?: string
}

export const customerNavItems: NavItem[] = [
  { name: "Stories", href: "/stories", description: "What our work looks like in the world." },
  { name: "Case Studies", href: "/case-studies", description: "Explore our work and client projects." },
]

export const consultingNavItems: NavItem[] = [
  { name: "About", href: "/about", description: "Our story, values, and team." },
  { name: "FAQ", href: "/faq", description: "Answers about VisualCNS and our services." },
]

export const enterpriseNavItem = { name: "Enterprise", href: "/enterprise", description: "Managed security and intelligence for your organization." }

// Rendered after the Resources dropdown.
export const trailingNavItems: NavItem[] = [
  { name: "Pricing", href: "/pricing" },
]

export const helpNavItems: NavItem[] = [
  { name: "Ask Gaia", href: "/help", description: "Ask a question and get an answer." },
  { name: "FAQs", href: "/help?tab=faqs", description: "The questions we get most." },
  { name: "Blog", href: "/blog", description: "Free tools, practical guides and small business stories." },
  { name: "VS50", href: "/vs50", description: "Explore past and present editions of VS50." },
  { name: "Integrations", href: "/integrations", description: "Explore the tools you can connect to VisualCNS." },
]
