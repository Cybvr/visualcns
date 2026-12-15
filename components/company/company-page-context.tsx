"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Bell, FolderOpen, House } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { COMPANY_PATH_SECTIONS, COMPANY_SECTION_PATHS, COMPANY_SECTIONS, type CompanySectionKey } from "@/components/company/company-sections"
import type { SectionNavItem } from "@/components/company/section-nav"
import type { CompanyDetailsPatch } from "@/components/company/company-sidebar"
import type { BrandKit } from "@/lib/organizations"
import { siteUrl } from "@/lib/email-composer"
import type { Contract, Invoice } from "@/lib/billing"
import type { CompanyDocument } from "@/lib/company-documents"
import type { CompanyLink, PublicTeamMember } from "@/lib/organizations"
import type { Project } from "@/lib/projects"
import { deleteTask, getPublicTasksByCompanyId, getTasks, tsToMillis, updateTask, type Task } from "@/lib/tasks"
import type { AppUser } from "@/lib/users"
import { worksAt } from "@/lib/company-membership"

export { COMPANY_SECTIONS, isCompanySection, type CompanySectionKey } from "@/components/company/company-sections"

/** Marketing pages after Social Media, in menu order. Overview comes first, before Campaigns. */
const OLD_MARKETING_KEYS = ["brand-health", "pulse", "reports", "insights", "seo", "reviews", "google-ads", "business-profile", "marketing-settings"]
const MARKETING_KEYS: CompanySectionKey[] = ["marketing", "keywords", "competitors", "audiences", "leads", "outreach", "ads", "finance-home", "storefront", "products", "create-product", "orders", "store-customers", "payouts", "bank", "invoices", "security-home"]

export interface CompanyPagePerson {
  id: string
  name: string
  subtitle?: string
  email?: string
  phone?: string
  role?: string
  photoUrl?: string
  adminUser?: AppUser
}

export interface CompanyPageCompany {
  id: string
  agencyId?: string
  name: string
  slug?: string
  logoUrl?: string
  categoryLabel: string
  brandKit?: BrandKit
  industry?: string
  location?: string
  address?: string
  phone?: string
  website?: string
  links?: CompanyLink[]
  description?: string
  targetCustomers?: string
  companySize?: string
  source?: string
  linkedIn?: string
  tags?: string[]
  primaryContactId?: string
  media?: string[]
  publicTeam?: PublicTeamMember[]
}

export interface CompanyPageAdmin {
  sharePath: string
  onViewWorkspace: (person: AppUser) => void
  onMediaChange?: (urls: string[]) => Promise<void>
  onUpdateCompany: (patch: CompanyDetailsPatch) => Promise<void>
  /** Attach an existing contact to this company without creating a new account. */
  onAddExistingContact?: (contactId: string) => Promise<void>
  /** Attach a contact to this company (if needed) and make them the primary contact. */
  onSelectPrimaryContact?: (contactId: string) => Promise<void>
  reload: () => Promise<void>
  /** Removes the client's account; offered as Delete client in the header menu. */
  onDeleteClient?: () => Promise<void>
  /** Logo, name and public address, shown at the top of the account details. */
  profileSettings?: (extra: ReactNode) => ReactNode
}

export interface CompanyPageData {
  company: CompanyPageCompany
  people: CompanyPagePerson[]
  /** All contacts across the workspace, for choosing a primary contact. */
  allContacts?: CompanyPagePerson[]
  projects: Project[]
  invoices: Invoice[]
  contracts: Contract[]
  documents?: CompanyDocument[]
  admin?: CompanyPageAdmin
  emptyProjectsLabel?: string
  /** Query values every section link keeps, e.g. the open client when the page sits inside the clients list. */
  keepParams?: Record<string, string>
}

/**
 * How sections are addressed. "routes" gives each one its own page at
 * /{slug}/{section}; "tabs" keeps them on one page behind ?tab=.
 */
export type CompanySectionMode = "routes" | "tabs"

interface CompanyPageValue extends CompanyPageData {
  documents: CompanyDocument[]
  emptyProjectsLabel: string
  isAdmin: boolean
  canSeeVisitors: boolean
  canManageTeam: boolean
  canEditDocuments: boolean
  visitorAgencyId: string
  sections: SectionNavItem<CompanySectionKey>[]
  section: CompanySectionKey
  sectionHref: (key: CompanySectionKey, query?: Record<string, string>) => string
  goToSection: (key: CompanySectionKey, query?: Record<string, string>) => void
  /** Change query values on the current page, keeping the section. */
  updateParams: (next: Record<string, string | null>, replace?: boolean) => void
  /** "routes" is the public /{slug}/{section} page, which titles each section itself. */
  mode: CompanySectionMode
  absoluteUrl: (path: string) => string
  tasks: Task[]
  tasksLoading: boolean
  deletingTaskId: string | null
  patchTask: (id: string, patch: Partial<Task>) => void
  removeTask: (id: string) => void
  refreshTasks: () => void
  /** True while a section shows one open record (like a campaign) with its own title. */
  recordOpen: boolean
  setRecordOpen: (open: boolean) => void
  /** Optional item count shown beside the current section title. */
  sectionCount: number | null
  setSectionCount: (count: number | null) => void
}

export const CompanyPageContext = createContext<CompanyPageValue | null>(null)

/** The company page's data when inside one, otherwise null. */
export function useOptionalCompanyPage() {
  return useContext(CompanyPageContext)
}

export function useCompanyPage() {
  const value = useContext(CompanyPageContext)
  if (!value) throw new Error("useCompanyPage must be used inside CompanyPageProvider")
  return value
}

/** Publishes the active page's item count to the shell title while mounted. */
export function useSectionCount(count: number | null) {
  const setSectionCount = useContext(CompanyPageContext)?.setSectionCount
  useEffect(() => {
    if (!setSectionCount) return
    setSectionCount(count)
    return () => setSectionCount(null)
  }, [count, setSectionCount])
}

/**
 * Holds the company data, permissions, navigation and shared task list for
 * every company section, on both the dashboard and the public page.
 */
export function CompanyPageProvider({
  mode,
  children,
  ...data
}: CompanyPageData & { mode: CompanySectionMode; children: ReactNode }) {
  const { company, projects, admin } = data
  const router = useRouter()
  const pathname = usePathname() ?? ""
  const searchParams = useSearchParams()
  const isAdmin = Boolean(admin)

  // Visitors are private: the agency and the company's own signed-in staff only.
  // Same rule as /api/visitors/staff, so an agency admin sees it on the public page too.
  const { appUser, isImpersonating } = useAuth()
  const canSeeVisitors = isAdmin
    || appUser?.role === "superadmin"
    || (appUser?.role === "admin" && Boolean(appUser.agencyId) && appUser.agencyId === company.agencyId)
    || worksAt(appUser, company.id)
  const sections = useMemo(() => {
    // Tasks and media live inside each campaign, so they have no menu entry of their own.
    const visible = COMPANY_SECTIONS
      .filter((item) => item.key !== "tasks")
      // Team sits on Account in the dashboard tabs.
      .filter((item) => mode === "routes" || item.key !== "team")
      .filter((item) => mode === "routes" || item.key !== "ngai")
      // Sites lists the viewer's own builder chats, so it only belongs on the company page itself.
      .filter((item) => mode === "routes" || item.key !== "sites")
      // The Marketing pages belong on the company's own pages, not the dashboard tabs.
      .filter((item) => mode === "routes" || !MARKETING_KEYS.includes(item.key))
      // Domains belong to the company's own websites, and only its staff and the agency manage them.
      .filter((item) => (mode === "routes" && canSeeVisitors) || item.key !== "domains")
      // Social holds private DMs and posting, so it follows the same rule as Visitors.
      .filter((item) => !["visitors", "security-home", "messages", "social"].includes(item.key) || canSeeVisitors)
      // Customers are the company's private contacts: its own staff and the agency only.
      .filter((item) => item.key !== "customers" || canSeeVisitors)
    if (mode !== "routes") {
      // Dashboard tabs open on Home: the company's activity, with its name and logo on top.
      // The account details sit on Home, so there is no Account or Content tab.
      // Documents and Assets are one Artifacts tab here, and Billing, Customers and Security stay off it.
      const home = visible.find((item) => item.key === "activity")
      return [
        ...(home ? [{ ...home, label: "Home", icon: House }] : []),
        ...visible
          .filter((item) => !["activity", "about", "assets", "billings", "customers", "visitors", "security-home", "social", "analytics", "projects", "tasks", "invoices", "products"].includes(item.key))
          .map((item) => item.key === "documents" ? { ...item, label: "Artifacts", icon: FolderOpen } : item),
      ]
    }
    const about = visible.find((item) => item.key === "about")!
    const find = (key: CompanySectionKey) => visible.find((item) => item.key === key)
    const activity = find("activity")
    const order = [
      { ...about, label: "Home", icon: House },
      // The company's mailbox, on its own rather than under Marketing.
      find("email"),
      find("ngai"),
      // Websites, Marketing, Finance, Contacts, then Security, as the menu shows them.
      find("sites"),
      find("domains"),
      find("marketing"),
      find("business"),
      find("keywords"),
      find("competitors"),
      find("audiences"),
      find("outreach"),
      find("social"),
      find("ads"),
      find("projects"),
      find("assets"),
      find("finance-home"),
      find("invoices"),
      find("documents"),
      find("orders"),
      find("products"),
      find("create-product"),
      find("storefront"),
      find("store-customers"),
      find("payouts"),
      find("bank"),
      find("billings"),
      find("leads"),
      find("customers"),
      find("security-home"),
      find("visitors"),
      find("analytics"),
      activity && { ...activity, label: "Notifications", icon: Bell },
    ]
    return order.filter((item): item is NonNullable<typeof item> => Boolean(item))
  }, [canSeeVisitors, mode])

  // Company pages live at /dashboard/{company}/{section}; the admin tab view keeps the bare path.
  const segments = pathname.split("/").filter(Boolean)
  const basePath = mode === "routes" ? `/${segments.slice(0, 2).join("/")}` : pathname
  // A nested group route (marketing/business) resolves through the path map first.
  // Longest prefix wins, so /marketing/assets/x still reads as Assets.
  const nestedPath = mode === "routes" ? segments.slice(2).join("/") : ""
  const nestedKey = Object.keys(COMPANY_PATH_SECTIONS)
    .filter((path) => nestedPath === path || nestedPath.startsWith(`${path}/`))
    .sort((a, b) => b.length - a.length)[0]
  const requested = mode === "routes" ? (nestedKey ? COMPANY_PATH_SECTIONS[nestedKey] : segments[2]) : searchParams.get("tab")
  // Old Marketing pages (Pulse, Insights, SEO and the rest) are now the one Marketing page.
  const requestedSection = OLD_MARKETING_KEYS.includes(requested ?? "")
    ? "marketing"
    : requested === "tasks" || (mode !== "routes" && requested === "social")
      ? "projects"
      : requested === "drive" || requested === "documents" || requested === "media" || requested === "notes" || requested === "finance" || (mode !== "routes" && requested === "assets")
        ? "documents"
      : requested === "settings"
        ? "about"
        : mode === "routes" && requested === "creators"
          ? "leads"
        : mode === "routes" && requested === "notifications"
            ? "activity"
            : requested
  const section: CompanySectionKey = sections.some((s) => s.key === requestedSection)
    ? (requestedSection as CompanySectionKey)
    : mode === "routes" ? "about" : searchParams.get("task") || searchParams.get("campaign") ? "projects" : "activity"

  function sectionHref(section: CompanySectionKey, query: Record<string, string> = {}) {
    const key = section === "tasks" ? "projects" : section === "security-home" ? "visitors" : section
    const params = new URLSearchParams({ ...data.keepParams, ...query })
    let path = basePath
    if (mode === "routes") {
      const nested = COMPANY_SECTION_PATHS[key]
      if (nested) path = `${basePath}/${nested}`
      // Documents is called Drive, and so is its address.
      else if (key !== "about") path = `${basePath}/${key === "activity" ? "notifications" : key === "documents" ? "drive" : key}`
    } else if (key !== "activity") {
      params.set("tab", key === "about" ? "settings" : key === "documents" ? "drive" : key)
    }
    const search = params.toString()
    return search ? `${path}?${search}` : path
  }

  function goToSection(key: CompanySectionKey, query?: Record<string, string>) {
    router.push(sectionHref(key, query), { scroll: false })
  }

  function updateParams(next: Record<string, string | null>, replace = false) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(next)) {
      if (value === null) params.delete(key)
      else params.set(key, value)
    }
    const search = params.toString()
    const href = search ? `${pathname}?${search}` : pathname
    if (replace) router.replace(href, { scroll: false })
    else router.push(href, { scroll: false })
  }

  const [tasks, setTasks] = useState<Task[]>([])
  const [tasksLoading, setTasksLoading] = useState(true)
  const [taskRevision, setTaskRevision] = useState(0)
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null)
  const [recordOpen, setRecordOpen] = useState(false)
  const [sectionCount, setSectionCount] = useState<number | null>(null)
  // Tasks feed both the Tasks and Activity sections, so they load once here.
  useEffect(() => {
    let active = true
    setTasksLoading(true)
    async function loadTasks() {
      try {
        if (isAdmin) {
          // Older tasks can carry a stale companyId while the tasks table still
          // names this client. Keep those visible on the admin company page.
          const projectIds = new Set(projects.map((project) => project.id))
          const companyName = company.name.trim().toLowerCase()
          const found = (await getTasks())
            .filter((task) =>
              task.companyId === company.id ||
              (task.projectId && projectIds.has(task.projectId)) ||
              (companyName && task.client?.trim().toLowerCase() === companyName),
            )
            .sort((a, b) => Math.max(tsToMillis(b.updatedAt), tsToMillis(b.createdAt)) - Math.max(tsToMillis(a.updatedAt), tsToMillis(a.createdAt)))
          if (active) setTasks(found)
          return
        }

        const found = (await getPublicTasksByCompanyId(company.id))
          .sort((a, b) => Math.max(tsToMillis(b.updatedAt), tsToMillis(b.createdAt)) - Math.max(tsToMillis(a.updatedAt), tsToMillis(a.createdAt)))
        if (active) setTasks(found)
      } catch {
        if (active) setTasks([])
      } finally {
        if (active) setTasksLoading(false)
      }
    }

    void loadTasks()
    return () => { active = false }
  }, [company.id, company.name, isAdmin, projects, taskRevision])

  function patchTask(id: string, patch: Partial<Task>) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...patch } : task))
    void updateTask(id, patch)
      .catch(() => toast.error("Could not update task."))
      .finally(() => setTaskRevision((current) => current + 1))
  }

  function removeTask(id: string) {
    setDeletingTaskId(id)
    void deleteTask(id)
      .then(() => setTasks((current) => current.filter((task) => task.id !== id)))
      .catch(() => toast.error("Could not delete task."))
      .finally(() => {
        setDeletingTaskId(null)
        setTaskRevision((current) => current + 1)
      })
  }

  const value: CompanyPageValue = {
    ...data,
    documents: data.documents ?? [],
    emptyProjectsLabel: data.emptyProjectsLabel ?? "No campaigns yet.",
    isAdmin,
    canSeeVisitors,
    // The company's own staff and agency admins manage the team; each person is a seat.
    canManageTeam: canSeeVisitors,
    canEditDocuments: isAdmin && !isImpersonating,
    visitorAgencyId: company.agencyId || appUser?.agencyId || "",
    sections,
    section,
    sectionHref,
    goToSection,
    updateParams,
    mode,
    absoluteUrl: siteUrl,
    tasks,
    tasksLoading,
    deletingTaskId,
    patchTask,
    removeTask,
    refreshTasks: () => setTaskRevision((current) => current + 1),
    recordOpen,
    setRecordOpen,
    sectionCount,
    setSectionCount,
  }

  return <CompanyPageContext.Provider value={value}>{children}</CompanyPageContext.Provider>
}
