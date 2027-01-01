"use client"

import { useRef, type PointerEvent, type MouseEvent, type DragEvent } from "react"

export function useCarouselDrag(loop = false) {
  const gesture = useRef<{
    id: number
    x: number
    left: number
    animation?: Animation
    time: number
    duration: number
    width: number
  } | null>(null)
  const dragged = useRef(false)

  function finish(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.id !== event.pointerId) return
    gesture.current = null
    const row = event.currentTarget
    delete row.dataset.dragging
    row.style.removeProperty("scroll-snap-type")
  }

  return {
    onDragStart: (event: DragEvent<HTMLElement>) => event.preventDefault(),
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!event.isPrimary || event.button !== 0) return
      dragged.current = false
      const row = event.currentTarget
      const track = loop ? row.firstElementChild : null
      const animation = track?.getAnimations()[0]
      // Leave native swiping and momentum intact on scrollable rows.
      if (!animation && (event.pointerType === "touch" || row.scrollWidth <= row.clientWidth)) return
      gesture.current = {
        id: event.pointerId, x: event.clientX, left: row.scrollLeft, animation,
        time: Number(animation?.currentTime ?? 0),
        duration: Number(animation?.effect?.getComputedTiming().duration ?? 0),
        width: (track?.getBoundingClientRect().width ?? 0) / 2,
      }
      if (loop) row.setPointerCapture(event.pointerId)
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const start = gesture.current
      if (!start || start.id !== event.pointerId) return
      if (!event.buttons) return finish(event)
      const dx = event.clientX - start.x
      const row = event.currentTarget
      if (!dragged.current) {
        if (Math.abs(dx) < 5) return
        dragged.current = true
        row.setPointerCapture(event.pointerId)
        row.dataset.dragging = "true"
        row.style.scrollSnapType = "none"
      }
      if (start.animation && start.duration && start.width) {
        // Each animation cycle travels exactly one of two identical groups.
        const time = start.time - dx * start.duration / start.width
        start.animation.currentTime = ((time % start.duration) + start.duration) % start.duration
      } else {
        row.scrollLeft = start.left - dx
      }
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture(event: PointerEvent<HTMLElement>) {
      if (event.target === event.currentTarget) finish(event)
    },
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (dragged.current && event.detail > 0) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
  }
}
