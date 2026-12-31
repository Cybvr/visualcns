const DASHBOARD_SECTION_TITLES: Record<string, string> = {
  account: "Account",
  analytics: "Analytics",
  admin: "Admin",
  chat: "Chats",
  calendar: "Calendar",
  chats: "All Chats",
  clients: "Companies",
  companies: "Companies",
  contracts: "Contracts",
  documents: "Documents",
  artifacts: "Library",
  integrations: "Integrations",
  gaia: "Agent builder",
  drive: "Library",
  email: "Email",
  invoices: "Invoices",
  crm: "Contacts",
  leads: "Contacts",
  media: "Media",
  notes: "Notes",
  overview: "Overview",
  projects: "Tasks",
  settings: "Settings",
  tasks: "Tasks",
  users: "Contacts",
  visitors: "Visitors",
}

const COMPANY_SECTION_TITLES: Record<string, string> = {
  about: "Home",
  activity: "Notifications",
  analytics: "Analytics",
  "brand-health": "Marketing",
  documents: "Documents",
  drive: "Documents",
  finance: "Documents",
  media: "Documents",
  messages: "Messages",
  notes: "Documents",
  notifications: "Notifications",
  projects: "Tasks",
  social: "Social Media",
  marketing: "Marketing",
  leads: "Leads",
  outreach: "Outreach",
  ads: "Ads",
  library: "Library",
  "marketing-projects": "Campaigns",
  assets: "Assets",
  "finance-home": "Finance",
  invoices: "Invoices",
  products: "Products",
  plugins: "Plugins",
  "security-home": "Security",
  sites: "Websites",
  domains: "Domains",
  tasks: "Tasks",
  team: "Team",
  visitors: "Security",
}

type SearchParamsReader = Pick<URLSearchParams, "get">

export function readableUrlPart(value: string, fallback = "Page") {
  let decoded = value
  try { decoded = decodeURIComponent(value) } catch { /* Keep the encoded value as a safe fallback. */ }
  const readable = decoded
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
  return readable || fallback
}

export function companySectionTitle(section: string | null | undefined, fallback = "Home") {
  return section ? COMPANY_SECTION_TITLES[section.toLowerCase()] || readableUrlPart(section, fallback) : fallback
}

function recordSection(plural: string, singular: string, record?: string, action?: string) {
  if (!record) return plural
  if (record === "new") return `New ${singular}`
  return action === "edit" ? `Edit ${singular}` : singular
}

export function dashboardClientRef(pathname: string, searchParams?: SearchParamsReader) {
  const segments = pathname.split("/").filter(Boolean)
  // The company dashboard's own addresses: /dashboard/{company}/…
  if (segments[0] === "dashboard") return segments[1] || ""
  return ["clients", "companies"].includes(segments[1] || "")
    ? segments[2] || searchParams?.get("client") || ""
    : ""
}

export function dashboardPageTitle(pathname: string, searchParams?: SearchParamsReader) {
  const segments = pathname.split("/").filter(Boolean)
  const section = segments[1]
  const record = segments[2]
  const action = segments[3]

  // A company's own dashboard: /dashboard/{company}/{section}.
  if (segments[0] === "dashboard") return companySectionTitle(record, "Home")

  if (!section) return "Home"

  if (section === "account") {
    const accountTitles: Record<string, string> = {
      platform: "Platform",
      business: "Business Settings",
      customization: "App Settings",
      data: "Data",
      integrations: "Integrations",
      knowledge: "Knowledge",
      notifications: "Notifications",
      profile: "Profile",
      team: "Team",
    }
    return record ? accountTitles[record] || readableUrlPart(record) : "My Account"
  }
  if (section === "email" && record === "lists") return "Lists"
  if (section === "admin") return "Admin"
  if (section === "settings") return record === "discount-codes" ? "Discount Codes" : record === "theme" ? "Theme" : "Settings"
  if (section === "clients" || section === "companies") {
    const clientRef = record || searchParams?.get("client")
    if (!clientRef) return "Companies"
    if (action === "edit") return "Edit Company"
    const tab = searchParams?.get("tab") || (searchParams?.get("automation") || searchParams?.get("campaign") || searchParams?.get("task") ? "projects" : null)
    return tab === "activity" ? "Home" : tab === "about" ? "Settings" : companySectionTitle(tab, "Home")
  }
  if (section === "contracts") return recordSection("Contracts", "Contract", record, action)
  if (section === "documents") return recordSection("Documents", "Document", record, action)
  if (section === "invoices") return recordSection("Invoices", "Invoice", record, action)
  if (section === "projects") return "Tasks"
  if (section === "tasks") return record ? "Task" : "Tasks"
  return DASHBOARD_SECTION_TITLES[section] || "Dashboard"
}
