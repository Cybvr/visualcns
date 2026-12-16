"use client"

import Link from "next/link"
import { useRef, useState, type PointerEvent } from "react"
import { X } from "lucide-react"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { AUTOMATION_TEMPLATES } from "@/lib/automations"
import { useCompanyNgai } from "@/components/company/ngai-panel"
import { useCompanyPage } from "@/components/company/company-page-context"

const templates = AUTOMATION_TEMPLATES.filter((template) => template.homeAction)

export function HomeTaskTemplates() {
  const { sectionHref, sections, admin } = useCompanyPage()
  const ngai = useCompanyNgai()
  const [open, setOpen] = useState(false)
  // Swipe left or right to move through the suggestions; a tap opens them all.
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [dragX, setDragX] = useState(0)
  const drag = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null)
  if (!templates.length || !admin || !sections.some((item) => item.key === "projects")) return null
  const first = templates[index % templates.length]
  const many = templates.length > 1

  function go(step: 1 | -1) {
    setDirection(step)
    setIndex((current) => (current + step + templates.length) % templates.length)
  }
  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!many) return
    drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false }
  }
  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    // Only a sideways drag swipes; up and down still scroll the page.
    if (!start.moved && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(event.clientY - start.y)) {
      start.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (start.moved) setDragX(dx)
  }
  function onPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    if (start.moved && Math.abs(dragX) > 60) go(dragX < 0 ? 1 : -1)
    setDragX(0)
    // Leave the moved flag until the click that follows, so a swipe doesn't also open the list.
    setTimeout(() => { drag.current = null }, 0)
  }
  return (
    <section aria-label="Suggested tasks" className="mx-auto w-full max-w-3xl pb-3">
      {/* One card, with a second edge peeking out underneath, like a stack. */}
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-x-4 -bottom-3 top-3 rounded-[12px] border border-border bg-card" />
        <button
          key={index}
          type="button"
          onClick={() => { if (!drag.current?.moved) setOpen(true) }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; setDragX(0) }}
          onKeyDown={(event) => { if (many && (event.key === "ArrowRight" || event.key === "ArrowLeft")) go(event.key === "ArrowRight" ? 1 : -1) }}
          aria-haspopup="dialog"
          aria-expanded={open}
          style={{ transform: dragX ? `translateX(${dragX}px) rotate(${dragX / 40}deg)` : undefined, touchAction: "pan-y" }}
          className={cn(
            "relative flex w-full select-none items-center gap-4 rounded-[12px] border border-border bg-card px-5 py-4 text-left shadow-[0_2px_10px_rgba(0,0,0,0.04)] outline-none hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring",
            dragX ? "transition-none" : "transition-[transform,background-color] duration-200",
            "animate-in fade-in duration-300", direction === 1 ? "slide-in-from-right-6" : "slide-in-from-left-6",
          )}>
          <Image alt="" width={56} height={56} src={first.icon} className="size-12 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold text-foreground">{first.title}</span>
            <span className="mt-0.5 block truncate text-base text-muted-foreground">{first.description}</span>
          </span>
          <span className="sr-only">See all {templates.length} suggested tasks{many ? ". Swipe or use the arrow keys for the next one." : ""}</span>
        </button>
      </div>
      {many && (
        <div className="mt-6 flex justify-center gap-1.5" aria-hidden="true">
          {templates.map((template, dot) => (
            <span key={template.key} className={cn("size-1.5 rounded-full transition-colors", dot === index % templates.length ? "bg-foreground" : "bg-border")} />
          ))}
        </div>
      )}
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
