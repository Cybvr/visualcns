"use client"

import Image from "next/image"

import { useAgent } from "@/components/agent/agent-context"
import { cn } from "@/lib/utils"

/** The Gaia icon in the dashboard header, next to the plus. Opens the Gaia panel. */
export function GaiaHeaderButton({ className }: { className?: string }) {
  const { open, setOpen } = useAgent()

  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      aria-label="Ask Gaia"
      title="Ask Gaia"
      aria-pressed={open}
      className={cn("grid size-9 place-items-center rounded-full outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      <Image src="/ngai-logo.png" alt="" width={20} height={20} className="rounded-full" />
    </button>
  )
}
