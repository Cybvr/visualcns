import { Image as ImageIcon, Activity, BadgeDollarSign, Building2, Mail, Bot, Contact, CreditCard, FileText, Fingerprint, Globe, House, Info, Landmark, Link2, ListTodo, Megaphone, Package, Plus, Receipt, Share2, Store, Swords, Tag, TrendingUp, Users, UsersRound, Wallet } from "lucide-react"

/** The sections of a company page, in menu order. Plain module so server routes can check a section too. */
export const COMPANY_SECTIONS = [
  { key: "projects", label: "Campaigns", icon: Megaphone },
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
  { key: "email", label: "Email", icon: Mail },
  { key: "ads", label: "Ads", icon: BadgeDollarSign },
  { key: "documents", label: "Documents", icon: FileText },
  // Images and videos, under Marketing.
  { key: "assets", label: "Assets", icon: ImageIcon },
  { key: "ngai", label: "Help", icon: Bot },
  // The viewer's own Ngai builder chats (apps and websites), opened in the builder.
  { key: "domains", label: "Domains", icon: Link2 },
  // Home pages for the Websites, Finance and Security groups.
  { key: "business", label: "Business", icon: Building2 },
  { key: "websites-home", label: "Websites", icon: Globe },
  { key: "finance-home", label: "Finance", icon: CreditCard },
  { key: "invoices", label: "Invoices", icon: FileText },
  { key: "ecommerce-home", label: "eCommerce", icon: House },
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
  { key: "billings", label: "Billing", icon: CreditCard },
  { key: "customers", label: "Customers", icon: Contact },
  { key: "visitors", label: "Security", icon: Fingerprint },
] as const

export type CompanySectionKey = (typeof COMPANY_SECTIONS)[number]["key"]

export function isCompanySection(value: string | null | undefined): value is CompanySectionKey {
  return COMPANY_SECTIONS.some((s) => s.key === value)
}
