"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { Check, Moon, Sun } from "lucide-react"

import { cn } from "@/lib/utils"

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const

export function ThemeSettings() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div role="group" aria-label="Theme" className="grid gap-3 sm:grid-cols-2">
      {THEMES.map(({ value, label, icon: Icon }) => {
        const selected = mounted && theme === value
        return (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            aria-pressed={selected}
            className={cn(
              "flex items-center gap-3 rounded-[14px] border bg-card px-4 py-3.5 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              selected ? "border-foreground" : "border-border",
            )}
          >
            <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="flex-1 text-sm font-medium">{label}</span>
            {selected && <Check className="size-4" aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )
}
