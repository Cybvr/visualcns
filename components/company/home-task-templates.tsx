"use client"

import Link from "next/link"
import { useState } from "react"
import { X } from "lucide-react"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import Image from "next/image"
import { HomeActionCard, HomeActionRow, homeViewAllClass } from "@/components/company/home-action-card"
import { AUTOMATION_TEMPLATES } from "@/lib/automations"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = AUTOMATION_TEMPLATES.filter((template) => template.homeAction)

export function HomeTaskTemplates() {
  const { sectionHref, sections, admin } = useCompanyPage()
  const ngai = useCompanyNgai()
  const [open, setOpen] = useState(false)
  if (!templates.length || !admin || !sections.some((item) => item.key === "projects")) return null

  return (
    <>
      {/* Laid out like the tasks card: a heading, View all, then each suggestion as a row. */}
      <HomeActionCard verb="Recommended" action={<button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={homeViewAllClass}>View all</button>}>
        {templates.slice(0, 3).map((template) => (
          <HomeActionRow key={template.key} href={sectionHref("projects", { template: template.key })} title={template.title} detail={template.description} />
        ))}
      </HomeActionCard>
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
    </>
  )
}
