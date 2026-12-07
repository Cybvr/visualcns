"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState, type ComponentType } from "react"
import { ArrowUpRight, ChevronDown, CircleUserRound, Menu, Phone, X } from "lucide-react"
import { onAuthStateChanged, type User } from "firebase/auth"
import { BrandLockup } from "@/components/brand-lockup"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { auth } from "@/lib/firebase"
import { capabilities } from "@/lib/capabilities"
import { industries } from "@/lib/industries"
import { PRODUCT_GROUPS, products } from "@/lib/products"
import { NGAI_APP_URL } from "@/lib/ngai"

import "./header.css"

const LOGO = "size-6 shrink-0 md:size-8"

const productGroups = PRODUCT_GROUPS.map((group) => ({
  title: group,
  links: products
    .filter((product) => product.group === group)
    .map((product) => ({ title: product.name, href: product.href, description: product.blurb, logo: product.logo })),
}))

const customerNavItems = [
  { name: "Stories", href: "/stories", description: "What our work looks like in the world." },
  { name: "Case Studies", href: "/case-studies", description: "Explore our work and client projects." },
]

const consultingNavItems = [
  { name: "VisualHQ", href: "/visualhq", description: "Who we are and what we do." },
  { name: "About", href: "/about", description: "Our story, values, and team." },
  { name: "FAQ", href: "/faq", description: "Answers about VisualCNS and our services." },
]

// Rendered after the Resources dropdown so the order reads:
// Products, Solutions, Customers, Resources, Pricing.
const trailingNavItems = [
  { name: "Pricing", href: "/pricing" },
]

const helpNavItems = [
  { name: "Ask Ngai", href: "/help", description: "Ask a question and get an answer." },
  { name: "FAQs", href: "/help?tab=faqs", description: "The questions we get most." },
  { name: "Guides", href: "/help?tab=resources", description: "Guides and templates to get started." },
  { name: "Growth", href: "/help?tab=workflows", description: "Workflows for growing your business." },
]

type MenuLink = { title: string; href: string; description?: string; logo?: ComponentType<{ className?: string }> }
type MenuGroup = { title: string; items: Array<{ name: string; href: string }> }

// The overlay's link grid: one list per menu.
const customerLinks: MenuLink[] = customerNavItems.map((item) => ({ title: item.name, href: item.href, description: item.description }))
const helpLinks: MenuLink[] = helpNavItems.map((item) => ({ title: item.name, href: item.href, description: item.description }))

/** Solutions opens on two stacks: what we build, and who we build it for. */
const solutionGroups: Array<{ title: string; links: MenuLink[] }> = [
  {
    title: "By Type",
    links: [
      { title: "All Solutions", href: "/capabilities" },
      ...capabilities.map((service) => ({ title: service.title, href: `/capabilities/${service.slug}` })),
    ],
  },
  {
    title: "By Industry",
    links: [
      { title: "All Industries", href: "/industries" },
      ...industries.map((industry) => ({ title: industry.name, href: `/industries/${industry.slug}` })),
    ],
  },
]

// On mobile there's no separate Customers/Products/Resources/Pricing button (they're
// hidden below lg), so the "More" overlay folds them in as sections.
const mobileGroups: MenuGroup[] = [
  { title: "Products", items: products.map((product) => ({ name: product.name, href: product.href })) },
  ...solutionGroups.map((group) => ({ title: group.title, items: group.links.map((link) => ({ name: link.title, href: link.href })) })),
  { title: "Customers", items: customerNavItems },
  { title: "Resources", items: helpNavItems },
  { title: "Consulting", items: consultingNavItems },
]

type MenuKind = "more" | "customers" | "products" | "solutions" | "help"
const MENU_TITLES: Record<MenuKind, string> = {
  more: "More",
  customers: "Customers",
  products: "Products",
  solutions: "Solutions",
  help: "Resources",
}

const MONO_LABEL = "font-mono text-[0.6875rem] uppercase tracking-[0.24em]"
// Top-nav links use the body (sans) font, not the mono label style.
const NAV_LABEL = "text-sm font-medium"

/**
 * `pinned` (default) keeps the bar fixed to the top of the viewport. Pages with their
 * own sticky sub-header (e.g. /ngai) pass `pinned={false}` so this bar scrolls away.
 */
export function Header({ pinned = true }: { pinned?: boolean } = {}) {
  const [activeMenu, setActiveMenu] = useState<MenuKind | null>(null)
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const open = activeMenu !== null
  const closeMenu = () => setActiveMenu(null)
  const toggleMenu = (kind: MenuKind) => setActiveMenu((current) => (current === kind ? null : kind))
  const headerRef = useRef<HTMLElement>(null)
  const pathname = usePathname()

  useEffect(() => onAuthStateChanged(auth, setCurrentUser), [])

  // Any navigation dismisses the menu.
  useEffect(() => {
    setActiveMenu(null)
  }, [pathname])

  useEffect(() => {
    if (!open) return
    const root = headerRef.current
    if (!root) return

    const previouslyFocused = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveMenu(null)
        return
      }
      if (event.key !== "Tab" || !root) return

      // Focus stays inside the header while the menu owns the viewport.
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((node) => node.offsetParent !== null)
      if (focusables.length === 0) return

      const first = focusables[0]
      const last = focusables[focusables.length - 1]

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [open])

  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const accountName = currentUser?.displayName || currentUser?.email?.split("@")[0] || "Account"
  const accountInitials = accountName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  const renderMenuLinks = (links: MenuLink[]) =>
    links.map((link) => {
      const Logo = link.logo
      return (
        <li key={link.href}>
          <Link
            href={link.href}
            onClick={closeMenu}
            aria-current={isCurrent(link.href) ? "page" : undefined}
            className="group -m-2 flex gap-4 rounded-xl p-2 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
          >
            {Logo && (
              <span className="flex size-10 shrink-0 items-center justify-center" aria-hidden="true">
                <Logo className={LOGO} />
              </span>
            )}
            <span className="min-w-0">
              <span className={`block text-sm font-medium transition-colors group-hover:text-primary ${isCurrent(link.href) ? "text-primary" : "text-foreground"}`}>
                {link.title}
              </span>
              {link.description && <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{link.description}</span>}
            </span>
          </Link>
        </li>
      )
    })

  return (
    // When the index is open the header owns the viewport, so the panel can be a
    // flex child instead of chasing the bar's height with a hard-coded offset.
    <header
      ref={headerRef}
      className={`z-50 flex flex-col ${
        open ? "fixed inset-x-0 top-0" : pinned ? "fixed inset-x-0 top-0" : "relative"
      }`}
    >
      {/* Promo strip for the Juju site builder, above the bar, on the home page only. */}
      {pathname === "/" && (
      <a
        href={NGAI_APP_URL}
        target="_blank"
        rel="noopener"
        className="group block shrink-0 bg-foreground px-4 py-2 text-center text-xs text-background outline-none transition-colors hover:bg-foreground/90 focus-visible:underline sm:text-sm"
      >
        Set up a simple landing page in minutes with Juju.
        <span className="ml-2 inline-flex items-center gap-1 font-semibold underline-offset-4 group-hover:underline">
          Start for free
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </span>
      </a>
      )}
      <div
        className="shrink-0 border-b border-border bg-background/90 text-foreground backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-8 md:px-20 md:py-3">
          <div className="flex items-center gap-3 md:gap-5">
            <Link href="/" aria-label="VisualCNS home" className="order-2 lg:order-none">
              <BrandLockup logoSize={28} gapClassName="gap-1.5" wordmarkScale={0.82} wordmarkWeight={600} />
            </Link>

            <nav className="hidden items-center gap-4 lg:flex" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => toggleMenu("products")}
                aria-expanded={activeMenu === "products"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "products" || productGroups.some((group) => group.links.some((link) => isCurrent(link.href))) ? "text-primary" : ""
                }`}
              >
                Products
                <ChevronDown className={`size-3.5 transition-transform ${activeMenu === "products" ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => toggleMenu("solutions")}
                aria-expanded={activeMenu === "solutions"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "solutions" || isCurrent("/capabilities") || isCurrent("/industries") ? "text-primary" : ""
                }`}
              >
                Solutions
                <ChevronDown className={`size-3.5 transition-transform ${activeMenu === "solutions" ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => toggleMenu("customers")}
                aria-expanded={activeMenu === "customers"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "customers" || isCurrent("/stories") || isCurrent("/case-studies") ? "text-primary" : ""
                }`}
              >
                Customers
                <ChevronDown className={`size-3.5 transition-transform ${activeMenu === "customers" ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              {/* Products, Solutions and Resources open the same full-width overlay as More. */}
              <button
                type="button"
                onClick={() => toggleMenu("help")}
                aria-expanded={activeMenu === "help"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "help" || isCurrent("/help") ? "text-primary" : ""
                }`}
              >
                Resources
                <ChevronDown className={`size-3.5 transition-transform ${activeMenu === "help" ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              {trailingNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent(item.href) ? "page" : undefined}
                  className={`transition-colors hover:text-primary ${NAV_LABEL} ${
                    isCurrent(item.href) ? "text-primary" : ""
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </nav>

            {/* Phone menu button. Desktop has no More menu; everything sits in the top-level menus. */}
            <button
              type="button"
              onClick={() => toggleMenu("more")}
              aria-expanded={activeMenu === "more"}
              aria-controls="site-menu"
              aria-label={activeMenu === "more" ? "Close menu" : "Open more navigation"}
              className={`order-1 inline-flex items-center outline-none transition-colors lg:order-none lg:hidden hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${activeMenu === "more" ? "text-primary" : "text-foreground"}`}
            >
              {activeMenu === "more" ? (
                <X className="size-5 lg:hidden" aria-hidden="true" />
              ) : (
                <Menu className="size-5 lg:hidden" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">{activeMenu === "more" ? "Close" : "More"}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {currentUser ? (
              <Link
                href="/admin"
                aria-label="Dashboard"
                className="inline-flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Avatar>
                  {currentUser.photoURL && <AvatarImage src={currentUser.photoURL} alt="" referrerPolicy="no-referrer" />}
                  <AvatarFallback>{accountInitials}</AvatarFallback>
                </Avatar>
              </Link>
            ) : (
              <Button asChild variant="ghost" size="icon-lg" className="rounded-full">
                <Link href="/login" aria-label="Sign in" title="Sign in">
                  <CircleUserRound aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="icon-lg" className="rounded-full lg:hidden">
              <Link href="/contact" aria-label="Talk to sales" title="Talk to sales">
                <Phone aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" className="hidden px-3 lg:inline-flex">
              <Link href="/contact">Talk to sales</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Behind the bar and the panel, above the page: a click anywhere else closes the menu. */}
      {open && <div className="fixed inset-0 -z-10 bg-foreground/20" onClick={closeMenu} aria-hidden="true" />}

      {open && activeMenu && (
        <div
          id="site-menu"
          role="dialog"
          aria-modal="true"
          aria-label={`${MENU_TITLES[activeMenu]} navigation`}
          className="hdr-panel max-h-[calc(100svh-4rem)] shrink-0 overflow-y-auto bg-background shadow-[0_24px_48px_rgba(15,23,42,0.08)]"
        >
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 md:px-20 md:py-10">
                {activeMenu === "more" ? (
                  // Mobile: Customers/Products/Resources have no other entry point, so fold them in here.
                  <div className="grid gap-8 sm:grid-cols-2">
                    {mobileGroups.map((group) => (
                      <section key={group.title}>
                        <h2 className={`${MONO_LABEL} text-muted-foreground`}>{group.title}</h2>
                        <ul className="mt-3 space-y-2">
                          {group.items.map((item) => (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                onClick={closeMenu}
                                aria-current={isCurrent(item.href) ? "page" : undefined}
                                className={`text-sm transition-colors hover:text-primary ${isCurrent(item.href) ? "text-primary" : "text-foreground"}`}
                              >
                                {item.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                    <section>
                      <h2 className={`${MONO_LABEL} text-muted-foreground`}>Pricing</h2>
                      <ul className="mt-3 space-y-2">
                        <li>
                          <Link href="/pricing" onClick={closeMenu} aria-current={isCurrent("/pricing") ? "page" : undefined} className="text-sm text-foreground transition-colors hover:text-primary">
                            Plans &amp; pricing
                          </Link>
                        </li>
                      </ul>
                    </section>
                  </div>
                ) : activeMenu === "products" ? (
                  <div className="grid gap-10 sm:grid-cols-2 xl:grid-cols-4">
                    {productGroups.map((group) => (
                      <section key={group.title}>
                        <h2 className={`${MONO_LABEL} text-muted-foreground`}>{group.title}</h2>
                        <ul className="mt-4 space-y-2">{renderMenuLinks(group.links)}</ul>
                      </section>
                    ))}
                  </div>
                ) : activeMenu === "solutions" ? (
                  <div className="grid gap-10 sm:grid-cols-2">
                    {solutionGroups.map((group) => (
                      <section key={group.title}>
                        <h2 className={`${MONO_LABEL} text-muted-foreground`}>{group.title}</h2>
                        <ul
                          className="mt-4 grid grid-flow-col gap-x-8 gap-y-2"
                          style={{ gridTemplateRows: `repeat(${Math.ceil(group.links.length / 2)}, auto)` }}
                        >
                          {group.links.map((link) => (
                            <li key={link.href}>
                              <Link
                                href={link.href}
                                onClick={closeMenu}
                                aria-current={isCurrent(link.href) ? "page" : undefined}
                                className={`text-sm transition-colors hover:text-primary ${isCurrent(link.href) ? "text-primary" : "text-foreground"}`}
                              >
                                {link.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                ) : (
                  <>
                    <h2 className={`${MONO_LABEL} text-muted-foreground`}>{MENU_TITLES[activeMenu]}</h2>
                    <ul className="mt-4 grid gap-x-10 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                      {renderMenuLinks(activeMenu === "customers" ? customerLinks : helpLinks)}
                    </ul>
                  </>
                )}
          </div>
        </div>
      )}
    </header>
  )
}
