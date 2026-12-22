"use client"

import type { CSSProperties, ReactNode } from "react"

import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

export const dashboardInsetClass = "min-h-0 overflow-y-auto bg-card [scrollbar-gutter:stable_both-edges] [--shell-header-h:3.5rem] md:!mx-0 md:!mb-0 md:!rounded-none md:!shadow-none md:[--shell-gap:16px] md:[--shell-header-h:0px]"
export const dashboardChromeInset = "md:!mt-10 md:[--shell-gap:56px] print:!mt-0"

export function DashboardSidebarFrame({ open, onOpenChange, showToggle = true, className, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  showToggle?: boolean
  className?: string
  children: ReactNode
}) {
  const label = open ? "Collapse navigation sidebar" : "Expand navigation sidebar"

  return (
    <SidebarProvider
      className={cn("relative !min-h-0 min-w-0 flex-1 md:m-2 md:ml-0 md:overflow-hidden md:rounded-xl md:bg-card md:[clip-path:inset(0_round_0.75rem)]", className)}
      style={{ "--sidebar-width": "14rem", "--sidebar-width-icon": "3.5rem" } as CSSProperties}
      open={open}
      onOpenChange={onOpenChange}
    >
      {showToggle && (
        <div className="absolute right-3 top-0 hidden h-10 items-center md:flex print:hidden">
          <SidebarTrigger className="size-7 shrink-0" aria-expanded={open} aria-label={label} title={label} />
        </div>
      )}
      {children}
    </SidebarProvider>
  )
}
