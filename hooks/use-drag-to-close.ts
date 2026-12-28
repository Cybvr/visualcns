import { useEffect, useRef, useState } from "react"

const START_PX = 6

/** True when something between the finger and the drawer still has content above it to scroll back to. */
function isScrolled(target: EventTarget | null, drawer: HTMLElement) {
  for (let node = target as Element | null; node; node = node.parentElement) {
    if (node.scrollTop > 0) return true
    if (node === drawer) return false
  }
  return false
}

/**
 * Pull a bottom drawer down to close it. Put the returned ref on the drawer.
 * Lists inside keep scrolling: the drawer only moves when the list is at its top.
 */
export function useDragToClose(onClose: () => void, { enabled = true, media }: {
  enabled?: boolean
  /** Only drag while this media query matches, for drawers that are panels on larger screens. */
  media?: string
} = {}) {
  const [drawer, setDrawer] = useState<HTMLElement | null>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })

  useEffect(() => {
    if (!drawer || !enabled) return
    let start: { x: number; y: number } | null = null
    let drag: { from: number; y: number; time: number; speed: number; distance: number } | null = null
    let settle: ReturnType<typeof setTimeout> | undefined

    const snapBack = () => {
      drawer.style.transition = "transform 200ms ease-out"
      drawer.style.transform = ""
      clearTimeout(settle)
      settle = setTimeout(() => { drawer.style.transition = "" }, 200)
    }

    const onStart = (event: TouchEvent) => {
      if (drag) return
      start = null
      if (event.touches.length !== 1 || (media && !window.matchMedia(media).matches)) return
      const target = event.target as Element
      if (target.closest('input[type="range"], [role="slider"]') || isScrolled(target, drawer)) return
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY }
    }

    const onMove = (event: TouchEvent) => {
      const { clientX, clientY } = event.touches[0]
      if (!drag) {
        if (!start) return
        const down = clientY - start.y
        const across = Math.abs(clientX - start.x)
        if (down < 0 || across > Math.abs(down) || !event.cancelable) { start = null; return }
        if (down === 0) return
        // Claim the gesture from its first move, or the browser starts scrolling instead.
        event.preventDefault()
        if (down < START_PX) return
        clearTimeout(settle)
        drawer.style.transition = "none"
        drag = { from: clientY, y: clientY, time: event.timeStamp, speed: 0, distance: 0 }
      }
      if (event.cancelable) event.preventDefault()
      const elapsed = Math.max(1, event.timeStamp - drag.time)
      drag.speed = 0.7 * ((clientY - drag.y) / elapsed) + 0.3 * drag.speed
      drag.y = clientY
      drag.time = event.timeStamp
      drag.distance = Math.max(0, clientY - drag.from)
      drawer.style.transform = `translateY(${drag.distance}px)`
    }

    const finish = (event: TouchEvent) => {
      start = null
      if (!drag) return
      const { distance, speed, time } = drag
      drag = null
      const flicked = event.timeStamp - time < 80 && speed > 0.5 && distance > 16
      const pulledFar = distance > Math.min(150, drawer.offsetHeight * 0.3) && speed > -0.3
      if (event.type === "touchcancel" || (!flicked && !pulledFar)) { snapBack(); return }
      drawer.style.transition = ""
      close.current()
      // A closing Radix drawer animates out from where the finger left it. Anything else,
      // like a drawer that stays mounted or refused to close, goes back to its own position.
      settle = setTimeout(() => { if (drawer.dataset.state !== "closed") drawer.style.transform = "" }, 32)
    }

    drawer.addEventListener("touchstart", onStart, { passive: true })
    drawer.addEventListener("touchmove", onMove, { passive: false })
    drawer.addEventListener("touchend", finish)
    drawer.addEventListener("touchcancel", finish)
    return () => {
      clearTimeout(settle)
      drawer.removeEventListener("touchstart", onStart)
      drawer.removeEventListener("touchmove", onMove)
      drawer.removeEventListener("touchend", finish)
      drawer.removeEventListener("touchcancel", finish)
    }
  }, [drawer, enabled, media])

  return setDrawer
}
