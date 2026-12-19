"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { usePluginConnection } from "@/components/company/use-plugin-connection"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { PLUGINS } from "@/lib/plugins"
import type { GoogleWorkspaceService } from "@/lib/google-workspace"

type Status = { connected: boolean; email: string; configured: boolean }

export function GoogleWorkspacePlugin({ service }: { service: GoogleWorkspaceService }) {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const { connect, connecting } = usePluginConnection(service, company.id)
  const plugin = PLUGINS[service]
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    setError("")
    try {
      const params = new URLSearchParams({ companyId: company.id, service })
      const response = await fetch(`/api/google/workspace?${params}`, {
        headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: "no-store",
      })
      if (!response.ok) throw new Error()
      setStatus(await response.json() as Status)
    } catch {
      setError(`Couldn’t load ${plugin.name}.`)
    }
  }, [company.id, plugin.name, service, user])
  useEffect(() => { void load() }, [load])

  async function disconnect() {
    if (!user) return
    setBusy(true)
    try {
      const response = await fetch("/api/google/workspace", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: company.id, service }),
      })
      if (!response.ok) throw new Error()
      setConfirming(false)
      await load()
    } catch {
      toast.error(`Couldn’t disconnect ${plugin.name}.`)
    } finally {
      setBusy(false)
    }
  }

  if (error) return <PluginError slot={service} error={error} onRetry={() => void load()} />
  if (!status) return <PluginLoading slot={service} />

  const [pluginsPath, pluginsQuery] = sectionHref("plugins").split("?")
  const href = service === "drive" ? sectionHref("documents") : `${pluginsPath}/calendar${pluginsQuery ? `?${pluginsQuery}` : ""}`

  return <>
    <PluginRow
      slot={service}
      icon={<plugin.Icon className={plugin.iconClassName} />}
      iconClassName="bg-muted"
      name={plugin.name}
      detail={status.email || plugin.description}
      status={status.connected ? { label: "On", ok: true } : undefined}
      busy={busy || connecting}
      action={status.connected ? (
        <Button asChild variant="outline" size="sm" className="ml-1 rounded-full">
          <Link href={href}>{service === "drive" ? "Documents" : "Calendar"}</Link>
        </Button>
      ) : status.configured
        ? <ConnectButton busy={connecting} onClick={() => void connect()} />
        : <span className="text-sm text-muted-foreground">Setup pending</span>}
      menu={status.connected && <>
        <DropdownMenuItem disabled={!status.configured} onSelect={() => void connect()}>Switch account</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
      </>}
    />
    <DisconnectDialog name={plugin.name} open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
      Disconnect {plugin.name} from this workspace?
    </DisconnectDialog>
  </>
}
