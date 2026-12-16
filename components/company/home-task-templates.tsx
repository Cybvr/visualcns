"use client"

import Link from "next/link"
import { useState } from "react"
import { X } from "lucide-react"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import Image from "next/image"
import { AUTOMATION_TEMPLATES } from "@/lib/automations"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = AUTOMATION_TEMPLATES.filter((template) => template.homeAction)

export function HomeTaskTemplates() {
  const { sectionHref, sections, admin } = useCompanyPage()
  const ngai = useCompanyNgai()
  const [open, setOpen] = useState(false)
  if (!templates.length || !admin || !sections.some((item) => item.key === "projects")) return null
  const first = templates[0]
  return (
    <section aria-label="Suggested tasks" className="mx-auto w-full max-w-3xl pb-3">
      {/* One card, with a second edge peeking out underneath, like a stack. */}
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-x-4 -bottom-3 top-3 rounded-[1.75rem] border border-border bg-card" />
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
          className="relative flex w-full items-center gap-4 rounded-[1.75rem] border border-border bg-card px-5 py-4 text-left shadow-[0_2px_10px_rgba(0,0,0,0.04)] outline-none transition-colors hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring">
          <Image alt="" width={56} height={56} src={first.icon} className="size-12 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold text-foreground">{first.title}</span>
            <span className="mt-0.5 block truncate text-base text-muted-foreground">{first.description}</span>
          </span>
          <span className="sr-only">See all {templates.length} suggested tasks</span>
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="block max-h-[90svh] overflow-y-auto rounded-2xl border-0 bg-background p-4 sm:max-w-xl max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none [&>button:last-child]:hidden">
          <DialogClose aria-label="Close" className="flex size-11 items-center justify-center rounded-full border border-border bg-card shadow-[0_2px_10px_rgba(0,0,0,0.05)] outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
          <div className="mt-2 mb-4 text-center">
            <DialogTitle className="text-lg font-medium leading-snug">{ngai?.firstName ? `Welcome back, ${ngai.firstName}` : "Welcome back"}</DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">What can I help with?</DialogDescription>
          </div>
          <div className="space-y-3 pb-3">
            {templates.map((template) => (
              <article key={template.key} className="rounded-2xl border border-border bg-card p-4 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
                <div className="flex items-center gap-3">
                  <Image alt="" width={56} height={56} src={template.icon} className="size-10 shrink-0" />
                  <h3 className="text-base font-semibold leading-5 text-foreground">{template.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-5 text-muted-foreground">{template.description}</p>
                <Link onClick={() => setOpen(false)} href={sectionHref("projects", { template: template.key })} className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-border px-4 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{template.homeAction}</Link>
              </article>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
