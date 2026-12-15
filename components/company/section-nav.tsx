"use client"

import Link from "next/link"
import type { ComponentType } from "react"
import { MoreHorizontal } from "lucide-react"

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export interface SectionNavItem<K extends string> {
  key: K
  label: string
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>
}

interface SectionNavProps<K extends string> {
  sections: readonly SectionNavItem<K>[]
  active: K
  /** Each section's URL. */
  href: (key: K) => string
  className?: string
  /** On phones, show only this many tabs and put the rest under More. */
  phoneVisible?: number
  vertical?: boolean
  /** Rounded segmented tabs, with the active one filled. */
  pill?: boolean
}

function tabClass(active: boolean, vertical = false, pill = false) {
  if (pill) {
    return `flex h-11 flex-1 shrink-0 items-center justify-center rounded-full px-5 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
      active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
    }`
  }
  if (vertical) {
    return `flex w-full items-center rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
      active ? "bg-muted text-foreground" : ""
    }`
  }
  return `relative shrink-0 px-2.5 pb-3 pt-3.5 font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
    active ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-foreground" : ""
  }`
}

/** Plain text tab nav, shared by the company dashboard page and the public page on phones. */
export function SectionNav<K extends string>({ sections, active, href, className, phoneVisible, vertical = false, pill = false }: SectionNavProps<K>) {
  const overflow = phoneVisible !== undefined && sections.length > phoneVisible + 1 ? sections.slice(phoneVisible) : []
  const overflowActive = overflow.find((s) => s.key === active)
  return (
    <nav className={cn(
      vertical ? "flex flex-col gap-1" : pill ? "scrollbar-none flex items-center gap-1 overflow-x-auto rounded-full bg-muted p-1" : "scrollbar-none flex items-end justify-start gap-1 overflow-x-auto px-2 text-sm md:px-4",
      className,
    )}>
      {sections.map((s) => (
        <Link
          key={s.key}
          href={href(s.key)}
          scroll={false}
          aria-current={active === s.key ? "page" : undefined}
          className={cn(tabClass(active === s.key, vertical, pill), overflow.includes(s) && "max-sm:hidden")}
        >
          {s.label}
        </Link>
      ))}
      {overflow.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger className={cn(tabClass(Boolean(overflowActive), false, pill), "inline-flex items-center gap-1 sm:hidden")}>
            {overflowActive?.label ?? "More"}
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {overflow.map((s) => (
              <DropdownMenuItem key={s.key} asChild>
                <Link href={href(s.key)} scroll={false} aria-current={active === s.key ? "page" : undefined}>
                  {s.label}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  )
}

/**
 * Vertical icon menu for the side of the public company page, in the style of X
 * and Facebook. `expanded` always shows the labels, for the phone drawer.
 */
export function SectionRail<K extends string>({ sections, active, href, className, expanded = false, onNavigate }: SectionNavProps<K> & { expanded?: boolean; onNavigate?: () => void }) {
  return (
    <nav className={cn("flex flex-col gap-0.5", className)}>
      {sections.map((s) => {
        const Icon = s.icon
        const isActive = active === s.key
        return (
          <Link
            key={s.key}
            href={href(s.key)}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            aria-label={s.label}
            title={s.label}
            className={cn(
              "flex items-center gap-3 rounded-full text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
              expanded ? "w-full justify-start px-3 py-2.5" : "justify-center p-2.5 lg:w-full lg:justify-start lg:px-3 lg:py-2",
              isActive ? "font-semibold" : "font-normal",
            )}
          >
            {Icon && <Icon className="size-[18px] shrink-0" strokeWidth={isActive ? 2.4 : 1.8} aria-hidden="true" />}
            {/* Icons only on tablets, like X; labels come in once there is room. */}
            <span className={cn("truncate", expanded ? "text-[15px]" : "hidden text-[14px] lg:inline")}>{s.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
