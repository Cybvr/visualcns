import Image from "next/image"
import Link from "next/link"
import { Linkedin, Twitter, type LucideIcon } from "lucide-react"
import { BrandPattern } from "@/components/brand-pattern"
import { BrandLockup } from "@/components/brand-lockup"
import { CookieSettingsButton } from "@/components/cookie-consent"
import { consultingNavItems, customerNavItems, enterpriseNavItem, helpNavItems, trailingNavItems } from "@/lib/navigation"
import { industries } from "@/lib/industry-pages"
import { stageProducts } from "@/lib/products"
import { solutions } from "@/lib/solutions"

const footerGroups = [
  {
    title: "Platform",
    links: stageProducts.map((product) => ({ name: product.name, href: product.href })),
  },
  {
    title: "Solutions",
    links: [
      ...solutions.map((solution) => ({ name: solution.name, href: `/solutions/${solution.slug}` })),
      ...customerNavItems.map((item) => ({ name: item.name, href: item.href })),
    ],
  },
  {
    title: "Industries",
    links: industries.map(({ name, slug }) => ({ name, href: `/industries/${slug}` })),
  },
  {
    title: "Company",
    links: [
      enterpriseNavItem,
      ...consultingNavItems.map((item) => ({ name: item.name, href: item.href })),
      { name: "Careers", href: "https://pasive.co/jobs" },
      { name: "Contact", href: "/contact" },
      ...trailingNavItems.map((item) => ({ name: item.name, href: item.href })),
    ],
  },
  {
    title: "Resources",
    links: helpNavItems.map((item) => ({ name: item.name, href: item.href })),
  },
]

const socialLinks: Array<{ name: string; href: string; icon: LucideIcon }> = [
  { name: "X", href: "https://x.com/visualcns", icon: Twitter },
  { name: "LinkedIn", href: "https://www.linkedin.com/company/visualng", icon: Linkedin },
]

// Card brands accepted at checkout. Icons from the payment-icons package (MPL-2.0), in public/payment-icons.
const paymentCards = [
  { name: "Visa", src: "/payment-icons/visa.svg" },
  { name: "Mastercard", src: "/payment-icons/mastercard.svg" },
  { name: "American Express", src: "/payment-icons/amex.svg" },
  { name: "Discover", src: "/payment-icons/discover.svg" },
  { name: "JCB", src: "/payment-icons/jcb.svg" },
  { name: "Diners Club", src: "/payment-icons/diners.svg" },
]

const legalLinks = [
  { name: "Privacy", href: "/privacy" },
  { name: "Cookies", href: "/cookies" },
  { name: "Terms", href: "/terms" },
  { name: "DPA", href: "/dpa" },
]

const legalLinkClass = "text-foreground/70 underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"

export function Footer({ pattern = true }: { pattern?: boolean }) {
  const year = new Date().getFullYear()

  // Always the dark theme, whatever the page uses: "dark" re-scopes the colour tokens to this footer.
  return (
    <footer className="dark bg-background text-foreground">
      {pattern && <BrandPattern className="h-5" />}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 md:px-20 md:py-12">
        <div className="grid gap-6 md:grid-cols-[1fr_420px] md:items-end">
          <div className="flex flex-col gap-3">
            <Link href="/" className="group inline-flex items-center gap-4" aria-label="VisualCNS home">
              <BrandLockup logoSize={32} gapClassName="gap-1.5" wordmarkScale={0.85} wordmarkWeight={600} />
            </Link>
          </div>

          <p className="max-w-md text-foreground/70 md:ml-auto md:text-right">
            VisualCNS is a marketing automation platform for small businesses.
          </p>
        </div>

        <div className="my-8 border-t border-border" />

        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-6 lg:grid-cols-5">
          {footerGroups.map((group) => (
            <div key={group.title} className="min-w-0">
              <h3 className="mb-4 type-caption text-foreground">{group.title}</h3>
              <nav className="flex flex-col gap-2" aria-label={`${group.title} footer links`}>
                {group.links.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    className="text-sm text-foreground/65 transition-colors hover:text-primary"
                  >
                    {item.name}
                  </Link>
                ))}
              </nav>
            </div>
          ))}

        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-6">
          <ul className="flex flex-wrap items-center gap-2" aria-label="Cards we accept">
            {paymentCards.map((card) => (
              <li key={card.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.src} alt={card.name} title={card.name} width={48} height={30} className="h-[30px] w-12 rounded" />
              </li>
            ))}
          </ul>
          <Link href="/dpa" className="shrink-0 rounded-full">
            <Image src="/gdpr-badge.png" alt="GDPR" width={64} height={64} unoptimized />
          </Link>
        </div>

        <div className="mt-6 flex flex-col gap-4 border-t border-border pt-6 type-caption text-foreground/55 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>© {year} Visual Core Nine Systems</span>
            <span aria-hidden="true">·</span>
            <nav aria-label="Legal footer links" className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {legalLinks.map((item, index) => (
                <span key={item.name} className="flex items-center gap-x-3">
                  {index > 0 && <span aria-hidden="true">·</span>}
                  <Link
                    href={item.href}
                    className={legalLinkClass}
                  >
                    {item.name}
                  </Link>
                </span>
              ))}
              <span aria-hidden="true">·</span>
              <CookieSettingsButton className={legalLinkClass} />
            </nav>
          </div>
          <div className="flex gap-8 text-foreground">
            {socialLinks.map((item) => (
              <a
                key={item.name}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex size-10 items-center justify-center rounded-full border border-border transition-colors hover:border-primary hover:text-primary"
                aria-label={`VisualCNS on ${item.name}`}
              >
                <item.icon className="size-4" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
      <Image
        src="/gaia-neighbourhood.png"
        alt="VisualCNS van with a roof ladder and Gaia on the side, between a bakery and a barbershop"
        width={2172}
        height={724}
        unoptimized
        className="block h-auto w-full"
      />
    </footer>
  )
}
