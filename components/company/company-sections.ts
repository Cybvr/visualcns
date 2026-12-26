import { Image as ImageIcon, Activity, Inbox, BadgeDollarSign, Building2, Mail, Contact, CreditCard, FileText, Fingerprint, Globe, Info, Landmark, Link2, ListTodo, Megaphone, Package, Plus, Receipt, Share2, Store, Swords, Tag, TrendingUp, Users, UsersRound, Wallet } from "lucide-react"

import { BookingsMark, LibraryMark, PluginsMark, ProjectsMark } from "@/components/brand/product-marks"

/** The sections of a company page, in menu order. Plain module so server routes can check a section too. */
export const COMPANY_SECTIONS = [
  { key: "projects", label: "Tasks", icon: ListTodo },
  // Campaigns: one goal each, with its own Marketing run. Called marketing-projects because "projects" is Tasks.
  { key: "marketing-projects", label: "Campaigns", icon: ProjectsMark },
  // Old address of Leads: every campaign's people, at company level.
  { key: "creators", label: "Leads", icon: Contact },
  { key: "social", label: "Posts", icon: Share2 },
  // Marketing: the company gives its website and the outreach flow runs from there.
  { key: "marketing", label: "Marketing", icon: Megaphone },
  // What the Marketing run finds: companies and people, the emails to them, and the ads.
  { key: "keywords", label: "Keywords", icon: Tag },
  { key: "competitors", label: "Competitors", icon: Swords },
  { key: "audiences", label: "Audiences", icon: UsersRound },
  { key: "leads", label: "Leads", icon: Contact },
  { key: "outreach", label: "Outreach", icon: Mail },
  { key: "email", label: "Inbox", icon: Inbox },
  // Meetings the company books; each goes on its Google Calendar when connected.
  { key: "bookings", label: "Bookings", icon: BookingsMark },
  { key: "ads", label: "Ads", icon: BadgeDollarSign },
  { key: "documents", label: "Documents", icon: FileText },
  // Articles and everything else made for marketing, in one list.
  { key: "library", label: "Library", icon: LibraryMark },
  // Images and videos, under Marketing.
  { key: "assets", label: "Assets", icon: ImageIcon },
  // The viewer's own Gaia builder chats (apps and websites), opened in the builder.
  { key: "domains", label: "Domains", icon: Link2 },
  // Home pages for the Websites, Finance and Security groups.
  { key: "business", label: "Business", icon: Building2 },
  { key: "finance-home", label: "Finance", icon: CreditCard },
  { key: "invoices", label: "Invoices", icon: FileText },
  { key: "storefront", label: "Storefront", icon: Store },
  { key: "products", label: "Products", icon: Package },
  { key: "create-product", label: "Add Product", icon: Plus },
  { key: "orders", label: "Orders", icon: Receipt },
  { key: "store-customers", label: "Customers", icon: Users },
  { key: "payouts", label: "Payouts", icon: Wallet },
  { key: "bank", label: "Bank", icon: Landmark },
  { key: "security-home", label: "Security", icon: Fingerprint },
  { key: "sites", label: "Websites", icon: Globe },
  { key: "tasks", label: "Tasks", icon: ListTodo },
  { key: "about", label: "About", icon: Info },
  { key: "team", label: "Team", icon: Users },
  { key: "activity", label: "Activity", icon: Activity },
  { key: "analytics", label: "Analytics", icon: TrendingUp },
  { key: "marketing-reports", label: "Reports", icon: FileText },
  { key: "billings", label: "Billing", icon: CreditCard },
  { key: "customers", label: "Customers", icon: Contact },
  // Connectors and skills the company installs into its dashboard. Prototype page for now.
  { key: "plugins", label: "Plugins", icon: PluginsMark },
  { key: "visitors", label: "Security", icon: Fingerprint },
] as const

export type CompanySectionKey = (typeof COMPANY_SECTIONS)[number]["key"]

/**
 * Where each section lives under /dashboard/{company}. Sections that share a
 * menu group nest under that group's folder (marketing/business); the rest stay
 * flat until they are migrated. A key absent here keeps its old flat path.
 */
export const COMPANY_SECTION_PATHS: Partial<Record<CompanySectionKey, string>> = {
  business: "marketing/business",
  keywords: "marketing/keywords",
  competitors: "marketing/competitors",
  audiences: "marketing/audiences",
  social: "marketing/social",
  projects: "tasks",
  leads: "marketing/leads",
  sites: "websites",
  domains: "websites/domains",
  customers: "contacts/customers",
  activity: "notifications",
  outreach: "marketing/outreach",
  ads: "marketing/ads",
  "finance-home": "finance",
  visitors: "security/visitors",
  invoices: "finance/invoices",
  storefront: "ecommerce/storefront",
  products: "ecommerce/products",
  "create-product": "ecommerce/products/new",
  orders: "ecommerce/orders",
  "store-customers": "ecommerce/customers",
  payouts: "ecommerce/payouts",
  bank: "ecommerce/bank",
  analytics: "marketing/analytics",
  "marketing-reports": "marketing/analytics/reports",
  documents: "finance/documents",
  library: "marketing/library",
  "marketing-projects": "marketing/projects",
  assets: "marketing/assets",
  email: "inbox",
  billings: "settings/billing",
  plugins: "plugins",
  bookings: "bookings",
}

/** The reverse lookup: a nested path back to its section key. */
export const COMPANY_PATH_SECTIONS: Record<string, CompanySectionKey> = Object.fromEntries(
  Object.entries(COMPANY_SECTION_PATHS).map(([key, path]) => [path, key as CompanySectionKey]),
)

export function isCompanySection(value: string | null | undefined): value is CompanySectionKey {
  return COMPANY_SECTIONS.some((s) => s.key === value)
}
