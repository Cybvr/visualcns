"use client"

import Link from "next/link"
import { useState } from "react"
import { Menu, X } from "lucide-react"

import { Button } from "@/components/ui/button"

type NavLink = { title: string; href: string }

/** VS50's own top bar: its name and year, the groups on the list, and a way to nominate. */
export function Vs50Header({ year, links }: { year: number; links: NavLink[] }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-8 md:px-20">
        <Link href="/vs50" className="flex items-baseline gap-2" aria-label={`VS50 ${year}`}>
          <span className="text-xl font-bold tracking-tight">VS50</span>
          <span className="font-mono text-xs text-muted-foreground">{year}</span>
        </Link>

        <nav aria-label="VS50" className="hidden flex-1 items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              {link.title}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">
            VisualCNS
          </Link>
          <Button type="button" size="sm" disabled className="hidden sm:inline-flex">Nominate</Button>
          <button
            type="button"
            className="rounded-md p-2 md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="VS50" className="border-t border-border px-4 py-4 sm:px-8 md:hidden">
          <ul className="space-y-1">
            {[...links, { title: "VisualCNS", href: "/" }].map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-3 py-2 text-base hover:bg-secondary"
                >
                  {link.title}
                </Link>
              </li>
            ))}
            <li>
              <span aria-disabled="true" className="block cursor-not-allowed rounded-md px-3 py-2 text-base text-muted-foreground/60">Nominate</span>
            </li>
          </ul>
        </nav>
      )}
    </header>
  )
}
