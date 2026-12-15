"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { SiGmail } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { DisconnectDialog, PluginError, PluginRow } from "@/components/company/plugin-row"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"

type Status = { configured: boolean; needsReconnect?: boolean; email: string | null }

/** Connects the company's Gmail mailbox, whose messages show in Inbox. */
export function GmailPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname() ?? "/"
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

  // Google Analytics comes back with ?google= too, so ours is marked service=gmail.
  useEffect(() => {
    const url = new URL(window.location.href)
    const result = url.searchParams.get("google")
    if (!result || url.searchParams.get("service") !== "gmail") return
    if (result === "connected") toast.success("Gmail connected.")
    else toast.error(url.searchParams.get("message") || "Couldn't connect Gmail. Try again.")
    for (const key of ["google", "service", "message"]) url.searchParams.delete(key)
    window.history.replaceState(window.history.state, "", url)
  }, [])

  async function connect() {
    setBusy(true)
    try {
      const { url } = await request(`connect?companyId=${encodeURIComponent(company.id)}&returnTo=${encodeURIComponent(`${pathname}?service=gmail`)}`)
      window.location.assign(url)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Couldn't connect Gmail.")
      setBusy(false)
    }
  }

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

  if (error) return <PluginError error={error} onRetry={() => void load()} />
  if (!status) return <li className="py-4"><Skeleton className="h-10 w-full" /></li>

  const saved = status.configured || Boolean(status.needsReconnect)

  return (
    <>
      <PluginRow
        icon={<SiGmail className="size-5 text-[#EA4335]" />}
        iconClassName="bg-muted"
        name="Gmail"
        detail={saved ? status.email || "Your Gmail mailbox" : "Read and send your email from Inbox."}
        status={saved ? { label: status.configured ? "Connected" : "Needs reconnecting", ok: status.configured } : undefined}
        busy={busy}
        action={!status.configured && <Button type="button" size="sm" disabled={busy} onClick={() => void connect()}>{saved ? "Reconnect" : "Connect"}</Button>}
        menu={saved && <>
          <DropdownMenuItem asChild><Link href={`${companyPath}/inbox`}>Open Inbox</Link></DropdownMenuItem>
          {status.configured && <DropdownMenuItem onSelect={() => void connect()}>Use another account</DropdownMenuItem>}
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
