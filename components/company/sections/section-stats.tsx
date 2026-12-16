"use client"

import Link from "next/link"
import type { ComponentType, ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** The one thing to do next in an area, if anything. */
export type Step = { title: string; text: string; cta: string; href?: string; onClick?: () => void }

/** `step` is undefined while loading, null when there's nothing to do — then nothing shows. */
export function NextStep({ step }: { step: Step | null | undefined }) {
  if (step === undefined) return <div className="h-40 animate-pulse rounded-lg bg-muted/50" aria-hidden="true" />
  if (!step) return null
  return (
    <section aria-label="Next recommended step" className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">Next recommended step</p>
      <h2 className="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-2xl">{step.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
      {step.href ? (
        <Button asChild className="mt-5"><Link href={step.href}>{step.cta}</Link></Button>
      ) : (
        <Button type="button" className="mt-5" onClick={step.onClick}>{step.cta}</Button>
      )}
    </section>
  )
}

/** Three key numbers for an area, side by side. */
export function Stats({ items, className }: {
  items: { label: string; value: ReactNode; tone?: "bad"; icon?: ComponentType<{ className?: string }> }[]
  className?: string
}) {
  return (
    <dl className={cn("mt-4 grid grid-cols-3 gap-3", className)}>
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col justify-between rounded-lg border border-border p-4">
          <dt className="flex items-start justify-between gap-2 text-sm text-muted-foreground">
            <span className="truncate">{item.label}</span>
            {item.icon ? <item.icon className="size-4 shrink-0 max-sm:hidden" aria-hidden="true" /> : null}
          </dt>
          <dd className={cn("mt-3 truncate text-2xl font-semibold tabular-nums", item.tone === "bad" ? "text-destructive" : "text-foreground")}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A titled list with a "see all" link and an empty message. */
export function ListCard({ title, href, link, empty, children }: { title: string; href: string; link: string; empty: string; children: ReactNode[] }) {
  return (
    <section aria-label={title} className="mt-4 rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-medium text-foreground">{title}</h3>
        <Link href={href} className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{link}</Link>
      </div>
      {children.length ? <ul className="mt-3 divide-y divide-border">{children}</ul> : <p className="mt-2 text-sm text-muted-foreground">{empty}</p>}
    </section>
  )
}
