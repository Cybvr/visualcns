"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"

/**
 * The company shell's action slot beside the page title. It mounts after the page
 * header does, and comes and goes with it, so this follows it rather than reading
 * it once: otherwise a page that opens first would lose its buttons, and on phones
 * the ⋮ menu that lists them.
 */
export function useTitleActionsSlot(enabled = true, desktopOnly = false) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    if (!enabled) { setSlot(null); return }
    const desktop = window.matchMedia("(min-width: 40rem)")
    const read = () => setSlot(!desktopOnly || desktop.matches ? document.getElementById("company-title-actions") : null)
    if (desktopOnly) desktop.addEventListener("change", read)
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      desktop.removeEventListener("change", read)
    }
  }, [enabled, desktopOnly])

  return slot
}

/**
 * Puts a page's CTAs in the company shell's breadcrumb row, so every page's
 * actions live in the same place beside the title.
 */
export function PageActions({ children, heading }: { children: ReactNode; heading?: ReactNode }) {
  const slot = useTitleActionsSlot()
  const headingSlot = useHeadingSlot(Boolean(heading))
  return <>
    {slot && createPortal(children, slot)}
    {headingSlot && heading && createPortal(heading, headingSlot)}
  </>
}

/** The title area of the phone ⋮ sheet, so each page can name it (e.g. the site and period). */
function useHeadingSlot(enabled: boolean) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (!enabled) { setSlot(null); return }
    const read = () => setSlot(document.getElementById("company-title-actions-heading"))
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [enabled])
  return slot
}

/** Standard title for the phone ⋮ sheet. */
export function PageActionsHeading({ title, description }: { title: ReactNode; description?: ReactNode }) {
  return <>
    <p className="truncate text-lg! font-semibold text-foreground">{title}</p>
    {description && <p className="mt-0.5 text-sm! text-muted-foreground">{description}</p>}
  </>
}
