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

type Status = { configured: boolean; needsReconnect?: boolean; email: string | null }

/** Connects the company's Gmail mailbox, whose messages show in Inbox. */
export function GmailPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const { connect, connecting } = usePluginConnection("gmail", company.id)
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const companyPath = `/dashboard/${encodeURIComponent(company.slug || company.id)}`

  const request = useCallback(async (path: string, method = "GET") => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(`/api/email/google/${path}`, { method, cache: "no-store", headers: { Authorization: `Bearer ${await user.getIdToken()}` } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || data.warning) throw new Error(data.error || data.warning || "Something went wrong. Try again.")
    return data
  }, [user])

  const statusPath = `status?companyId=${encodeURIComponent(company.id)}`

  const load = useCallback(async () => {
    if (!user) return
    setError("")
    try { setStatus(await request(statusPath)) } catch (reason) { setError(reason instanceof Error ? reason.message : "Couldn't load Gmail.") }
  }, [user, request, statusPath])

  useEffect(() => { void load() }, [load])

  async function disconnect() {
    setBusy(true)
    try {
      await request(statusPath, "DELETE")
      setConfirming(false)
      toast.success("Gmail disconnected.")
      await load()
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Couldn't disconnect Gmail.")
    } finally {
      setBusy(false)
    }
  }

  if (error) return <PluginError slot="gmail" error={error} onRetry={() => void load()} />
  if (!status) return <PluginLoading slot="gmail" />

  const saved = status.configured || Boolean(status.needsReconnect)

  return (
    <>
      <PluginRow
        slot="gmail"
        icon={<PLUGINS.gmail.Icon className={PLUGINS.gmail.iconClassName} />}
        iconClassName="bg-muted"
        name={PLUGINS.gmail.name}
        detail={saved ? status.email || "Your Gmail mailbox" : PLUGINS.gmail.description}
        status={saved ? { label: status.configured ? "On" : "Needs reconnecting", ok: status.configured } : undefined}
        busy={busy || connecting}
        action={!status.configured && <ConnectButton busy={busy || connecting} onClick={() => void connect()}>{saved ? "Reconnect" : "Connect"}</ConnectButton>}
        menu={saved && <>
          <DropdownMenuItem asChild><Link href={`${companyPath}/inbox`}>Open Inbox</Link></DropdownMenuItem>
          {status.configured && <DropdownMenuItem onSelect={() => void connect()}>Switch account</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
        </>}
      />
      <DisconnectDialog name="Gmail" open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
        {`${company.name}'s Gmail messages stop showing in Inbox for everyone here. Nothing is deleted in Gmail, and you can connect again anytime.`}
      </DisconnectDialog>
    </>
  )
}
