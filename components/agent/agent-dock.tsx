"use client"

import { Gaia } from "@/components/agent/ngai"
import { useAgent } from "@/components/agent/agent-context"
import { NavUser } from "@/components/nav-user"

/**
 * Mobile-only Gaia surface (full-screen sheet), opened from the mobile footer nav's Gaia tab.
 * The desktop dashboard has its own docked Gaia panel.
 */
export function AgentDock() {
  const { open, setOpen } = useAgent()

  if (!open) return null

  return (
    <div className="light-surface fixed inset-0 z-50 flex flex-col bg-background md:hidden">
      <Gaia scope={{ kind: "app" }} layout="panel" onClose={() => setOpen(false)} closeControl={<NavUser variant="header" accountLabel="Settings" />} />
    </div>
  )
}
