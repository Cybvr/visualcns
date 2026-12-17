"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { Menu, X } from "lucide-react"

import { Button } from "@/components/ui/button"

type NavLink = { title: string; href: string }

export function Vs50Header({ links }: { links: NavLink[] }) {
  const [open, setOpen] = useState(false)

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-8 md:px-20">
        <Link href="/vs50" className="shrink-0">
          <Image
            src="/vs50/logo.png"
            alt="VS50"
            width={2035}
            height={773}
            className="h-auto w-28"
            sizes="112px"
          />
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
          <Link href="/" aria-label="VisualCNS home" className="inline-flex h-9 shrink-0 items-center">
            <Image
              src="/Logos/emaillogo.png"
              alt=""
              width={84}
              height={20}
              className="brightness-0 invert drop-shadow-[0_0_1px_#000] dark:drop-shadow-none"
            />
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
            {links.map((link) => (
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
