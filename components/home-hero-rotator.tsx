"use client"

import { useEffect, useState } from "react"

/** How long each word stays on screen before the next slides in. */
const INTERVAL_MS = 2600

/**
 * Cycles through `words`, one at a time, with a soft slide-up.
 *
 * Every word sits in the same grid cell, so the block always reserves the
 * height of the longest one and the headline never jumps as words change.
 * The rotation is visual only (screen readers get the heading's own text),
 * and it stays on the first word for anyone who prefers reduced motion.
 */
export function HomeHeroRotator({ words, className = "" }: { words: string[]; className?: string }) {
  const [index, setIndex] = useState(0)
  const [previous, setPrevious] = useState<number | null>(null)

  useEffect(() => {
    if (words.length < 2) return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => {
      setIndex((current) => {
        setPrevious(current)
        return (current + 1) % words.length
      })
    }, INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [words.length])

  return (
    <span className={`grid ${className}`} aria-hidden="true">
      {words.map((word, i) => {
        // The old word clears out quickly before the new one rises in, so the
        // two never sit on top of each other mid-swap.
        const state =
          i === index
            ? "translate-y-0 opacity-100 duration-700 delay-200"
            : i === previous
              ? "-translate-y-[0.3em] opacity-0 duration-300"
              : "translate-y-[0.3em] opacity-0 duration-0"
        return (
          <span
            key={word}
            className={`col-start-1 row-start-1 transition-[opacity,transform] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${state}`}
          >
            {word}
          </span>
        )
      })}
    </span>
  )
}
