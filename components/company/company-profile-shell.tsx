"use client"

import { useCallback, useEffect, useMemo, useState, type ComponentProps, type ComponentType, type CSSProperties, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { ArrowUpRight, Inbox as InboxIcon, List, Send, Trash2, BadgeDollarSign, Building2, Contact, Mail, CreditCard, FileText, House, Image as ImageIcon, Landmark, LayoutTemplate, Link2, LogIn, Package, Plus, Receipt, Settings, Share2, Store, Swords, Tag, Target, Users, UsersRound, Wallet } from "lucide-react"

import { CompanyNgaiProvider } from "@/components/agent/ngai"
import { NgaiMark } from "@/components/agent/ngai-mark"
import { CampaignsMark, ContactsMark, EcommerceMark, FinanceMark, InboxMark, MarketingMark, SecurityMark, SitesMark } from "@/components/brand/product-marks"
import { useAuth } from "@/components/auth-provider"
import { BrandLockup } from "@/components/brand-lockup"
import { useCompanyPage } from "@/components/company/company-page-context"
import { CompanySearch } from "@/components/company/company-search"
import { MobileNav } from "@/components/company/mobile-nav"
import { NgaiWorkBar } from "@/components/company/ngai-work-bar"
import { CompanyNgaiPanel, useCompanyNgai } from "@/components/company/ngai-panel"
import { ItemActionsProvider } from "@/components/dashboard/item-menu"
import { SidebarTakeoverMenu, SidebarTakeoverProvider } from "@/components/company/sidebar-takeover"
import { companySettingsPath, SettingsPanel } from "@/components/company/settings-sidebar"
import { NotificationsButton } from "@/components/dashboard/notifications-button"
import { usePageHeaderOverride } from "@/components/dashboard/page-title-context"
import { buildActivity, type ActivityItem } from "@/lib/activity"
import { NavUser } from "@/components/nav-user"

import { Button } from "@/components/ui/button"
import { invoiceIsOverdue } from "@/lib/invoice-reminders"
import { tsToMillis } from "@/lib/tasks"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

type MenuGroupItem = { key: string; label: string; href: string; /** Opens in a new window on larger screens. */ newWindow?: boolean; icon?: ComponentType<{ className?: string }>; count?: number; alert?: number }

/** Icons for the pages under each menu heading. */
const SUBMENU_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  sites: LayoutTemplate,
  domains: Link2,
  marketing: House,
  keywords: Tag,
  business: Building2,
  competitors: Swords,
  audiences: UsersRound,
  leads: Contact,
  customers: Users,
  outreach: Mail,
  email: Mail,
  ads: BadgeDollarSign,
  projects: CampaignsMark,
  social: Share2,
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
  "security-home": House,
  visitors: Users,
}

/** A main menu heading that opens to its pages. */
function MenuGroup({ icon: Icon, label, items, active }: {
  icon: ComponentType<{ className?: string }>
  label: string
  items: MenuGroupItem[]
  active: string | null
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
          className="h-8 gap-2 px-2 max-md:h-12 max-md:min-h-12 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"
        >
          <Icon className="h-4 w-4" />
          <span className="sidebar-nav-label">{label}</span>
        </SidebarMenuButton>
      )}
      {open && !collapsed && (
        <SidebarMenuSub>
          {items.map((item) => (
            <SidebarMenuSubItem key={item.key}>
              <SidebarMenuSubButton asChild isActive={active === item.key} className="h-7 max-md:h-11">
                <CompanySidebarLink href={item.href} {...(item.newWindow && !isMobile ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {item.icon && <item.icon className="size-4 shrink-0 max-md:size-[18px]" aria-hidden="true" />}
                  <span className="sidebar-nav-label">{item.label}</span>
                  {item.newWindow && <ArrowUpRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-label="Opens in a new window" />}
                  {item.count !== undefined && (
                    <span className="ml-auto inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold tabular-nums text-primary-foreground">
                      {item.count}
                    </span>
                  )}
                  {Boolean(item.alert) && (
                    <span
                      className="ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold leading-5 tabular-nums text-destructive-foreground"
                      aria-label={`${item.alert} overdue invoice${item.alert === 1 ? "" : "s"}`}
                    >
                      {item.alert! > 99 ? "99+" : item.alert}
                    </span>
                  )}
                </CompanySidebarLink>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  )
}

/** The Inbox's folders, each at /dashboard/{company}/inbox/{folder}. */
const INBOX_FOLDERS = [
  { key: "inbox", label: "Inbox", icon: InboxIcon },
  { key: "drafts", label: "Drafts", icon: FileText },
  { key: "sent", label: "Sent", icon: Send },
  { key: "templates", label: "Templates", icon: LayoutTemplate },
  { key: "lists", label: "Lists", icon: List },
  { key: "bin", label: "Bin", icon: Trash2 },
] as const

/** The main menu headings and the pages each one opens to, in menu order. */
const MENU_GROUPS = [
  { key: "websites", label: "Websites", icon: SitesMark, items: [{ key: "sites", label: "Sites" }, { key: "domains", label: "Domains" }] },
  { key: "marketing", label: "Marketing", icon: MarketingMark, items: [
    { key: "marketing", label: "Home" },
    { key: "business", label: "Business" },
    { key: "keywords", label: "Keywords" },
    { key: "competitors", label: "Competitors" },
    { key: "audiences", label: "Audiences" },
    { key: "leads", label: "Leads" },
    { key: "outreach", label: "Outreach" },
    { key: "social", label: "Social" },
    { key: "ads", label: "Ads" },
    { key: "assets", label: "Assets" },
  ] },
  { key: "finance", label: "Finance", icon: FinanceMark, items: [{ key: "finance-home", label: "Home" }, { key: "invoices", label: "Invoices" }, { key: "documents", label: "Documents" }] },
  { key: "ecommerce", label: "eCommerce", icon: EcommerceMark, items: [{ key: "orders", label: "Orders" }, { key: "products", label: "All Products" }, { key: "create-product", label: "New Product" }, { key: "store-customers", label: "Customers" }, { key: "payouts", label: "Payouts" }, { key: "bank", label: "Bank" }, { key: "storefront", label: "Storefront" }] },
  // Customers the company already serves. Leads live under Marketing, where they come from.
  { key: "contacts", label: "Customers", icon: ContactsMark, items: [{ key: "customers", label: "Customers" }] },
  { key: "security", label: "Security", icon: SecurityMark, items: [{ key: "visitors", label: "Visitors" }] },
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

/** Ngai at the foot of the sidebar opens the docked chat beside the page, rather than leaving it. */
function NgaiSidebarButton({ label, className, fallback }: { label: ReactNode; className: string; fallback: ReactNode }) {
  const ngai = useCompanyNgai()
  const { setOpenMobile } = useSidebar()
  if (!ngai) return <>{fallback}</>
  return (
    <button
      type="button"
      aria-pressed={ngai.open}
      onClick={() => { ngai.setOpen(!ngai.open); setOpenMobile(false) }}
      className={cn(className, ngai.open ? "font-medium text-foreground" : "text-muted-foreground")}
    >
      <NgaiMark className="size-4 shrink-0" />
      {label}
    </button>
  )
}

/** The dashboard's account menu when signed in, a sign-in button for visitors. */
function SidebarAccount({ header = false }: { header?: boolean }) {
  const { company } = useCompanyPage()
  const { user } = useAuth()

  // On a company page, Settings opens that company's own settings rather than the dashboard's.
  if (user) return <NavUser variant={header ? "header" : "sidebar"} accountLabel="Settings" accountHref={`/dashboard/${encodeURIComponent(company.slug || company.id)}/settings`} backToDashboard />
  if (!company.slug) return null
  return (
    <Button asChild className={header ? "h-9" : "w-full group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"}>
      <Link href={`/${encodeURIComponent(company.slug)}/sign-in`} aria-label="Sign in">
        <LogIn className="hidden size-4 group-data-[collapsible=icon]:block" aria-hidden="true" />
        <span className="group-data-[collapsible=icon]:hidden">Sign in</span>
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
  const { company, sections, section, sectionHref, projects, tasks, invoices, contracts, documents, recordOpen, sectionCount } = useCompanyPage()
  const { hidePageTitle, recordTitle } = usePageHeaderOverride()
  const { user } = useAuth()
  const pathname = usePathname()
  const openCampaignId = useSearchParams().get("campaign")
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
  const inSettings = pathname === settingsBase || pathname.startsWith(`${settingsBase}/`)
  // The sidebar's own open state; settings force it to the icon rail without changing it.
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const sectionLabel = sections.find((item) => item.key === section)?.label
  const settingsPageLabel = settingsSubpage === "account" ? "Account" : settingsSubpage === "social" ? "Social" : settingsSubpage === "analytics" ? "Analytics" : settingsSubpage === "plan" ? "Plan" : settingsSubpage === "billing" ? "Billing" : settingsSubpage === "payments" ? "Payments" : "General"
  const pageLabel = isSettingsPage ? settingsPageLabel : isCheckoutPage ? "Checkout" : isPricingPage ? "Pricing" : isCartPage ? "Cart" : isBrandKitPage ? "Brand Kit" : sectionLabel
  const activity = useMemo(() => buildActivity({ projects, tasks, invoices, contracts, documents }, 20), [projects, tasks, invoices, contracts, documents])
  const activityHref = useCallback((item: ActivityItem) => {
    if (item.kind === "task") return sectionHref("projects", { task: item.refId })
    if (item.kind === "project") return sectionHref("projects")
    if (item.kind === "file") return undefined
    return sectionHref("documents", { doc: `${item.kind}:${item.refId}` })
  }, [sectionHref])
  const overdueInvoiceCount = invoices.filter((invoice) => invoiceIsOverdue(invoice)).length

  type SectionItem = (typeof sections)[number]
  const onPage = !isSettingsPage && !isCheckoutPage && !isPricingPage && !isCartPage && !isBrandKitPage
  // Analytics lives under Settings, so it leaves the main menu.
  const sidebarSections = sections.filter((item) => !["activity", "analytics"].includes(item.key))
  // Help sits at the bottom of the menu as a plain text link.
  // Help sits at the bottom of the menu as a plain text link; Billing moved into Settings.
  const footerSections = ["ngai"].flatMap((key) => sidebarSections.filter((item) => item.key === key))
  const groupOf = (key: string) => MENU_GROUPS.find((group) => group.items.some((item) => item.key === key))
  // The page's breadcrumb trail: its group, then the page itself.
  const breadcrumbGroup = groupOf(section)
  // The icon shown beside the page label, from the same map the sidebar uses.
  const PageIcon = breadcrumbGroup?.icon ?? sections.find((item) => item.key === section)?.icon
  // Each section shows once: on its own, or as the first page of its group, which then stands for the whole group.
  const menuSections = sidebarSections.filter((item) => {
    if (item.key === "ngai" || item.key === "billings") return false
    if (item.key === "security-home") return false
    const group = groupOf(item.key)
    if (!group) return true
    return group.items.find((entry) => sidebarSections.some((s) => s.key === entry.key))?.key === item.key
  })

  function renderItem(item: SectionItem) {
    const isActive = onPage && section === item.key
    // Campaigns opens to the latest campaigns, rather than an open campaign taking over the sidebar.
    if (item.key === "projects") {
      const recent = [...projects].sort((a, b) => (tsToMillis(b.updatedAt) || tsToMillis(b.createdAt)) - (tsToMillis(a.updatedAt) || tsToMillis(a.createdAt))).slice(0, 8)
      const campaigns: MenuGroupItem[] = [
        { key: "all", label: "All", href: sectionHref("projects"), count: projects.length },
        ...recent.map((project): MenuGroupItem => ({ key: project.id, label: project.title || "Untitled campaign", href: sectionHref("projects", { campaign: project.id }) })),
      ]
      return <MenuGroup key="projects" icon={CampaignsMark} label="Campaigns" items={campaigns} active={onPage && section === "projects" ? openCampaignId || "all" : null} />
    }
    // Inbox opens to its folders, like the other groups, rather than taking over the sidebar.
    if (item.key === "email") {
      const inboxBase = sectionHref("email")
      const folder = inboxBase && pathname.startsWith(`${inboxBase}/`) ? pathname.slice(inboxBase.length + 1).split("/")[0] : "inbox"
      const folders = INBOX_FOLDERS.map((entry): MenuGroupItem => ({ key: entry.key, label: entry.label, icon: entry.icon, href: entry.key === "inbox" ? inboxBase : `${inboxBase}/${entry.key}` }))
      return <MenuGroup key="email" icon={InboxMark} label="Inbox" items={folders} active={onPage && section === "email" ? folder : null} />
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
          />
        )
      }
      item = { ...item, label: group.label, icon: group.icon } as SectionItem
    }
    return (
      <SidebarMenuItem key={item.key}>
        <SidebarMenuButton
          asChild
          isActive={isActive}
          tooltip={item.label}
          className="h-8 gap-2 px-2 max-md:h-12 max-md:min-h-12 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"
        >
          <CompanySidebarLink href={sectionHref(item.key)}>
            {item.key === "ngai" ? (
              <NgaiMark className="size-[18px] shrink-0 max-md:size-5" />
            ) : item.icon ? (
              <item.icon className="h-4 w-4" aria-hidden="true" />
            ) : null}
            <span className="sidebar-nav-label">{item.label}</span>
            {item.key === "projects" && (
              <span className="ml-auto inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold tabular-nums text-primary-foreground group-data-[collapsible=icon]:hidden">
                {projects.length}
              </span>
            )}
            {item.key === "billings" && overdueInvoiceCount > 0 && (
              <span
                className="ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold leading-5 tabular-nums text-destructive-foreground group-data-[collapsible=icon]:hidden"
                aria-label={`${overdueInvoiceCount} overdue invoice${overdueInvoiceCount === 1 ? "" : "s"}`}
              >
                {overdueInvoiceCount > 99 ? "99+" : overdueInvoiceCount}
              </span>
            )}
          </CompanySidebarLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <CompanyNgaiProvider>
    <SidebarTakeoverProvider>
    <ItemActionsProvider>
    {/* On desktop the window is the sidebar's dark, and the page is a white rounded panel set into it. */}
    <div className="company-shell dashboard-body flex h-svh flex-col overflow-hidden bg-background font-dashboard md:bg-[var(--shell-frame)] [&_*]:font-dashboard">
      {/* In settings the main menu shrinks to its icon rail and the settings menu opens beside it, as in Shopify. */}
      <SidebarProvider
        className="!min-h-0 flex-1"
        style={{ "--sidebar-width": "14rem", "--sidebar-width-icon": "3.5rem" } as CSSProperties}
        open={inSettings ? false : sidebarOpen}
        onOpenChange={(next) => { if (!inSettings) setSidebarOpen(next) }}
      >
        <Sidebar collapsible="icon" className="dashboard-sidebar dark bg-sidebar text-muted-foreground group-data-[side=left]:!border-r-0 print:hidden">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden text-muted-foreground">
            <SidebarHeader className="gap-0.5 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2 !pb-1">
              <div className="flex h-9 items-center gap-2 group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:justify-center">
                <div className="flex min-w-0 flex-1 items-center group-data-[collapsible=icon]:hidden">
                  <BrandLockup logoSize={18} className="min-w-0" textClassName="truncate" />
                </div>
                {inSettings ? <BrandLockup logoSize={20} textClassName="hidden" className="hidden md:flex" /> : <SidebarTrigger className="size-7 shrink-0" />}
              </div>
              <CompanySearch />
            </SidebarHeader>
            <SidebarContent>
              <SidebarGroup className="group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2 !pt-1">
                <SidebarMenu className="gap-0 max-md:gap-1.5 group-data-[collapsible=icon]:gap-1">
                  <SidebarTakeoverMenu sections={<>{menuSections.map((item) => renderItem(item))}</>} />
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
            {footerSections.length > 0 && !inSettings && (
              <nav aria-label="Billing and help" className="mt-auto flex flex-col gap-1 px-4 pt-3 group-data-[collapsible=icon]:hidden">
                {footerSections.map((item) => {
                  const isActive = onPage && section === item.key
                  const linkClass = "flex items-center gap-2 rounded-sm py-1.5 text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  if (item.key === "ngai") {
                    return (
                      <NgaiSidebarButton
                        key={item.key}
                        label={item.label}
                        className={cn(linkClass, "text-left")}
                        fallback={<CompanySidebarLink href={sectionHref(item.key)} className={cn(linkClass, isActive ? "font-medium text-foreground" : "text-muted-foreground")}>{item.label}</CompanySidebarLink>}
                      />
                    )
                  }
                  return (
                    <CompanySidebarLink
                      key={item.key}
                      href={sectionHref(item.key)}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2 rounded-sm py-1.5 text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                        isActive ? "font-medium text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {item.label}
                      {item.key === "billings" && overdueInvoiceCount > 0 && (
                        <span className="text-xs font-medium text-destructive">{overdueInvoiceCount} overdue</span>
                      )}
                    </CompanySidebarLink>
                  )
                })}
              </nav>
            )}
            {/* The account and the bell live at the foot of the sidebar, not in the page header. */}
            <div className={cn("flex items-center gap-1 px-2 pb-2 pt-2", footerSections.length > 0 ? "" : "mt-auto", inSettings && "md:hidden")}>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <SidebarAccount />
              </div>
              {user && (
                <div className="shrink-0 group-data-[collapsible=icon]:hidden">
                  <NotificationsButton activity={activity} hrefFor={activityHref} />
                </div>
              )}
            </div>
          </div>
          {!inSettings && <SidebarRail />}
        </Sidebar>

        {inSettings && <SettingsPanel footer={user ? <SidebarAccount /> : undefined} />}

        {/* The inset is the page: full screen on phones; on desktop a white rounded panel inset
            8px from the window's top, right and bottom, with the dark frame showing around it.
            It is also the scroller, so only the panel scrolls and its corners stay put.
            Always light inside: the sidebar is always dark, the work area never is. */}
        <SidebarInset className="light-surface min-h-0 overflow-y-auto bg-card [scrollbar-gutter:stable_both-edges] dark:bg-background [--shell-header-h:3.5rem] md:!m-2 md:!ml-0 md:!rounded-xl md:[clip-path:inset(0_round_0.75rem)] md:!shadow-none md:[--shell-gap:16px] md:[--shell-header-h:0px]">
          {/* On desktop the header only holds the page's (screen-reader) title, so it takes no room. */}
          <header className="surface-nav sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 bg-card dark:bg-background px-4 text-foreground max-md:border-b max-md:border-border md:h-0 md:px-0 print:hidden">
            <div className="flex min-w-0 items-center gap-1 md:gap-3">
              <h1 className="surface-title flex min-w-0 items-baseline gap-2 truncate max-md:[--surface-title-size:17px] md:sr-only">
                <span className="truncate">{pageLabel ?? company.name}</span>
                {pageLabel && sectionCount !== null && <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">{sectionCount}</span>}
              </h1>
            </div>
            {/* Phones keep the account up here, out of the floating bar. */}
            <div className="ml-auto flex shrink-0 items-center md:hidden">
              <SidebarAccount header />
            </div>
          </header>
          {/* The active section fills the content area below the header. */}
          <div className="flex min-w-0 flex-1">
            <main className={cn(
              "min-w-0 flex-1 bg-card dark:bg-background px-2 sm:px-2 lg:px-3",
              // Ngai, as a page or a campaign tab, runs its composer down to the bottom edge; other pages keep room for the phone bar.
              section === "ngai" ? "pb-1 md:pb-1" : "pb-28 md:pb-6 has-[[data-ngai-page]]:pb-1 md:has-[[data-ngai-page]]:pb-1",
              recordOpen ? "pt-0 sm:pt-0" : "pt-1 sm:pt-2 lg:pt-3",
            )}>
              {(isSettingsPage || isCheckoutPage || isPricingPage || isCartPage || isBrandKitPage || section !== "about") && pageLabel && !hidePageTitle && (
                <nav aria-label="Breadcrumb" className="sticky top-0 z-30 -mx-2 -mb-3 flex items-center justify-between gap-3 bg-card px-2 pt-2 pb-1 max-md:hidden sm:-mx-2 sm:px-2 lg:-mx-3 lg:px-3">
                  <div className="flex min-w-0 items-center gap-2 truncate text-sm">
                    {PageIcon && <PageIcon className="size-4 shrink-0" aria-hidden="true" />}
                    {breadcrumbGroup && pageLabel !== breadcrumbGroup.label && (
                      <>
                        <Link href={sectionHref(breadcrumbGroup.items[0].key as SectionItem["key"])} className="shrink-0 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">{breadcrumbGroup.label}</Link>
                        <span className="shrink-0 text-muted-foreground" aria-hidden="true">/</span>
                      </>
                    )}
                    <span className={cn("truncate text-sm", recordTitle ? "text-muted-foreground" : "font-semibold")}>{pageLabel}</span>
                    {recordTitle && recordTitle !== pageLabel && (
                      <>
                        <span className="shrink-0 text-sm text-muted-foreground" aria-hidden="true">/</span>
                        <span className="truncate text-sm font-semibold">{recordTitle}</span>
                      </>
                    )}
                    {sectionCount !== null && <span className="shrink-0 text-base font-normal tabular-nums text-muted-foreground">{sectionCount}</span>}
                  </div>
                  {/* Pages portal their own action buttons here, opposite the breadcrumb. */}
                  <div id="company-title-actions" className="ml-auto flex shrink-0 items-center gap-2" />
                </nav>
              )}
              {children}
            </main>
          </div>
          {/* Phones get the floating bar instead of the sidebar rail. */}
          {section !== "ngai" && <MobileNav />}
          {/* Web gets the "Work with Ngai" bar along the bottom. */}
          <NgaiWorkBar />
        </SidebarInset>

        {/* Ngai docks beside the page, its own panel in the frame; full screen on phones. */}
        <CompanyNgaiPanel />
      </SidebarProvider>
    </div>
    </ItemActionsProvider>
    </SidebarTakeoverProvider>
    </CompanyNgaiProvider>
  )
}
