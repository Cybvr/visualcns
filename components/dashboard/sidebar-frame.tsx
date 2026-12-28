"use client"

import type { CSSProperties, ReactNode } from "react"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { Button } from "@/components/ui/button"
import { SidebarProvider } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

export const dashboardInsetClass = "min-h-0 overflow-y-auto bg-card [scrollbar-gutter:stable_both-edges] [--shell-header-h:3.5rem] md:!mx-0 md:!mb-0 md:!rounded-none md:!shadow-none md:[--shell-gap:16px] md:[--shell-header-h:0px]"
/** The dark colours of the desktop sidebar and the settings menu beside it, in every theme. */
export const sidebarColors = "md:[--sidebar:transparent] md:[--foreground:#fff] md:[--muted-foreground:#ccc] md:[--muted:#292929] md:[--border:#393939] md:[--sidebar-accent:#333] md:[--sidebar-accent-foreground:#fff] md:[--sidebar-foreground:#ccc] md:[--sidebar-border:#393939]"

export const dashboardSidebarClass = `dashboard-sidebar bg-sidebar text-muted-foreground group-data-[side=left]:!border-r-0 max-md:!w-full max-md:!max-w-none md:absolute md:!h-full md:overflow-hidden ${sidebarColors} print:hidden`
export const dashboardWorkspaceClass = "contents md:relative md:flex md:min-w-0 md:flex-1 md:gap-4 md:overflow-hidden md:rounded-2xl md:bg-[#f0f0f0] md:p-4 dark:md:bg-[#202020] md:[&>aside]:m-0 md:[&>aside]:rounded-2xl md:[&>aside]:shadow-sm"
export const dashboardPanelClass = "min-w-0 md:!rounded-2xl md:pt-3 md:!shadow-sm md:[--shell-gap:60px] print:!pt-0"

export function DashboardSidebarFrame({ open, onOpenChange, gaiaToggle, className, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  gaiaToggle?: { open: boolean; onToggle: () => void }
  className?: string
  children: ReactNode
}) {
  const label = gaiaToggle?.open ? "Hide Gaia" : "Show Gaia"
  const ToggleIcon = gaiaToggle?.open ? PanelLeftClose : PanelLeftOpen

  return (
    <SidebarProvider
      className={cn("relative !min-h-0 min-w-0 flex-1 md:m-2 md:overflow-hidden [--sidebar:var(--card)] md:gap-2 md:bg-[var(--shell-frame)]", className)}
      style={{ "--sidebar-width": "14rem", "--sidebar-width-icon": "3.5rem" } as CSSProperties}
      open={open}
      onOpenChange={onOpenChange}
    >
      {gaiaToggle && (
        <div className="absolute right-3 top-0 hidden h-10 items-center md:flex print:hidden">
          <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-expanded={gaiaToggle.open} aria-label={label} title={label} onClick={gaiaToggle.onToggle}>
            <ToggleIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}
      {children}
    </SidebarProvider>
  )
}
