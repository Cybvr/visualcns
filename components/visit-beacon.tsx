"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

/**
 * Logs each public page view to /api/visits, once per route change — the same
 * cadence as the Meta Pixel. Uses sendBeacon so the request survives the page
 * unloading, and never blocks navigation.
 */
export function VisitBeacon() {
  const pathname = usePathname()

  useEffect(() => {
    if (typeof window === "undefined") return
    const payload = JSON.stringify({
      path: pathname || window.location.pathname,
      referrer: document.referrer,
      title: document.title,
    })

    try {
      const blob = new Blob([payload], { type: "application/json" })
      if (navigator.sendBeacon?.("/api/visits", blob)) return
    } catch {
      // Fall through to fetch when sendBeacon is unavailable.
    }

    void fetch("/api/visits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {})
  }, [pathname])

  return null
}
