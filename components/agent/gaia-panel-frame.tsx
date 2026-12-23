"use client"

import { createContext, useContext, useRef, useState, type CSSProperties, type ReactNode } from "react"

import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { Button } from "@/components/ui/button"

const GaiaToggleContext = createContext<(() => void) | undefined>(undefined)
export function GaiaPanelToggle() {
  const toggle = useContext(GaiaToggleContext)
  if (!toggle) return null
  return <Button variant="ghost" size="icon" className="hidden size-9 shrink-0 md:inline-flex" aria-label="Hide Gaia" title="Hide Gaia" aria-expanded={true} onClick={toggle}><PanelLeftClose className="size-4" aria-hidden="true" /></Button>
}

const MIN_WIDTH = 17
const DEFAULT_WIDTH = 26
const MAX_WIDTH = 42
const clampWidth = (width: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width))

export function GaiaPanelFrame({ mobileOpen = false, desktopOpen = true, onToggle, children }: { mobileOpen?: boolean; desktopOpen?: boolean; onToggle?: () => void; children: ReactNode }) {
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const running = useOptionalAgent()?.sending === true
  const dragStart = useRef({ x: 0, width: DEFAULT_WIDTH })
  return (
    <>
    {!desktopOpen && onToggle && <div className="m-2 mr-0 hidden shrink-0 md:block print:hidden"><Button variant="ghost" size="icon" aria-label="Show Gaia" title="Show Gaia" aria-expanded={false} onClick={onToggle}><PanelLeftOpen className="size-4" aria-hidden="true" /></Button></div>}
    <aside
      aria-label="Gaia"
      className={`fixed inset-0 z-50 flex flex-col bg-card text-card-foreground pt-[env(safe-area-inset-top)] max-md:animate-in max-md:fade-in max-md:slide-in-from-right-2 duration-300 ease-out motion-reduce:animate-none md:relative md:inset-auto md:z-auto md:m-2 md:w-(--gaia-width) md:min-w-48 md:shrink-0 md:rounded-xl md:pt-0 print:hidden ${mobileOpen ? "" : "max-md:hidden"} ${desktopOpen ? "" : "md:hidden"}`}
      style={{ "--gaia-width": `${width}vw` } as CSSProperties}
    >
      <span aria-hidden="true" data-running={running || undefined} className="gaia-running-glow" />
      {/* Cuts off the chat at the corners, so the glow can still spread outside them. */}
      <div className="relative flex min-h-0 flex-1 flex-col bg-card md:overflow-hidden md:rounded-[inherit]">
      <GaiaToggleContext.Provider value={onToggle}>{children}</GaiaToggleContext.Provider>
      <div
        role="separator"
        aria-label="Resize Gaia panel"
        aria-orientation="vertical"
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={Math.round(width)}
        aria-valuetext={`${Math.round(width)}% of window width`}
        tabIndex={0}
        className="absolute inset-y-0 right-0 z-10 hidden w-2 cursor-col-resize touch-none select-none items-center justify-center outline-none hover:bg-muted focus-visible:bg-muted md:flex"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          const panelWidth = event.currentTarget.parentElement?.offsetWidth ?? window.innerWidth * width / 100
          dragStart.current = { x: event.clientX, width: 100 * panelWidth / window.innerWidth }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          const delta = 100 * (event.clientX - dragStart.current.x) / window.innerWidth
          setWidth(clampWidth(dragStart.current.width + delta))
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
          event.preventDefault()
          setWidth((current) => clampWidth(current + (event.key === "ArrowRight" ? 1 : -1)))
        }}
      >
        <span aria-hidden="true" className="h-8 w-0.5 rounded-full bg-border" />
      </div>
      </div>
      <span aria-hidden="true" data-running={running || undefined} className="gaia-running-border" />
    </aside>
    </>
  )
}
