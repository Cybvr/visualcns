"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { ArrowUpRight, ChevronDown, CircleUserRound, Menu, Phone, X } from "lucide-react"
import { onAuthStateChanged, type User } from "firebase/auth"
import { BrandLockup } from "@/components/brand-lockup"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { auth } from "@/lib/firebase"
import { getBrandItems } from "@/lib/brands"
import { capabilities } from "@/lib/capabilities"
import { NGAI_APP_URL } from "@/lib/ngai"

import "./header.css"

const brands = getBrandItems()

const productNavItems = [
  { name: "Marketing Suite", href: "/products/marketing", description: "AI that runs your social, SEO, reviews and ads." },
  { name: "Sites", href: "/products/sites", description: "AI builds your website, included in every Growth plan." },
  { name: "Pass", href: "/pass", description: "Visitor sign-in, badges and records for every office." },
  { name: "Pulse", href: "/pulse", description: "A health check for your business and what to fix first." },
  ...brands
    .filter((item) => item.slug !== "visualhq")
    .map((item) => ({ name: item.name, href: item.href, description: item.description })),
]

const customerNavItems = [
  { name: "Stories", href: "/stories", description: "What our work looks like in the world." },
  { name: "Case Studies", href: "/case-studies", description: "Explore our work and client projects." },
]

const consultingNavItems = [
  { name: "VisualHQ", href: "/visualhq", description: "Who we are and what we do." },
  { name: "About", href: "/about", description: "Our story, values, and team." },
  { name: "Solutions", href: "/capabilities", description: "Explore VisualCNS solutions." },
  { name: "Industries", href: "/industries", description: "See the markets VisualHQ builds for." },
  { name: "FAQ", href: "/faq", description: "Answers about VisualCNS and our services." },
]

const bookNowHref = "/contact"

// Rendered after the Help dropdown so the order reads:
// Customers, Products, Solutions, Help, Pricing.
const trailingNavItems = [
  { name: "Pricing", href: "/pricing" },
]

const serviceNavItems = capabilities.map((service) => ({
  name: service.title,
  href: `/capabilities/${service.slug}`,
  description: service.description,
}))

const helpNavItems = [
  { name: "Ask Ngai", href: "/help" },
  { name: "FAQs", href: "/help?tab=faqs" },
  { name: "Resources", href: "/help?tab=resources" },
  { name: "Growth", href: "/help?tab=workflows" },
]

type MenuRow =
  | { number: string; title: string; items: Array<{ name: string; href: string }>; href?: never }
  | { number: string; title: string; href: string; items?: never }

/** Secondary destinations, reorganised as a single numbered menu. */
const MENU_ROWS: MenuRow[] = [
  { number: "01", title: "Consulting", items: consultingNavItems },
]

const num = (i: number) => String(i + 1).padStart(2, "0")

// Customers, Products, Solutions, and Help open the same full-width overlay as More,
// with their items rendered as the same big numbered rows.
const customerRows: MenuRow[] = customerNavItems.map((customer, i) => ({
  number: num(i),
  title: customer.name,
  href: customer.href,
}))
const productRows: MenuRow[] = productNavItems.map((product, i) => ({ number: num(i), title: product.name, href: product.href }))
const solutionsRows: MenuRow[] = [
  { number: "01", title: "All Solutions", href: "/capabilities" },
  ...serviceNavItems.map((service, i) => ({ number: num(i + 1), title: service.name, href: service.href })),
]
const helpRows: MenuRow[] = helpNavItems.map((item, i) => ({ number: num(i), title: item.name, href: item.href }))

// On mobile there's no separate Customers/Products/Solutions/Help/Pricing button (they're
// hidden below lg), so the "More" overlay folds them in alongside Consulting.
const mobileMoreRows: MenuRow[] = [
  { number: num(0), title: "Customers", items: customerNavItems },
  { number: num(1), title: "Products", items: productNavItems },
  { number: num(2), title: "Solutions", items: solutionsRows.map(({ title, href }) => ({ name: title, href: href as string })) },
  { number: num(3), title: "Help", items: helpNavItems },
  { number: num(4), title: "Pricing", href: "/pricing" },
  ...MENU_ROWS.map((row, i) => ({ ...row, number: num(i + 5) }) as MenuRow),
]

type MenuKind = "more" | "customers" | "products" | "solutions" | "help"
const MENU_TITLES: Record<MenuKind, string> = {
  more: "More",
  customers: "Customers",
  products: "Products",
  solutions: "Solutions",
  help: "Help",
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

  const renderRows = (rows: MenuRow[]) =>
    rows.map((row, rowIndex) => (
      <li
        key={row.number}
        className="hdr-row border-t border-border"
        style={{ "--i": rowIndex } as CSSProperties}
      >
        {row.href ? (
          <Link
            href={row.href}
            onClick={closeMenu}
            aria-current={isCurrent(row.href) ? "page" : undefined}
            className="group grid grid-cols-[2.5rem_minmax(0,1fr)_1.5rem] items-baseline gap-x-4 py-6 outline-none md:grid-cols-[4rem_minmax(0,1fr)_2rem] md:gap-x-10 md:py-8"
          >
            <span
              className={`font-mono text-xs tabular-nums transition-colors group-hover:text-primary ${
                isCurrent(row.href) ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {row.number}
            </span>
            <span className="text-3xl tracking-[-0.02em] text-foreground transition-colors group-hover:text-primary md:text-5xl">
              {row.title}
            </span>
            <ArrowUpRight className="size-5 justify-self-end text-muted-foreground transition-[transform,color] duration-500 ease-out group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-primary motion-reduce:transition-none" />
          </Link>
        ) : (
          <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-4 py-6 md:grid-cols-[4rem_minmax(0,20rem)_minmax(0,1fr)] md:gap-x-10 md:py-8">
            <span className="col-start-1 row-start-1 font-mono text-xs tabular-nums text-muted-foreground">
              {row.number}
            </span>
            <span className="col-start-2 row-start-1 text-3xl tracking-[-0.02em] text-foreground md:text-5xl">
              {row.title}
            </span>
            <ul className="col-start-2 row-start-2 flex flex-wrap gap-x-6 gap-y-3 md:col-start-3 md:row-start-1 md:justify-end">
              {row.items?.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={closeMenu}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                    className={`transition-colors hover:text-primary ${MONO_LABEL} ${
                      isCurrent(item.href) ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </li>
    ))

  return (
    // When the index is open the header owns the viewport, so the panel can be a
    // flex child instead of chasing the bar's height with a hard-coded offset.
    <header
      ref={headerRef}
      className={`z-50 flex flex-col ${
        open ? "fixed inset-0" : pinned ? "fixed inset-x-0 top-0" : "relative"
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

              <button
                type="button"
                onClick={() => toggleMenu("products")}
                aria-expanded={activeMenu === "products"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "products" || productNavItems.some((item) => isCurrent(item.href)) ? "text-primary" : ""
                }`}
              >
                Products
                <span className="rounded-full bg-chart-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wide text-white">New</span>
                <ChevronDown className={`size-3.5 transition-transform ${activeMenu === "products" ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              {/* Products, Solutions and Help open the same full-width overlay as More. */}
              <button
                type="button"
                onClick={() => toggleMenu("solutions")}
                aria-expanded={activeMenu === "solutions"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "solutions" || isCurrent("/capabilities") ? "text-primary" : ""
                }`}
              >
                Solutions
                <ChevronDown className={`size-3.5 transition-transform ${activeMenu === "solutions" ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => toggleMenu("help")}
                aria-expanded={activeMenu === "help"}
                aria-controls="site-menu"
                className={`inline-flex items-center gap-1 outline-none transition-colors hover:text-primary focus-visible:text-primary ${NAV_LABEL} ${
                  activeMenu === "help" || isCurrent("/help") ? "text-primary" : ""
                }`}
              >
                Help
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

      {open && activeMenu && (
        <div
          id="site-menu"
          role="dialog"
          aria-modal="true"
          aria-label={`${MENU_TITLES[activeMenu]} navigation`}
          className="hdr-panel min-h-0 flex-1 overflow-y-auto bg-background"
        >
          <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-8 md:px-20 md:pt-10">
            {activeMenu === "more" ? (
              <>
                {/* Mobile: Customers/Products/Solutions/Help/Pricing have no other entry point, so fold them in here. */}
                <ul className="lg:hidden">{renderRows(mobileMoreRows)}</ul>
                <ul className="hidden lg:block">{renderRows(MENU_ROWS)}</ul>
              </>
            ) : (
              <ul>
                {renderRows(
                  activeMenu === "customers"
                    ? customerRows
                    : activeMenu === "products"
                      ? productRows
                      : activeMenu === "solutions"
                        ? solutionsRows
                        : helpRows,
                )}
              </ul>
            )}

            <div className="mt-10 border-t border-border pt-8 lg:hidden">
              <Button asChild className={`w-full px-5 ${MONO_LABEL}`}>
                <Link href={bookNowHref} onClick={closeMenu}>
                  Contact Us
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
