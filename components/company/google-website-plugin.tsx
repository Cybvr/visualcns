"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { PLUGINS, type GoogleWebsitePluginKey } from "@/lib/plugins"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { usePluginConnection } from "@/components/company/use-plugin-connection"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type Connection = { service: string; connected: boolean; email?: string; resourceId?: string; resourceLabel?: string }
type Option = { id: string; label: string }

const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback

export function GoogleWebsitePlugin({ service }: { service: GoogleWebsitePluginKey }) {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const { connect, connecting } = usePluginConnection(service, company.id)
  const plugin = PLUGINS[service]
  const slot = service === "ga4" ? "ga" : service
  const [connection, setConnection] = useState<Connection | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [options, setOptions] = useState<Option[] | null>(null)
  const [optionsError, setOptionsError] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirming, setConfirming] = useState(false)

  const request = useCallback(async (url: string, init: RequestInit = {}) => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(url, { ...init, cache: "no-store", headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || "Something went wrong. Try again.")
    return data
  }, [user])

  const resources = `/api/google/resources?companyId=${encodeURIComponent(company.id)}`
  const websites = `${resources}&service=${service}&list=1`
  const loadOptions = useCallback(async () => {
    setOptionsError("")
    try {
      setOptions((await request(websites)).options)
    } catch (error) {
      setOptionsError(message(error, "Couldn’t load your websites. Try again."))
    }
  }, [request, websites])

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    setLoading(true)
    setError("")
    setOptions(null)
    setOptionsError("")
    try {
      const data = await request(resources)
      const analytics = (data.connections as Connection[]).find((item) => item.service === service) ?? null
      setConnection(analytics)
      setCanManage(data.canManage === true)
      // Signed in but no website chosen yet: go straight to the choice.
      if (data.canManage && analytics?.connected && !analytics.resourceId) {
        // A lapsed sign-in must not hide the row: its menu is where they sign in again.
        await loadOptions()
      }
    } catch (reason) {
      setError(message(reason, "Couldn't load your plugins."))
    } finally {
      setLoading(false)
    }
  }, [user, request, resources, service, loadOptions])

  useEffect(() => { void load() }, [load])

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    try { await action() } catch (reason) { toast.error(message(reason, fallback)) } finally { setBusy(false) }
  }

  const changeWebsite = () => run(loadOptions, "Couldn’t load your websites.")

  const pick = (id: string) => run(async () => {
    const option = options?.find((item) => item.id === id)
    if (!option) return
    await request("/api/google/resources", { method: "POST", body: JSON.stringify({ companyId: company.id, service, resourceId: option.id, resourceLabel: option.label }) })
    toast.success("Website saved.")
    await load()
  }, "Couldn't save the website.")

  const disconnect = () => run(async () => {
    await request("/api/google/resources", { method: "DELETE", body: JSON.stringify({ companyId: company.id, service }) })
    setConfirming(false)
    toast.success(`${plugin.name} disconnected.`)
    await load()
  }, `Couldn't disconnect ${plugin.name}.`)

  const connected = Boolean(connection?.connected)
  const ready = connected && Boolean(connection?.resourceId)

  if (loading) return <PluginLoading slot={slot} />
  if (error) return <PluginError slot={slot} error={error} onRetry={() => void load()} />

  return (
    <>
      <PluginRow
        slot={slot}
        icon={<plugin.Icon className={plugin.iconClassName} />}
        iconClassName="bg-muted"
        name={plugin.name}
        detail={connected ? connection?.email || connection?.resourceLabel || "Signed in with Google" : plugin.description}
        status={connected ? { label: ready ? "On" : "Choose a website", ok: ready } : undefined}
        busy={busy || connecting}
        action={!connected && (canManage
          ? <ConnectButton busy={busy || connecting} onClick={() => void connect()} />
          : <span className="text-xs text-muted-foreground">Ask a company admin to connect this.</span>)}
        menu={connected && (ready || canManage) && <>
          {ready && <DropdownMenuItem asChild><Link href={sectionHref("analytics", service === "searchConsole" ? { tab: "seo" } : undefined)}>{service === "searchConsole" ? "View SEO" : "View analytics"}</Link></DropdownMenuItem>}
          {canManage && <>
            <DropdownMenuItem onSelect={() => void changeWebsite()}>{ready ? "Change website" : "Choose a website"}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void connect()}>Switch account</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
          </>}
        </>}
      >
        {canManage && connected && optionsError && <p role="alert" className="text-sm text-destructive">{optionsError}</p>}
        {canManage && connected && options && (
          options.length === 0 ? (
            <p className="text-sm text-muted-foreground">No websites found. Check which websites this Google account can access in {plugin.name}, or use another account.</p>
          ) : (
            <Select disabled={busy} value={connection?.resourceId} onValueChange={(id) => void pick(id)}>
              <SelectTrigger aria-label="Website" className="w-full max-w-sm"><SelectValue placeholder="Select a website" /></SelectTrigger>
              <SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectContent>
            </Select>
          )
        )}
      </PluginRow>

      <DisconnectDialog name={plugin.name} open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
        {`Disconnect ${plugin.name} from ${company.name}?`}{service === "ga4" && " Saved reports will remain available."}
      </DisconnectDialog>
    </>
  )
}
