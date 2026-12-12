"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

/**
 * Puts a page's CTAs in the company shell's breadcrumb row, so every page's
 * actions live in the same place beside the title.
 */
export function PageActions({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setSlot(document.getElementById("company-title-actions"))
  }, [])

  return slot ? createPortal(children, slot) : null
}
