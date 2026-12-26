"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, ArrowUpRight, BarChart3, Check, ChevronDown, CirclePlus, MoreVertical, X, List, Send, Trash2, BadgeDollarSign, Building2, Contact, Ellipsis, Mail, CreditCard, FileText, GalleryVerticalEnd, House, Image as ImageIcon, Landmark, LayoutTemplate, Link2, Package, PenSquare, Pin, PinOff, Plus, Receipt, Settings, Share2, Store, Swords, Tag, Users, UsersRound, Wallet } from "lucide-react"

import { CompanyGaiaProvider } from "@/components/agent/ngai"
import { BookingsMark, CampaignsMark, SchedulesMark, ContactsMark, EcommerceMark, InboxMark, InsightsMark, LibraryMark, MarketResearchMark, PluginsMark, ProjectsMark, SitesMark } from "@/components/brand/product-marks"
import { useProjects } from "@/components/company/sections/use-projects"
import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { useSubscription } from "@/components/company/company-plan"
import { CompanySearch } from "@/components/company/company-search"
import { SETTINGS_PAGES } from "@/components/company/company-settings-layout"
import { MobileMenuBar } from "@/components/company/mobile-menu-bar"
import { PHONE_SEARCH_SLOT } from "@/components/dashboard/phone-search"
import { MobileNav } from "@/components/company/mobile-nav"
import { OrganizationSwitcher } from "@/components/company/organization-switcher"
import { CompanyGaiaPanel } from "@/components/company/ngai-panel"
import { ItemActionsProvider } from "@/components/dashboard/item-menu"
import { SidebarNewChat, SidebarRecentChats } from "@/components/company/sidebar-chats"
import { useSidebarPins } from "@/components/company/use-sidebar-pins"
import { SidebarTakeoverMenu, SidebarTakeoverProvider } from "@/components/company/sidebar-takeover"
import { companySettingsPath, SettingsPanel } from "@/components/company/settings-sidebar"
import { NotificationsButton } from "@/components/dashboard/notifications-button"
import { DashboardSidebarFrame, dashboardChromeInset, dashboardInsetClass } from "@/components/dashboard/sidebar-frame"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { buildActivity, type ActivityItem } from "@/lib/activity"
import { NavUser } from "@/components/nav-user"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { invoiceIsOverdue } from "@/lib/invoice-reminders"
import { planAccess } from "@/lib/subscription"
import { tsToMillis } from "@/lib/timestamps"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

type MenuGroupItem = { key: string; label: string; href: string; /** Opens in a new window on larger screens. */ newWindow?: boolean; icon?: ComponentType<{ className?: string }>; count?: number; alert?: number; /** A green dot for a running campaign. */ running?: boolean; pin?: PinControl }

type PinControl = { pinned: boolean; onToggle: () => void }

/** Pins a menu row, or takes the pin off. Shows on hover, and always on phones, where there is no hover. */
function PinButton({ pin, label, className }: { pin?: PinControl; label: string; className?: string }) {
  if (!pin) return null
  const Icon = pin.pinned ? PinOff : Pin
  return (
    <SidebarMenuAction
      type="button"
      onClick={pin.onToggle}
      aria-label={`${pin.pinned ? "Unpin" : "Pin"} ${label}`}
      title={pin.pinned ? "Unpin" : "Pin"}
      className={cn("top-1.5 text-muted-foreground focus-visible:opacity-100 max-md:top-2.5! max-md:right-3 md:opacity-0", className)}
    >
      <Icon aria-hidden="true" />
    </SidebarMenuAction>
  )
}

/** Icons for the pages under each menu heading. */
const SUBMENU_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  sites: LayoutTemplate,
  domains: Link2,
  marketing: House,
  analytics: BarChart3,
  "marketing-reports": FileText,
  keywords: Tag,
  business: Building2,
  competitors: Swords,
  audiences: UsersRound,
  leads: Contact,
  customers: Users,
  outreach: Mail,
  email: Mail,
  ads: BadgeDollarSign,
  projects: SchedulesMark,
  social: Share2,
  library: LibraryMark,
  assets: ImageIcon,
  "finance-home": House,
  invoices: FileText,
  documents: FileText,
  storefront: Store,
  products: Package,
  "create-product": Plus,
  orders: Receipt,
  "store-customers": Users,
  payouts: Wallet,
  bank: Landmark,
  billings: CreditCard,
  plugins: PluginsMark,
  bookings: BookingsMark,
  "security-home": House,
  visitors: Users,
}

const MENU_ROW = "h-8 gap-2 px-2 max-md:h-10 max-md:min-h-10 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"

/** A main menu heading that opens to its pages. */
function MenuGroup({ icon: Icon, label, items, active, pin }: {
  icon: ComponentType<{ className?: string }>
  label: string
  items: MenuGroupItem[]
  active: string | null
  pin?: PinControl
}) {
  const { state, isMobile } = useSidebar()
  const [open, setOpen] = useState(active !== null)
  useEffect(() => { if (active) setOpen(true) }, [active])
  const collapsed = state === "collapsed" && !isMobile

  return (
    <SidebarMenuItem>
      {collapsed ? (
        <SidebarMenuButton asChild isActive={active !== null} tooltip={label} className="h-8 gap-2 px-2">
          <CompanySidebarLink href={items[0].href}>
            <Icon className="h-4 w-4" />
            <span className="sidebar-nav-label">{label}</span>
          </CompanySidebarLink>
        </SidebarMenuButton>
      ) : (
        <SidebarMenuButton
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          isActive={active !== null && !open}
          tooltip={label}
          className={cn(MENU_ROW, "max-md:pr-3!")}
        >
          <Icon className="h-4 w-4" />
          <span className="sidebar-nav-label">{label}</span>
          {/* Phones show which headings open, as the full-screen menu does. */}
          <ChevronDown className={cn("ml-auto transition-transform md:hidden", open && "rotate-180")} aria-hidden="true" />
        </SidebarMenuButton>
      )}
      <PinButton pin={pin} label={label} className="group-hover/menu-item:opacity-100 max-md:right-11" />
      {open && !collapsed && (
        <SidebarMenuSub>
          {items.map((item) => (
            <SidebarMenuSubItem key={item.key}>
              <SidebarMenuSubButton asChild isActive={active === item.key} className={cn("h-7 max-md:h-9", item.pin && "pr-8")}>
                <CompanySidebarLink href={item.href} {...(item.newWindow && !isMobile ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {item.icon && <item.icon className="size-4 shrink-0 max-md:size-[18px]" aria-hidden="true" />}
                  <span className="sidebar-nav-label min-w-0 flex-1 truncate">{item.label}</span>
                  {item.running && (
                    <span className="size-2 shrink-0 rounded-full bg-emerald-500" role="img" aria-label="Running" title="Running" />
                  )}
                  {item.newWindow && <ArrowUpRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-label="Opens in a new window" />}
                  {item.count !== undefined && (
                    <span className="ml-auto inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary surface-caption tabular-nums text-primary-foreground">
                      {item.count}
                    </span>
                  )}
                  {Boolean(item.alert) && (
                    <span
                      className="ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 surface-caption tabular-nums text-destructive-foreground"
                      aria-label={`${item.alert} overdue invoice${item.alert === 1 ? "" : "s"}`}
                    >
                      {item.alert! > 99 ? "99+" : item.alert}
                    </span>
                  )}
                </CompanySidebarLink>
              </SidebarMenuSubButton>
              <PinButton pin={item.pin} label={item.label} className="top-1 group-hover/menu-sub-item:opacity-100 max-md:top-2!" />
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  )
}

/** The Inbox's folders, each at /dashboard/{company}/inbox/{folder}. */
// No Inbox folder: company Google connections can send but not read mail (reading needs Google's paid audit).
const INBOX_FOLDERS = [
  { key: "compose", label: "Compose", icon: PenSquare },
  { key: "drafts", label: "Drafts", icon: FileText },
  { key: "sent", label: "Sent", icon: Send },
  { key: "templates", label: "Templates", icon: LayoutTemplate },
  { key: "lists", label: "Lists", icon: List },
  { key: "bin", label: "Bin", icon: Trash2 },
] as const

/** The main menu headings and the pages each one opens to, in menu order. */
const MENU_GROUPS = [
  { key: "websites", label: "Websites", icon: SitesMark, items: [{ key: "sites", label: "Sites" }, { key: "domains", label: "Domains" }] },
  { key: "insights", label: "Insights", icon: InsightsMark, items: [
    { key: "analytics", label: "Analytics" },
    { key: "marketing-reports", label: "Reports" },
  ] },
  { key: "research", label: "Research", icon: MarketResearchMark, items: [
    { key: "business", label: "Business" },
    { key: "keywords", label: "Keywords" },
    { key: "competitors", label: "Competitors" },
    { key: "audiences", label: "Audiences" },
  ] },
  { key: "campaigns", label: "Campaigns", icon: CampaignsMark, items: [
    { key: "leads", label: "Leads" },
    { key: "outreach", label: "Outreach" },
    { key: "social", label: "Social" },
  ] },
  { key: "ecommerce", label: "eCommerce", icon: EcommerceMark, items: [{ key: "orders", label: "Orders" }, { key: "products", label: "All Products" }, { key: "create-product", label: "New Product" }, { key: "store-customers", label: "Customers" }, { key: "payouts", label: "Payouts" }, { key: "bank", label: "Bank" }, { key: "storefront", label: "Storefront" }] },
  // Customers the company already serves.
  { key: "contacts", label: "Customers", icon: ContactsMark, items: [{ key: "customers", label: "Customers" }, { key: "bookings", label: "Bookings" }] },
] as const

function CompanySidebarLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  const { setOpenMobile } = useSidebar()

  return (
    <Link
      {...props}
      onClick={(event) => {
        onClick?.(event)
        setOpenMobile(false)
      }}
    />
  )
}

/** Account access from the phone header when the chat is closed. */
function PhoneHeaderAccount() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const router = useRouter()
  const { setOpenMobile } = useSidebar()

  function openHelp() {
    setOpenMobile(false)
    router.push("/help")
  }

  // On a company page, Settings opens that company's own settings rather than the dashboard's.
  if (user) return <NavUser variant="header" accountLabel="Settings" accountHref={companySettingsPath(company)} onHelp={openHelp} backToDashboard />
  if (!company.slug) return null
  return (
    <Button asChild className="h-9">
      <Link href={`/${encodeURIComponent(company.slug)}/sign-in`} aria-label="Sign in">
        Sign in
      </Link>
    </Button>
  )
}


/**
 * The public company page frame, built from the same pieces as the dashboard
 * shell: SidebarProvider + Sidebar + SidebarInset, with the content in the white
 * card on the tinted background and the page header inside the card.
 */
export function CompanyProfileShell({ children }: { children: ReactNode }) {
  const { company, sections, section, sectionHref, tasks, invoices, contracts, documents, sectionCount } = useCompanyPage()
  const { hidePageTitle, hideHeader, recordTitle } = usePageHeaderOverride()
  const { user } = useAuth()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const openCampaignId = searchParams.get("automation") ?? searchParams.get("campaign")
  // The panel is the scroll container, so nothing resets it between pages: a page opened
  // from a scrolled list kept the list's offset and showed up with its top cut off. Reset
  // on the address, and again on the next frame in case the new page lays out taller.
  useEffect(() => {
    const reset = () => {
      const inset = document.querySelector<HTMLElement>('[data-slot="sidebar-inset"]')
      if (inset) inset.scrollTop = 0
    }
    reset()
    const frame = requestAnimationFrame(reset)
    return () => cancelAnimationFrame(frame)
  }, [pathname, openCampaignId])
  // Dashboard company pages are /dashboard/{company}/...; the public company page is /{company}/....
  const segments = pathname.split("/").filter(Boolean)
  const baseIndex = segments[0] === "dashboard" ? 2 : 1
  const pageSegment = segments[baseIndex]
  const settingsSubpage = segments[baseIndex + 1]
  const isSettingsPage = pageSegment === "settings"
  const isCheckoutPage = pageSegment === "checkout"
  const isPricingPage = pageSegment === "pricing"
  const isCartPage = pageSegment === "cart"
  const isBrandKitPage = pageSegment === "brand-kit"
  const settingsBase = companySettingsPath(company)
  const billing = useSubscription(company.id)
  const planState = billing ? planAccess(billing).state : undefined
  const planStatus = planState === "active" ? "Plan active" : planState === "trial" ? "Free trial" : planState === "grace" ? "Grace period" : planState === "paused" ? (billing?.paidUntil ? "Plan expired" : "Trial ended") : "View plans"
  const pricingHref = `/dashboard/${encodeURIComponent(company.slug || company.id)}/pricing`
  const inSettings = pathname === settingsBase || pathname.startsWith(`${settingsBase}/`)
  // The sidebar's own open state; settings force it to the icon rail without changing it.
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [gaiaOpen, setGaiaOpen] = useState(true)
  const sectionLabel = sections.find((item) => item.key === section)?.label
  const settingsPageLabel = !settingsSubpage ? "Settings" : SETTINGS_PAGES.find(([path]) => path === settingsSubpage)?.[1]
    ?? (settingsSubpage === "social" ? "Social" : settingsSubpage === "analytics" ? "Analytics" : "Organisation")
  const inReports = section === "marketing-reports"
  const hasRecordParent = Boolean(recordTitle && section !== "marketing")
  // Inside a project the count belongs to the open tab, so beside "Projects" it would read as projects.
  const shownCount = section === "marketing-projects" && recordTitle ? null : sectionCount
  const reportDetail = inReports && Boolean(segments[baseIndex + 3])
  const reportParent = reportDetail ? pathname.slice(0, pathname.lastIndexOf("/")) + (searchParams.size ? "?" + searchParams.toString() : "") : sectionHref("analytics")
  const reportParentLabel = reportDetail ? "Reports" : "Analytics"
  const pageLabel = inReports ? (reportDetail ? "Report" : "Reports") : isSettingsPage ? settingsPageLabel : isCheckoutPage ? "Checkout" : isPricingPage ? "Pricing" : isCartPage ? "Cart" : isBrandKitPage ? "Brand Kit" : sectionLabel
  const activity = useMemo(() => buildActivity({ invoices, contracts, documents }, 20), [invoices, contracts, documents])
  const activityHref = useCallback((item: ActivityItem) => {
    if (item.kind === "project") return sectionHref("projects")
    if (item.kind === "file") return undefined
    return sectionHref("documents", { doc: `${item.kind}:${item.refId}` })
  }, [sectionHref])
  const openTasks = (tasks ?? []).filter((task) => !task.isArchived)
  const { projects: marketingProjects } = useProjects()
  const ownProjects = (marketingProjects ?? []).filter((project) => project.status !== "suggested" && project.status !== "dismissed")
  const projectsBase = sectionHref("marketing-projects")
  const openProjectId = section === "marketing-projects" && projectsBase && pathname.startsWith(`${projectsBase}/`)
    ? decodeURIComponent(pathname.slice(projectsBase.length + 1).split("/")[0])
    : null
  const overdueInvoiceCount = invoices.filter((invoice) => invoiceIsOverdue(invoice)).length

  type SectionItem = (typeof sections)[number]
  const onPage = !isSettingsPage && !isCheckoutPage && !isPricingPage && !isCartPage && !isBrandKitPage
  // Notifications and the old Security group are off the menu; Security pages stay addressable.
  // Research and Campaigns live inside each project and Business goes:
  // their pages still open from old links, they just leave the menu.
  const inProjects = ["business", "keywords", "competitors", "audiences", "leads", "outreach", "social", "ads"]
  const sidebarSections = sections.filter((item) => !["activity", "security-home", "visitors", ...inProjects].includes(item.key))
  const groupOf = (key: string) => MENU_GROUPS.find((group) => group.items.some((item) => item.key === key))
  // The page's breadcrumb trail: its group, then the page itself.
  const breadcrumbGroup = groupOf(section)
  // The icon beside the page label is the very icon the sidebar shows for that page:
  // the page's own submenu icon, else its group's mark, else the section's icon.
  const PageIcon = breadcrumbGroup?.icon ?? SUBMENU_ICONS[section] ?? sections.find((item) => item.key === section)?.icon
  // Phones: the page's own header (as in Shopify) on every page but Home, which keeps its bar.
  const showPageHeader = (isSettingsPage || isCheckoutPage || isPricingPage || isCartPage || isBrandKitPage || section !== "about") && Boolean(pageLabel) && !hidePageTitle && !hideHeader
  // The pages beside this one, for the title's dropdown on phones.
  // The same sub-menu the sidebar shows for this page, with the same icons.
  type SiblingPage = { key: string; label: string; href: string; icon?: ComponentType<{ className?: string }>; active: boolean }
  const siblingPages: SiblingPage[] = (() => {
    if (section === "projects") {
      const recent = [...openTasks].sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt))).slice(0, 8)
      return [
        { key: "all", label: "All tasks", href: sectionHref("projects"), icon: SchedulesMark, active: !openCampaignId },
        ...recent.map((project) => ({ key: project.id, label: project.title || "Untitled task", href: sectionHref("projects", { automation: project.id }), active: openCampaignId === project.id })),
      ]
    }
    if (section === "marketing-projects") {
      return [
        { key: "all", label: "All projects", href: projectsBase, icon: ProjectsMark, active: !openProjectId },
        ...ownProjects.map((project) => ({
          key: project.id,
          label: project.title || "Untitled project",
          href: `${projectsBase}/${encodeURIComponent(project.id)}`,
          icon: GalleryVerticalEnd,
          active: openProjectId === project.id,
        })),
      ]
    }
    if (section === "email") {
      const inboxBase = sectionHref("email")
      const folder = inboxBase && pathname.startsWith(`${inboxBase}/`) ? pathname.slice(inboxBase.length + 1).split("/")[0] : "sent"
      return INBOX_FOLDERS.map((entry) => ({ key: entry.key, label: entry.label, href: `${inboxBase}/${entry.key}`, icon: entry.icon, active: entry.key === folder }))
    }
    return (breadcrumbGroup?.items ?? [])
      .filter((entry) => entry.key !== "storefront" && sidebarSections.some((s) => s.key === entry.key))
      .map((entry) => ({ key: entry.key, label: entry.label, href: sectionHref(entry.key as SectionItem["key"]), icon: SUBMENU_ICONS[entry.key], active: entry.key === section }))
  })()
  // Phones: the page's buttons sit in a sheet under ⋮; the one marked data-primary becomes the ⊕.
  const [actionsOpen, setActionsOpen] = useState(false)
  const [phoneActions, setPhoneActions] = useState({ primary: false, others: false })
  useEffect(() => setActionsOpen(false), [pathname])
  useEffect(() => {
    const slot = document.getElementById("company-title-actions")
    if (!slot) return
    const read = () => {
      const children = Array.from(slot.children)
      setPhoneActions({
        primary: children.some((child) => child.hasAttribute("data-primary")),
        others: children.some((child) => !child.hasAttribute("data-primary")),
      })
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(slot, { childList: true })
    return () => observer.disconnect()
  }, [showPageHeader, pathname])
  // The page's buttons are portalled into this sheet, so React click events from them bubble
  // through the page, not the shell. Listen on the DOM itself so any tap closes the sheet
  // before the action opens a dialog or preview, which would otherwise sit under it.
  const actionsSheetRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sheet = actionsSheetRef.current
    if (!sheet) return
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      // Only taps on an action close it, not taps on the sheet's title or empty space.
      if (!target.closest("#company-title-actions button, #company-title-actions a")) return
      if (target.closest('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]') || !target.closest("[aria-haspopup]")) {
        setActionsOpen(false)
      }
    }
    sheet.addEventListener("click", onClick, true)
    return () => sheet.removeEventListener("click", onClick, true)
  }, [showPageHeader])
  const runPrimary = () => (document.querySelector("#company-title-actions > [data-primary]") as HTMLElement | null)?.click()

  // Each section shows once: on its own, or as the first page of its group, which then stands for the whole group.
  const menuSections = sidebarSections.filter((item) => {
    if (item.key === "marketing") return false
    if (item.key === "billings") return false
    if (item.key === "security-home") return false
    // Finance is off the menu; its pages stay addressable.
    if (["finance-home", "invoices", "documents"].includes(item.key)) return false
    const group = groupOf(item.key)
    if (!group) return true
    if (group.key === "contacts") return false
    return group.items.find((entry) => sidebarSections.some((s) => s.key === entry.key))?.key === item.key
  })
  // The pages everyone works from, in this order. Every other page is a tool under More, Insights first, which people can pin.
  const mainSections = ["about", "projects", "marketing-projects", "library"]
    .flatMap((key) => menuSections.filter((item) => item.key === key))
  const isInsights = (item: SectionItem) => groupOf(item.key)?.key === "insights"
  const otherSections = menuSections.filter((item) => !mainSections.includes(item))
  const toolSections = [...otherSections.filter(isInsights), ...otherSections.filter((item) => !isInsights(item))]
  const { pins, toggle: togglePin } = useSidebarPins(company.id)
  const pinFor = (key: string): PinControl | undefined => togglePin && { pinned: pins.includes(key), onToggle: () => togglePin(key) }
  const toolPin = (item: SectionItem) => `tool:${groupOf(item.key)?.key ?? item.key}`
  const pinnedRows = pins.flatMap((pin) => {
    const tool = toolSections.find((item) => toolPin(item) === pin)
    if (tool) return [renderItem(tool)]
    const project = ownProjects.find((entry) => `project:${entry.id}` === pin)
    return project ? [renderPinnedProject(project)] : []
  })
  const openTools = toolSections.filter((item) => !pins.includes(toolPin(item)))
  // More opens by itself when the current page is inside it.
  const inMore = onPage && openTools.some((item) => item.key === section || (groupOf(item.key) && groupOf(item.key) === groupOf(section)))
  const [moreOpen, setMoreOpen] = useState(inMore)
  useEffect(() => { if (inMore) setMoreOpen(true) }, [inMore])

  function renderPinnedProject(project: (typeof ownProjects)[number]) {
    const title = project.title || "Untitled project"
    return (
      <SidebarMenuItem key={project.id}>
        <SidebarMenuButton asChild isActive={onPage && openProjectId === project.id} tooltip={title} className={cn(MENU_ROW, "pr-8 max-md:pr-10")}>
          <CompanySidebarLink href={`${projectsBase}/${encodeURIComponent(project.id)}`}>
            <GalleryVerticalEnd className="h-4 w-4" aria-hidden="true" />
            <span className="sidebar-nav-label">{title}</span>
          </CompanySidebarLink>
        </SidebarMenuButton>
        <PinButton pin={pinFor(`project:${project.id}`)} label={title} className="group-hover/menu-item:opacity-100" />
      </SidebarMenuItem>
    )
  }

  function renderItem(item: SectionItem) {
    const isActive = onPage && section === item.key
    const source = item
    // Tasks is a plain link with its open count; the Tasks page lists them.
    if (item.key === "projects") item = { ...item, label: "Tasks", icon: SchedulesMark } as SectionItem
    if (item.key === "marketing-projects") {
      const projectItems: MenuGroupItem[] = [
        { key: "all", label: "All projects", href: projectsBase, icon: ProjectsMark },
        ...ownProjects.map((project) => ({
          key: project.id,
          label: project.title || "Untitled project",
          href: `${projectsBase}/${encodeURIComponent(project.id)}`,
          icon: GalleryVerticalEnd,
          pin: pinFor(`project:${project.id}`),
        })),
      ]
      return (
        <MenuGroup
          key="marketing-projects"
          icon={ProjectsMark}
          label={item.label}
          items={projectItems}
          active={onPage && section === "marketing-projects" && !pins.includes(`project:${openProjectId}`) ? (openProjectId ?? "all") : null}
        />
      )
    }
    // Inbox opens to its folders, like the other groups, rather than taking over the sidebar.
    if (item.key === "email") {
      const inboxBase = sectionHref("email")
      const folder = inboxBase && pathname.startsWith(`${inboxBase}/`) ? pathname.slice(inboxBase.length + 1).split("/")[0] : "sent"
      const folders = INBOX_FOLDERS.map((entry): MenuGroupItem => ({ key: entry.key, label: entry.label, icon: entry.icon, href: `${inboxBase}/${entry.key}` }))
      return <MenuGroup key="email" icon={InboxMark} label="Email" items={folders} active={onPage && section === "email" ? folder : null} pin={pinFor("tool:email")} />
    }
    const group = groupOf(item.key)
    if (group) {
      const items = group.items
        .filter((entry) => sidebarSections.some((s) => s.key === entry.key))
        .map((entry): MenuGroupItem => ({
          key: entry.key,
          label: entry.label,
          href: entry.key === "storefront" ? `/${encodeURIComponent(company.slug || company.id)}/store` : sectionHref(entry.key as SectionItem["key"]),
          icon: SUBMENU_ICONS[entry.key],
          newWindow: entry.key === "storefront",
        }))
      // A group with one page the viewer can open is a plain link under the group's name.
      if (items.length > 1) {
        return (
          <MenuGroup
            key={group.key}
            icon={group.icon}
            label={group.label}
            items={items}
            active={onPage && items.some((entry) => entry.key === section) ? section : null}
            pin={toolSections.includes(source) ? pinFor(toolPin(source)) : undefined}
          />
        )
      }
      item = { ...item, label: group.label, icon: group.icon } as SectionItem
    }
    const ItemIcon = item.icon ?? SUBMENU_ICONS[item.key]
    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton
          asChild
          isActive={isActive}
          tooltip={item.label}
          className={MENU_ROW}
        >
          <CompanySidebarLink href={sectionHref(item.key)}>
            {ItemIcon ? (
              <ItemIcon className="h-4 w-4" aria-hidden="true" />
            ) : null}
            <span className="sidebar-nav-label">{item.label}</span>
            {item.key === "projects" && (
              <span className="ml-auto inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary surface-caption tabular-nums text-primary-foreground group-data-[collapsible=icon]:hidden">
                {openTasks.length}
              </span>
            )}
            {item.key === "billings" && overdueInvoiceCount > 0 && (
              <span
                className="ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 surface-caption tabular-nums text-destructive-foreground group-data-[collapsible=icon]:hidden"
                aria-label={`${overdueInvoiceCount} overdue invoice${overdueInvoiceCount === 1 ? "" : "s"}`}
              >
                {overdueInvoiceCount > 99 ? "99+" : overdueInvoiceCount}
              </span>
            )}
          </CompanySidebarLink>
        </SidebarMenuButton>
        {toolSections.includes(source) && <PinButton pin={pinFor(toolPin(source))} label={item.label} className="group-hover/menu-item:opacity-100" />}
      </SidebarMenuItem>
    )
  }

  return (
    <CompanyGaiaProvider>
    <SidebarTakeoverProvider>
    <ItemActionsProvider>
    <div className="company-shell dashboard-body flex h-svh flex-col overflow-hidden bg-background md:flex-row md:bg-[var(--shell-frame)]">
      <CompanyGaiaPanel desktopOpen={gaiaOpen} onToggle={() => setGaiaOpen((open) => !open)} />
      {/* In settings the main menu shrinks to its icon rail and the settings menu opens beside it, as in Shopify. */}
      <DashboardSidebarFrame
        open={inSettings ? false : sidebarOpen}
        onOpenChange={(next) => { if (!inSettings) setSidebarOpen(next) }}
        className={!gaiaOpen ? "md:ml-2" : undefined}
      >
        {/* On phones the sidebar is the full-screen menu: no brand or search (the bar has its own), a bar of actions at the foot. */}
        <Sidebar collapsible="icon" className="dashboard-sidebar bg-sidebar text-muted-foreground group-data-[side=left]:!border-r-0 max-md:!w-full max-md:!max-w-none md:absolute md:!h-full print:hidden">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden text-muted-foreground">
            <SidebarHeader className="gap-0.5 max-md:hidden group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2 !pb-1">
              <div className="flex h-9 items-center gap-1 group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:justify-center">
                <div className="flex min-w-0 flex-1 items-center group-data-[collapsible=icon]:hidden">
                  <OrganizationSwitcher />
                </div>
                {inSettings ? <OrganizationSwitcher iconOnly className="hidden md:flex" /> : user && <NotificationsButton activity={activity} hrefFor={activityHref} />}
              </div>
              <CompanySearch />
            </SidebarHeader>
            <SidebarContent className="max-md:pt-[max(0.75rem,env(safe-area-inset-top))]">
              {/* Phones: one row at the top of the menu, your profile, the company picker, then alerts. */}
              <div className="flex items-center gap-2 px-2 md:hidden">
                <PhoneHeaderAccount />
                <div className="min-w-0 flex-1"><OrganizationSwitcher className="h-11" /></div>
                {user && <NotificationsButton activity={activity} hrefFor={activityHref} />}
              </div>
              <SidebarGroup className="group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2 !pt-1">
                <SidebarMenu className="gap-0 max-md:gap-0.5 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:gap-1">
                  <SidebarTakeoverMenu sections={<>
                    <SidebarNewChat />
                    {mainSections.map(renderItem)}
                    {openTools.length > 0 && (
                      <SidebarMenuItem>
                        <SidebarMenuButton type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)} isActive={inMore && !moreOpen} tooltip="More" className={MENU_ROW}>
                          <Ellipsis className="h-4 w-4" aria-hidden="true" />
                          <span className="sidebar-nav-label">More</span>
                          <ChevronDown className={cn("ml-auto transition-transform md:hidden", moreOpen && "rotate-180")} aria-hidden="true" />
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )}
                    {/* Its own row rather than inside More's, so hovering one tool doesn't show every tool's pin. */}
                    {moreOpen && openTools.length > 0 && (
                      <li className="list-none">
                        <ul className="ml-3.5 flex min-w-0 flex-col border-l border-sidebar-border pl-2 max-md:gap-1.5 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:border-l-0 group-data-[collapsible=icon]:pl-0">
                          {openTools.map(renderItem)}
                        </ul>
                      </li>
                    )}
                    {pinnedRows.length > 0 && (
                      <SidebarMenuItem className="mt-3 px-2 max-md:px-3 group-data-[collapsible=icon]:hidden">
                        <span className="surface-caption">Pinned</span>
                      </SidebarMenuItem>
                    )}
                    {pinnedRows}
                    <SidebarRecentChats />
                  </>} />
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>
            {/* The rail's foot while settings are open: Settings itself, lit, and the bell. */}
            {inSettings && (
              <div className="mt-auto hidden flex-col items-center gap-1 px-2 pb-3 pt-2 md:flex">
                <SidebarMenu className="items-center">
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive tooltip="Settings" className="size-9 justify-center p-0 [&>svg]:size-[18px]">
                      <Link href={settingsBase} aria-current="page"><Settings className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Settings</span></Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
                {user && <NotificationsButton activity={activity} hrefFor={activityHref} />}
              </div>
            )}
            {!inSettings && (
              <nav aria-label="Settings and plan" className="mt-auto flex items-center justify-between gap-2 border-t border-border px-4 py-3 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-2">
                {/* Phones have Settings in the bar at the foot. */}
                <CompanySidebarLink href={settingsBase} title="Settings" className="flex items-center gap-2 text-muted-foreground hover:text-foreground max-md:hidden">
                  <Settings className="size-[18px]" aria-hidden="true" />
                  <span className="sidebar-nav-label group-data-[collapsible=icon]:sr-only">Settings</span>
                </CompanySidebarLink>
                <span className="md:hidden">{planStatus}</span>
                {/* An ended plan says so here; otherwise it is just the way to the plans. */}
                <CompanySidebarLink href={pricingHref} aria-label={`${planStatus} · Upgrade`} title={planStatus} className="flex items-center text-muted-foreground hover:text-foreground">
                  <span className="sidebar-nav-label group-data-[collapsible=icon]:hidden md:hidden">Upgrade</span>
                  <span className="sidebar-nav-label group-data-[collapsible=icon]:hidden max-md:hidden">{planState === "paused" || planState === "grace" ? planStatus : "Upgrade"}</span>
                  <ArrowUpRight className="mx-auto hidden size-4 group-data-[collapsible=icon]:block" aria-hidden="true" />
                </CompanySidebarLink>
              </nav>
            )}
          </div>
          <MobileMenuBar settingsHref={settingsBase} newOrderHref={sections.some((item) => item.key === "orders") ? `${sectionHref("orders")}/new` : undefined} />
        </Sidebar>

        {inSettings && <SettingsPanel />}

        {/* The inset scrolls independently so its corners stay in place. */}
        <SidebarInset className={cn(dashboardInsetClass, dashboardChromeInset)}>
          {/* On desktop the header only holds the page's (screen-reader) title, so it takes no room. */}
          <header className={cn("surface-nav sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 bg-sidebar px-4 text-foreground max-md:h-16 md:h-0 md:px-0 print:hidden", (showPageHeader || hideHeader) && "max-md:hidden")}>
            <div className="flex min-w-0 flex-1 items-center justify-center gap-1 md:justify-start md:gap-3">
              {/* Pages with their own phone header show the title there, not in this bar. */}
              <h1 className={cn("surface-title flex min-w-0 items-center gap-2 truncate max-md:[--surface-title-size:19px] md:sr-only", showPageHeader && "max-md:sr-only")}>
                {onPage && section === "about" && company.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={company.logoUrl} alt="" className="size-8 shrink-0 rounded-lg object-cover md:hidden" />
                )}
                <span className="truncate">{onPage && section === "about" ? company.name : pageLabel ?? company.name}</span>
                {pageLabel && section !== "about" && shownCount !== null && <span className="shrink-0 surface-caption tabular-nums text-muted-foreground">{shownCount}</span>}
              </h1>
            </div>
          </header>
          {/* The active section fills the content area below the header. */}
          <div className={cn("flex min-w-0 flex-1", !showPageHeader && !hideHeader && "max-md:bg-sidebar")}>
            <main className={cn(
              "min-w-0 flex-1 bg-card px-4 sm:px-6 lg:px-8",
              !showPageHeader && !hideHeader && "max-md:rounded-t-[1.75rem]",
              // With no bar above it, the page header clears the phone status bar.
              showPageHeader && "max-md:pt-[env(safe-area-inset-top)]",
              "pb-28 md:pb-24 has-[[data-gaia-page]]:pb-1 md:has-[[data-gaia-page]]:pb-1",
              // One top padding for every page, record or not, so pages line up under the breadcrumb.
              "pt-4 sm:pt-6 md:pt-0",
              // A page that draws its own header and footer fills the panel edge to edge.
              hideHeader && "flex flex-col p-0 sm:p-0 md:p-0 lg:p-0",
            )}>
              {showPageHeader && (
                <Breadcrumb className="-mx-4 -mb-1 flex items-center justify-between gap-3 bg-card px-4 pt-2 pb-1 max-md:mx-0 max-md:mb-2 max-md:px-0 max-md:pt-4 sm:-mx-6 sm:px-6 md:pt-0 lg:-mx-8 lg:px-8">
                  {/* Phones, as in Shopify: a big title that opens the pages beside it, ⊕ for the page's main action and ⋮ for the rest. */}
                  <div className="relative flex min-h-11 min-w-0 flex-1 items-center gap-1 md:hidden">
                    {/* An open record shows its own name below, so the heading stays the page's name; the
                        dropdown is the way between pages, and the back arrow only stands in where there is none. */}
                    {/* Only a page inside another one (an open record, a settings page, a report) gets a back arrow.
                        Top pages such as Tasks, Library, Plugins and Projects have none. */}
                    {(() => {
                      const toList = hasRecordParent || (section === "projects" && openCampaignId)
                      // A settings page goes back to the settings list.
                      const toSettings = isSettingsPage && Boolean(settingsSubpage)
                      if (!toList && !toSettings && !inReports) return null
                      return (
                      <Link href={inReports ? reportParent : toSettings ? settingsBase : sectionHref(section)} aria-label={inReports ? `Back to ${reportParentLabel}` : toSettings ? "Back to Settings" : `Back to ${pageLabel}`} className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <ArrowLeft className="size-5" aria-hidden="true" />
                      </Link>
                      )
                    })()}
                    {/* An open automation is titled by its own name, cut short if it's long. */}
                    <span className="min-w-0 truncate text-foreground">{isSettingsPage && !settingsSubpage ? "Settings" : section === "projects" && openCampaignId && recordTitle ? recordTitle : pageLabel}</span>
                    {siblingPages.length > 1 && (
                      <DropdownMenu>
                        <DropdownMenuTrigger className="ml-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Pages in ${breadcrumbGroup?.label}`}>
                          <ChevronDown className="size-4" aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="max-h-[70svh] min-w-56 overflow-y-auto">
                          {siblingPages.map((page) => (
                            <DropdownMenuItem key={page.key} asChild>
                              <Link href={page.href}>
                                {page.icon ? <page.icon className="size-4 shrink-0" /> : <span className="size-4 shrink-0" aria-hidden="true" />}
                                <span className="min-w-0 flex-1 truncate">{page.label}</span>
                                {page.active && <Check className="size-4 shrink-0" aria-hidden="true" />}
                              </Link>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    <div className="ml-auto flex shrink-0 items-center">
                      {/* The page's list puts its search and filter here. */}
                      <div id={PHONE_SEARCH_SLOT} className="contents" />
                      {phoneActions.primary && (
                        <button type="button" aria-label="New" onClick={runPrimary} className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <CirclePlus className="size-6" aria-hidden="true" />
                        </button>
                      )}
                      {phoneActions.others && (
                        <button type="button" aria-label="More actions" aria-expanded={actionsOpen} onClick={() => setActionsOpen(true)} className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <MoreVertical className="size-6" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex min-w-0 items-center gap-1 max-md:hidden">
                    {/* The way out of an open record, at the left of its breadcrumb. */}
                    {(hasRecordParent || inReports) && (
                      <Link
                        href={inReports ? reportParent : sectionHref(section)}
                        aria-label={`Back to ${inReports ? reportParentLabel : pageLabel}`}
                        title={`Back to ${inReports ? reportParentLabel : pageLabel}`}
                        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                      </Link>
                    )}
                    <BreadcrumbList className="min-w-0 gap-1.5 sm:gap-1.5">
                      {PageIcon && (
                        <BreadcrumbItem className="shrink-0">
                          <PageIcon className="size-4" aria-hidden="true" />
                        </BreadcrumbItem>
                      )}
                      {breadcrumbGroup && pageLabel !== breadcrumbGroup.label && (
                        <>
                          <BreadcrumbItem className="shrink-0">
                            <BreadcrumbLink asChild>
                              <Link href={sectionHref(breadcrumbGroup.items[0].key as SectionItem["key"])}>{breadcrumbGroup.label}</Link>
                            </BreadcrumbLink>
                          </BreadcrumbItem>
                          <BreadcrumbSeparator />
                        </>
                      )}
                      <BreadcrumbItem className="min-w-0">
                        {/* With a record open, the page crumb goes back to its list. */}
                        {hasRecordParent ? (
                          <BreadcrumbLink asChild>
                            <Link href={sectionHref(section)} className="truncate">{pageLabel}</Link>
                          </BreadcrumbLink>
                        ) : (
                          <BreadcrumbPage className={cn("truncate", recordTitle && "text-muted-foreground")}>{pageLabel}</BreadcrumbPage>
                        )}
                      </BreadcrumbItem>
                      {recordTitle && (section === "marketing" || section === "marketing-projects") && (
                        <>
                          <BreadcrumbSeparator />
                          <BreadcrumbItem className="min-w-0">
                            <BreadcrumbPage className="truncate text-muted-foreground">{recordTitle}</BreadcrumbPage>
                          </BreadcrumbItem>
                        </>
                      )}
                      {shownCount !== null && <BreadcrumbItem className="shrink-0 tabular-nums text-muted-foreground">{shownCount}</BreadcrumbItem>}
                    </BreadcrumbList>
                  </div>
                  {/* Pages portal their own action buttons here, opposite the breadcrumb. On phones the same
                      buttons sit in a sheet that rises from the bottom under ⋮, one per row, the ⊕ one left out. */}
                  {actionsOpen && <div className="fixed inset-0 z-[69] bg-black/40 md:hidden" aria-hidden="true" onClick={() => setActionsOpen(false)} />}
                  <div
                    role={actionsOpen ? "dialog" : undefined}
                    aria-label="Actions"
                    ref={actionsSheetRef}
                    className={cn(
                      "md:contents",
                      "max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-[70] max-md:rounded-t-[1.75rem] max-md:bg-card max-md:px-4 max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-md:pt-3 max-md:shadow-2xl max-md:transition-transform",
                      actionsOpen ? "max-md:translate-y-0" : "max-md:invisible max-md:translate-y-full",
                    )}
                  >
                    <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-muted-foreground/25 md:hidden" aria-hidden="true" />
                    {/* Pages can name the sheet with <PageActions heading=…>; otherwise it says Actions. */}
                    <div className="mb-4 flex items-start justify-between gap-3 px-1 md:hidden">
                      <div id="company-title-actions-heading" className="min-w-0 empty:hidden [&:not(:empty)+p]:hidden" />
                      <p className="text-foreground">Actions</p>
                      <button type="button" aria-label="Close" onClick={() => setActionsOpen(false)} className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground/80 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <X className="size-5" aria-hidden="true" />
                      </button>
                    </div>
                    {/* On phones each action is one row of a grouped list; data-destructive rows are red and start their own group. */}
                    <div
                      id="company-title-actions"
                      className={cn(
                        "ml-auto flex shrink-0 items-center gap-2",
                        "max-md:flex-col max-md:items-stretch max-md:gap-0",
                        "max-md:[&>*]:h-auto max-md:[&>*]:min-h-14 max-md:[&>*]:w-full max-md:[&>*]:justify-start max-md:[&>*]:gap-4 max-md:[&>*]:rounded-none max-md:[&>*]:border-0 max-md:[&>*]:bg-muted/60 max-md:[&>*]:px-4 max-md:[&>*]:text-foreground max-md:[&>*]:shadow-none max-md:[&>*:hover]:bg-muted",
                        "max-md:[&>*:not(:first-child)]:border-t max-md:[&>*:not(:first-child)]:border-background max-md:[&>*_svg]:size-5 max-md:[&>*_svg]:text-foreground/70",
                        "max-md:[&>*:first-child]:rounded-t-2xl max-md:[&>*:last-child]:rounded-b-2xl max-md:[&>*:has(+[data-destructive])]:rounded-b-2xl",
                        "max-md:[&>[data-destructive]]:mt-3 max-md:[&>[data-destructive]]:rounded-t-2xl max-md:[&>[data-destructive]]:border-t-0 max-md:[&>[data-destructive]~[data-destructive]]:mt-0 max-md:[&>[data-destructive]~[data-destructive]]:rounded-t-none max-md:[&>[data-destructive]~[data-destructive]]:border-t",
                        "max-md:[&>[data-destructive]]:text-destructive max-md:[&>[data-destructive]_svg]:text-destructive max-md:[&>.text-destructive]:text-destructive",
                        "max-md:[&>[data-primary]]:hidden",
                      )}
                    />
                  </div>
                </Breadcrumb>
              )}
              {children}
            </main>
          </div>
          {/* Phones get the floating bar instead of the sidebar rail, except on an open automation, whose chat sits at the bottom. */}
          {!(section === "projects" && openCampaignId) && <MobileNav />}
        </SidebarInset>
      </DashboardSidebarFrame>
    </div>
    </ItemActionsProvider>
    </SidebarTakeoverProvider>
    </CompanyGaiaProvider>
  )
}
