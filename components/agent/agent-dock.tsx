"use client"

import { Gaia } from "@/components/agent/ngai"
import { useAgent } from "@/components/agent/agent-context"

/**
 * Mobile-only Gaia surface (full-screen sheet), opened from the mobile footer nav's Gaia tab.
 * On desktop the GaiaSidePanel handles the right panel instead.
 */
export function AgentDock() {
  const { open, setOpen } = useAgent()

  if (!open) return null

  return (
    <div className="light-surface fixed inset-0 z-50 flex flex-col bg-background md:hidden">
      <Gaia scope={{ kind: "app" }} layout="panel" onClose={() => setOpen(false)} />
    </div>
  )
}
