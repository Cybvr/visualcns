"use client"

import { Fragment, useCallback, useEffect, useMemo, useState, type ComponentProps, type ComponentType, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ArrowUpRight, BadgeDollarSign, Check, ChevronRight, ChevronsUpDown, Contact, Mail, CreditCard, FileText, House, Image as ImageIcon, Landmark, LayoutTemplate, Link2, LogIn, Package, Plus, Receipt, Share2, Store, Swords, Tag, Target, Users, UsersRound, Wallet } from "lucide-react"

import { NgaiMark } from "@/components/agent/ngai-mark"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getOrganization, organizationRef, type Organization } from "@/lib/organizations"
import { ContactsMark, EcommerceMark, FinanceMark, MarketingMark, SecurityMark, SitesMark } from "@/components/brand/product-marks"
import { useAuth } from "@/components/auth-provider"
import { BrandLockup } from "@/components/brand-lockup"
import { useCompanyPage } from "@/components/company/company-page-context"
import { NgaiWidget } from "@/components/company/ngai-widget"
import { ItemActionsProvider } from "@/components/dashboard/item-menu"
import { SidebarTakeoverMenu, SidebarTakeoverProvider } from "@/components/company/sidebar-takeover"
import { NotificationsButton } from "@/components/dashboard/notifications-button"
import { buildActivity, type ActivityItem } from "@/lib/activity"
import { NavUser } from "@/components/nav-user"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { invoiceIsOverdue } from "@/lib/invoice-reminders"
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
  "websites-home": House,
  sites: LayoutTemplate,
  domains: Link2,
  marketing: House,
  keywords: Tag,
  competitors: Swords,
  audiences: UsersRound,
  leads: Contact,
  customers: Users,
  outreach: Mail,
  email: Mail,
  ads: BadgeDollarSign,
  projects: Target,
  social: Share2,
  assets: ImageIcon,
  "finance-home": House,
  invoices: FileText,
  documents: FileText,
  "ecommerce-home": House,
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
        <SidebarMenuButton asChild isActive={active !== null} tooltip={label} className="h-9 gap-2 px-2">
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
          className="h-9 gap-2 px-2 max-md:h-12 max-md:min-h-12 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"
        >
          <Icon className="h-4 w-4" />
          <span className="sidebar-nav-label">{label}</span>
          <ChevronRight className={cn("ml-auto size-4! transition-transform", open && "rotate-90")} aria-hidden="true" />
        </SidebarMenuButton>
      )}
      {open && !collapsed && (
        <SidebarMenuSub>
          {items.map((item) => (
            <SidebarMenuSubItem key={item.key}>
              <SidebarMenuSubButton asChild isActive={active === item.key} className="h-8 max-md:h-11">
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

/** The main menu headings and the pages each one opens to, in menu order. */
const MENU_GROUPS = [
  { key: "websites", label: "Websites", icon: SitesMark, items: [{ key: "websites-home", label: "Home" }, { key: "sites", label: "Sites" }, { key: "domains", label: "Domains" }] },
  { key: "marketing", label: "Marketing", icon: MarketingMark, items: [
    { key: "marketing", label: "Home" },
    { key: "keywords", label: "Keywords" },
    { key: "competitors", label: "Competitors" },
    { key: "audiences", label: "Audiences" },
    { key: "leads", label: "Leads" },
    { key: "outreach", label: "Outreach" },
    { key: "email", label: "Email" },
    { key: "projects", label: "Campaigns" },
    { key: "social", label: "Social" },
    { key: "ads", label: "Ads" },
    { key: "assets", label: "Assets" },
  ] },
  { key: "finance", label: "Finance", icon: FinanceMark, items: [{ key: "finance-home", label: "Home" }, { key: "invoices", label: "Invoices" }, { key: "documents", label: "Documents" }] },
  { key: "ecommerce", label: "eCommerce", icon: EcommerceMark, items: [{ key: "ecommerce-home", label: "Home" }, { key: "products", label: "All Products" }, { key: "create-product", label: "New Product" }, { key: "orders", label: "Orders" }, { key: "store-customers", label: "Customers" }, { key: "payouts", label: "Payouts" }, { key: "bank", label: "Bank" }, { key: "storefront", label: "Storefront" }] },
  // Customers the company already serves. Leads live under Marketing, where they come from.
  { key: "contacts", label: "Contacts", icon: ContactsMark, items: [{ key: "customers", label: "Customers" }] },
  { key: "security", label: "Security", icon: SecurityMark, items: [{ key: "security-home", label: "Home" }, { key: "visitors", label: "Visitors" }] },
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

/** A company's logo, or its initial on a tinted tile when it has none. */
function WorkspaceAvatar({ name, logoUrl, className }: { name: string; logoUrl?: string; className?: string }) {
  if (logoUrl) return <img src={logoUrl} alt="" className={cn("shrink-0 rounded-md object-cover", className)} />
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-md bg-sidebar-primary font-semibold text-sidebar-primary-foreground", className)}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  )
}

/** Current company, with a menu of the signed-in user's other companies to switch between. */
function WorkspaceSwitcher() {
  const { company } = useCompanyPage()
  const { user, appUser } = useAuth()
  const { isMobile } = useSidebar()
  const router = useRouter()
  const [orgs, setOrgs] = useState<Organization[]>([])

  useEffect(() => {
    if (!user || !appUser) return
    const ids = Array.from(new Set([appUser.companyId, ...(appUser.companyIds ?? [])].filter(Boolean))) as string[]
    if (ids.length < 2) return
    let active = true
    Promise.all(ids.map((id) => getOrganization(id).catch(() => null)))
      .then((list) => { if (active) setOrgs(list.filter((org): org is Organization => Boolean(org))) })
    return () => { active = false }
  }, [user, appUser])

  const others = orgs.filter((org) => org.id !== company.id)
  // One company (or a visitor): nothing to switch to, so no menu.
  const canSwitch = others.length > 0

  const trigger = (
    <SidebarMenuButton size="lg" className="gap-2 data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
      <WorkspaceAvatar name={company.name} logoUrl={company.logoUrl} className="size-8 text-sm" />
      <div className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate text-sm font-medium">{company.name}</span>
        <span className="truncate text-xs text-muted-foreground">Workspace</span>
      </div>
      {canSwitch && <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" aria-hidden="true" />}
    </SidebarMenuButton>
  )

  if (!canSwitch) return <SidebarMenu><SidebarMenuItem>{trigger}</SidebarMenuItem></SidebarMenu>

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width) min-w-60 rounded-lg" align="start" side={isMobile ? "bottom" : "right"} sideOffset={4}>
            <DropdownMenuLabel className="text-xs text-muted-foreground">Switch company</DropdownMenuLabel>
            <DropdownMenuItem className="gap-2 p-2">
              <WorkspaceAvatar name={company.name} logoUrl={company.logoUrl} className="size-6 text-[11px]" />
              <span className="truncate">{company.name}</span>
              <Check className="ml-auto size-4 shrink-0" aria-hidden="true" />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {others.map((org) => (
              <DropdownMenuItem key={org.id} className="gap-2 p-2" onClick={() => router.push(`/dashboard/${encodeURIComponent(organizationRef(org))}`)}>
                <WorkspaceAvatar name={org.name} logoUrl={org.logoUrl} className="size-6 text-[11px]" />
                <span className="truncate">{org.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/** The dashboard's account menu when signed in, a sign-in button for visitors. */
function SidebarAccount({ header = false }: { header?: boolean }) {
  const { company } = useCompanyPage()
  const { user } = useAuth()

  // On a company page, My Account opens that company's own account page rather than the dashboard's.
  if (user) return <NavUser variant={header ? "header" : "sidebar"} accountLabel="My Account" accountHref={`/dashboard/${encodeURIComponent(company.slug || company.id)}/settings/account`} backToDashboard />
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
  const { user } = useAuth()
  const pathname = usePathname()
  const pageSegment = pathname.split("/").filter(Boolean)[1]
  const settingsSubpage = pathname.split("/").filter(Boolean)[2]
  const isSettingsPage = pageSegment === "settings"
  const isCheckoutPage = pageSegment === "checkout"
  const isPricingPage = pageSegment === "pricing"
  const isCartPage = pageSegment === "cart"
  const isBrandKitPage = pageSegment === "brand-kit"
  const sectionLabel = sections.find((item) => item.key === section)?.label
  const settingsPageLabel = settingsSubpage === "account" ? "Account" : settingsSubpage === "social" ? "Social" : settingsSubpage === "analytics" ? "Analytics" : "General"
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
  // Billing and Help sit at the bottom of the menu as plain text links, Billing first.
  const footerSections = ["billings", "ngai"].flatMap((key) => sidebarSections.filter((item) => item.key === key))
  const groupOf = (key: string) => MENU_GROUPS.find((group) => group.items.some((item) => item.key === key))
  // Each section shows once: on its own, or as the first page of its group, which then stands for the whole group.
  const menuSections = sidebarSections.filter((item) => {
    if (item.key === "ngai" || item.key === "billings") return false
    const group = groupOf(item.key)
    if (!group) return true
    return group.items.find((entry) => sidebarSections.some((s) => s.key === entry.key))?.key === item.key
  })

  function renderItem(item: SectionItem) {
    const isActive = onPage && section === item.key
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
          count: entry.key === "projects" ? projects.length : undefined,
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
          className="h-9 gap-2 px-2 max-md:h-12 max-md:min-h-12 max-md:gap-3 max-md:px-3 [&>svg]:size-[18px] [&>svg]:max-md:size-5"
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
    <SidebarTakeoverProvider>
    <ItemActionsProvider>
    <div className="company-shell dashboard-body flex h-svh flex-col overflow-hidden bg-background font-dashboard [&_*]:font-dashboard">
      <SidebarProvider className="!min-h-0 flex-1">
        <Sidebar collapsible="icon" className="dashboard-sidebar bg-sidebar text-foreground group-data-[side=left]:!border-r-0 print:hidden">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden text-foreground">
            <SidebarHeader className="gap-2 group-data-[collapsible=icon]:p-1">
              <div className="flex h-12 items-center gap-2 group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:justify-center">
                <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                  <BrandLockup logoSize={22} className="min-w-0" textClassName="truncate" />
                </div>
                <SidebarTrigger className="size-8 shrink-0" />
              </div>
              <WorkspaceSwitcher />
            </SidebarHeader>
            <SidebarContent>
              <SidebarGroup className="group-data-[collapsible=icon]:p-1">
                <SidebarMenu className="gap-0.5 max-md:gap-1.5">
                  <SidebarTakeoverMenu sections={<>{menuSections.map((item) => (
                    <Fragment key={item.key}>
                      {renderItem(item)}
                      {item.key === "about" && (
                        <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
                          <p className="surface-section-label px-2 pb-0.5 pt-3">Tasks</p>
                        </SidebarMenuItem>
                      )}
                    </Fragment>
                  ))}</>} />
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>
            {footerSections.length > 0 && (
              <nav aria-label="Billing and help" className="mt-auto flex flex-col gap-1 px-4 pt-3 pb-5 group-data-[collapsible=icon]:hidden">
                {footerSections.map((item) => {
                  const isActive = onPage && section === item.key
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
          </div>
          <SidebarRail />
        </Sidebar>

        {/* The inset itself is the full-height scroller, flush to the window's right edge,
            so its scrollbar is the window's. The header sits on the tinted background and
            sticky strips in that colour hide content passing the card's edges. */}
        <SidebarInset className="min-h-0 overflow-y-auto bg-card dark:bg-background [--shell-header-h:3.5rem] md:[--shell-header-h:72px] md:!m-0 md:!rounded-none md:bg-background md:!shadow-none">
          <header className="surface-nav sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 bg-card dark:bg-background px-4 text-foreground max-md:border-b max-md:border-border md:h-[72px] md:bg-background md:px-7 print:hidden">
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="data-[orientation=vertical]:h-4 max-md:data-[orientation=vertical]:h-6" />
            </div>
            <div className="flex min-w-0 items-center gap-1 md:gap-3">
              <h1 className="surface-title flex min-w-0 items-baseline gap-2 truncate max-md:[--surface-title-size:17px] md:sr-only">
                <span className="truncate">{pageLabel ?? company.name}</span>
                {pageLabel && sectionCount !== null && <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">{sectionCount}</span>}
              </h1>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
              {user && <NotificationsButton activity={activity} hrefFor={activityHref} viewAllHref={sectionHref("activity")} />}
              <SidebarAccount header />
            </div>
          </header>
          {/* The active section fills the content area below the header. */}
          <div className="flex min-w-0 flex-1">
            <main className={cn(
              "min-w-0 flex-1 bg-card dark:bg-background px-3 sm:px-6 md:m-3 md:mt-0 md:rounded-2xl md:shadow-[0_6px_24px_rgba(15,23,42,0.04)] lg:px-8",
              // Ngai, as a page or a campaign tab, runs its composer down to the bottom edge; other pages keep room below.
              section === "ngai" ? "pb-1 md:pb-1" : "pb-16 md:pb-6 has-[[data-ngai-page]]:pb-1 md:has-[[data-ngai-page]]:pb-1",
              recordOpen ? "pt-0 sm:pt-0" : "pt-1 sm:pt-6",
            )}>
              {(isSettingsPage || isCheckoutPage || isPricingPage || isCartPage || isBrandKitPage || section !== "about") && pageLabel && !recordOpen && (
                <div className="mb-0.5 flex items-center justify-between gap-3">
                  <h2 className="surface-record-title flex min-w-0 items-baseline gap-2.5 truncate max-md:hidden">
                    <span className="truncate">{pageLabel}</span>
                    {sectionCount !== null && <span className="shrink-0 text-lg font-normal tabular-nums text-muted-foreground">{sectionCount}</span>}
                  </h2>
                  {/* Pages portal their own action buttons here, opposite the title. */}
                  <div id="company-title-actions" className="ml-auto flex shrink-0 items-center gap-2" />
                </div>
              )}
              {children}
            </main>
          </div>
        </SidebarInset>

        <NgaiWidget />
      </SidebarProvider>
    </div>
    </ItemActionsProvider>
    </SidebarTakeoverProvider>
  )
}
