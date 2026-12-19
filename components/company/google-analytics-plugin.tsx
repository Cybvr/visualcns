"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { PLUGINS } from "@/lib/plugins"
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

/** Connects the company's Google Analytics, whose numbers show on Marketing > Analytics. */
export function GoogleAnalyticsPlugin() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const { connect, connecting } = usePluginConnection("ga4", company.id)
  const [connection, setConnection] = useState<Connection | null>(null)
  const [canManage, setCanManage] = useState(false)
  const [options, setOptions] = useState<Option[] | null>(null)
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

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return }
    setLoading(true)
    setError("")
    setOptions(null)
    try {
      const data = await request(resources)
      const analytics = (data.connections as Connection[]).find((item) => item.service === "ga4") ?? null
      setConnection(analytics)
      setCanManage(data.canManage === true)
      // Signed in but no website chosen yet: go straight to the choice.
      if (data.canManage && analytics?.connected && !analytics.resourceId) {
        // A lapsed sign-in must not hide the row: its menu is where they sign in again.
        await request(`${resources}&service=ga4&list=1`)
          .then((list) => setOptions(list.options))
          .catch((reason) => toast.error(message(reason, "Couldn't load your websites.")))
      }
    } catch (reason) {
      setError(message(reason, "Couldn't load your plugins."))
    } finally {
      setLoading(false)
    }
  }, [user, request, resources])

  useEffect(() => { void load() }, [load])

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    try { await action() } catch (reason) { toast.error(message(reason, fallback)) } finally { setBusy(false) }
  }

  const changeWebsite = () => run(async () => {
    setOptions((await request(`${resources}&service=ga4&list=1`)).options)
  }, "Couldn't load your websites.")

  const pick = (id: string) => run(async () => {
    const option = options?.find((item) => item.id === id)
    if (!option) return
    await request("/api/google/resources", { method: "POST", body: JSON.stringify({ companyId: company.id, service: "ga4", resourceId: option.id, resourceLabel: option.label }) })
    toast.success("Website saved.")
    await load()
  }, "Couldn't save the website.")

  const disconnect = () => run(async () => {
    await request("/api/google/resources", { method: "DELETE", body: JSON.stringify({ companyId: company.id, service: "ga4" }) })
    setConfirming(false)
    toast.success("Google Analytics disconnected.")
    await load()
  }, "Couldn't disconnect Google Analytics.")

  const connected = Boolean(connection?.connected)
  const ready = connected && Boolean(connection?.resourceId)

  if (loading) return <PluginLoading slot="ga" />
  if (error) return <PluginError slot="ga" error={error} onRetry={() => void load()} />

  return (
    <>
      <PluginRow
        slot="ga"
        icon={<PLUGINS.ga4.Icon className={PLUGINS.ga4.iconClassName} />}
        iconClassName="bg-muted"
        name={PLUGINS.ga4.name}
        detail={connected ? connection?.email || connection?.resourceLabel || "Signed in with Google" : PLUGINS.ga4.description}
        status={connected ? { label: ready ? "On" : "Choose a website", ok: ready } : undefined}
        busy={busy || connecting}
        action={!connected && (canManage
          ? <ConnectButton busy={busy || connecting} onClick={() => void connect()} />
          : <span className="text-xs text-muted-foreground">Ask a company admin to connect this.</span>)}
        menu={connected && (ready || canManage) && <>
          {ready && <DropdownMenuItem asChild><Link href={sectionHref("analytics")}>View analytics</Link></DropdownMenuItem>}
          {canManage && <>
            {ready && <DropdownMenuItem onSelect={() => void changeWebsite()}>Change website</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => void connect()}>Switch account</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
          </>}
        </>}
      >
        {canManage && connected && options && (
          options.length === 0 ? (
            <p className="text-sm text-muted-foreground">No websites found. Check that this Google account can see {company.name}&apos;s Google Analytics, or use another account.</p>
          ) : (
            <Select disabled={busy} value={connection?.resourceId} onValueChange={(id) => void pick(id)}>
              <SelectTrigger aria-label="Website" className="w-full max-w-sm"><SelectValue placeholder="Select a website" /></SelectTrigger>
              <SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectContent>
            </Select>
          )
        )}
      </PluginRow>

      <DisconnectDialog name="Google Analytics" open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
        {`Disconnect Google Analytics from ${company.name}? Saved reports will remain available.`}
      </DisconnectDialog>
    </>
  )
}
