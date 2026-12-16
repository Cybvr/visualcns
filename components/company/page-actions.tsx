"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

/**
 * The company shell's action slot beside the page title. It mounts after the page
 * header does, and comes and goes with it, so this follows it rather than reading
 * it once: otherwise a page that opens first would lose its buttons, and on phones
 * the ⋮ menu that lists them.
 */
export function useTitleActionsSlot(enabled = true) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    if (!enabled) { setSlot(null); return }
    const read = () => setSlot(document.getElementById("company-title-actions"))
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [enabled])

  return slot
}

/**
 * Puts a page's CTAs in the company shell's breadcrumb row, so every page's
 * actions live in the same place beside the title.
 */
export function PageActions({ children }: { children: ReactNode }) {
  const slot = useTitleActionsSlot()
  return slot ? createPortal(children, slot) : null
}
