"use client"

import { useRef, useState, type CSSProperties } from "react"
import { useRouter } from "next/navigation"
import { useOptionalAgent } from "@/components/agent/agent-context"
import { Gaia, useHasCompanyGaia } from "@/components/agent/ngai"
import { useCompanyPage } from "@/components/company/company-page-context"
import { companySettingsPath } from "@/components/company/settings-sidebar"
import { NavUser } from "@/components/nav-user"

const MIN_WIDTH = 17
const DEFAULT_WIDTH = 26
const MAX_WIDTH = 42
const clampWidth = (width: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width))

/**
 * The dashboard's shared Gaia chat. Null where the viewer may not chat on this company.
 */
export function useCompanyGaia() {
  const shared = useHasCompanyGaia()
  const agent = useOptionalAgent()
  if (!shared || !agent) return null
  return agent
}

/**
 * Gaia docks to the left of the dashboard workspace on desktop and opens full
 * screen on phones. The shell keeps the same chat open from page to page.
 */
export function CompanyGaiaPanel() {
  const gaia = useCompanyGaia()
  const { company } = useCompanyPage()
  const router = useRouter()
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const dragStart = useRef({ x: 0, width: DEFAULT_WIDTH })
  if (!gaia) return null
  const close = () => gaia.setOpen(false)

  return (
    <aside
      aria-label="Gaia"
      className={`fixed inset-0 z-50 flex flex-col bg-card text-card-foreground pt-[env(safe-area-inset-top)] max-md:animate-in max-md:fade-in max-md:slide-in-from-right-2 duration-300 ease-out motion-reduce:animate-none md:relative md:inset-auto md:z-auto md:m-2 md:w-(--gaia-width) md:min-w-48 md:shrink-0 md:overflow-hidden md:rounded-xl md:pt-0 print:hidden ${gaia.open ? "" : "max-md:hidden"}`}
      style={{ "--gaia-width": `${width}vw` } as CSSProperties}
    >
      <Gaia
        scope={{ kind: "company" }}
        layout="panel"
        className="min-h-0 flex-1"
        onClose={close}
        closeControl={<NavUser variant="header" accountLabel="Settings" accountHref={companySettingsPath(company)} backToDashboard onHelp={() => router.push("/help")} onCloseGaia={close} />}
      />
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
    </aside>
  )
}
