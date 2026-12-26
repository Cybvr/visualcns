"use client"

import { useEffect } from "react"

import { useAgent } from "@/components/agent/agent-context"

const prompts = ["Find new customers", "Improve AI visibility", "Create a campaign"]

export function GaiaOpening() {
  const { firstName, setOpening } = useAgent()

  useEffect(() => {
    const hour = new Date().getHours()
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
    const content = [
      `${greeting}${firstName ? `, ${firstName}` : ""}.`,
      "What would you like to work on today?",
    ].join("\n\n")

    setOpening({ id: "gaia-opening", role: "assistant", content, intro: true, prompts })
    return () => setOpening(null)
  }, [firstName, setOpening])

  return null
}
