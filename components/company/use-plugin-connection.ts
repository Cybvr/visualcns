"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { PLUGINS, type PluginKey } from "@/lib/plugins"
import { isGoogleWorkspaceService } from "@/lib/google-workspace"

export function usePluginConnection(plugin: PluginKey, companyId?: string) {
  const { user } = useAuth()
  const [connecting, setConnecting] = useState(false)
  const [justConnected, setJustConnected] = useState(false)
  const name = PLUGINS[plugin].name

  useEffect(() => {
    if (!companyId) return
    const url = new URL(window.location.href)
    const result = url.searchParams.get("google")
    if (!result || url.searchParams.get("service") !== plugin) return
    if (result === "connected") {
      setJustConnected(true)
      toast.success(`${name} connected.`)
    } else {
      const message = result === "cancelled" ? "Google sign-in was cancelled." : `Couldn't connect ${name}. Try again.`
      toast.error(url.searchParams.get("message") || message)
    }
    for (const key of ["google", "service", "message"]) url.searchParams.delete(key)
    window.history.replaceState(window.history.state, "", url)
  }, [companyId, name, plugin])

  async function connect() {
    if (!companyId || connecting) return
    if (!user) { toast.error("Please sign in again."); return }
    setConnecting(true)
    try {
      const current = new URL(window.location.href)
      const headers = { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" }
      let response: Response
      if (plugin === "gmail") {
        current.searchParams.set("service", "gmail")
        const query = new URLSearchParams({ companyId, returnTo: current.pathname + current.search })
        response = await fetch(`/api/email/google/connect?${query}`, { headers, cache: "no-store" })
      } else {
        response = await fetch(isGoogleWorkspaceService(plugin) ? "/api/google/workspace" : "/api/google/connect", {
          method: "POST", headers,
          body: JSON.stringify({ companyId, service: plugin, returnTo: current.pathname }),
        })
      }
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.url) throw new Error(data.error || data.warning || `Couldn't connect ${name}.`)
      window.location.assign(data.url)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Couldn't connect ${name}.`)
      setConnecting(false)
    }
  }

  return { connect, connecting, justConnected }
}
