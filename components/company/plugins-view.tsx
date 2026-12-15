"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChartNoAxesColumn, MoreHorizontal } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { SectionHeader } from "@/components/dashboard/section-header"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

type Connection = { service: string; connected: boolean; email?: string; resourceId?: string; resourceLabel?: string }
type Option = { id: string; label: string }

/** What Google's sign-in sent back, in ?google= on the return address. */
const RETURN_MESSAGES: Record<string, string> = {
  cancelled: "Google sign-in was cancelled.",
  expired: "The Google sign-in took too long. Try again.",
  error: "Couldn't connect Google. Try again.",
}

const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback

/** The company's connected services. Google Analytics connects here; its numbers show on Marketing > Analytics. */
export function PluginsView() {
  const { company, sectionHref } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname()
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

  useEffect(() => {
    const url = new URL(window.location.href)
    const result = url.searchParams.get("google")
    if (!result) return
    if (result === "connected") toast.success("Google connected.")
    else toast.error(RETURN_MESSAGES[result] ?? RETURN_MESSAGES.error)
    url.searchParams.delete("google")
    url.searchParams.delete("service")
    window.history.replaceState(window.history.state, "", url)
  }, [])

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    try { await action() } catch (reason) { toast.error(message(reason, fallback)) } finally { setBusy(false) }
  }

  const connect = () => run(async () => {
    const data = await request("/api/google/connect", { method: "POST", body: JSON.stringify({ companyId: company.id, service: "ga4", returnTo: pathname }) })
    window.location.assign(data.url)
  }, "Couldn't connect Google.")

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

  return (
    <div className="w-full pb-8 pt-1">
      <section aria-labelledby="your-plugins">
        <SectionHeader title="Your plugins" id="your-plugins" />
        {loading ? (
          <Skeleton className="mt-3 h-[73px] w-full" />
        ) : error ? (
          <div role="alert" className="mt-3 rounded-lg border border-destructive/30 p-4 text-sm text-destructive">
            {error} <button type="button" className="ml-2 underline" onClick={() => void load()}>Try again</button>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border border-y border-border">
            <li className="py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f9ab00] text-[#161616]" aria-hidden="true">
                    <ChartNoAxesColumn className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">Google Analytics</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {connected ? [connection?.resourceLabel, connection?.email].filter(Boolean).join(" · ") || "Signed in with Google" : "See who visits your website."}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                  {connected && (
                    <Badge variant="secondary" className={cn("border-transparent", ready ? "bg-emerald-500/15 text-emerald-700" : "bg-amber-500/15 text-amber-700")}>
                      {ready ? "Connected" : "Choose a website"}
                    </Badge>
                  )}
                  {!connected && (canManage
                    ? <Button type="button" size="sm" disabled={busy} onClick={() => void connect()}>Connect</Button>
                    : <span className="text-xs text-muted-foreground">Ask a company admin to connect this.</span>)}
                  {connected && (ready || canManage) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon" disabled={busy} className="size-8 rounded-lg text-muted-foreground hover:text-foreground" aria-label="More options for Google Analytics" title="More options for Google Analytics">
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {ready && <DropdownMenuItem asChild><Link href={sectionHref("analytics")}>View analytics</Link></DropdownMenuItem>}
                        {canManage && <>
                          {ready && <DropdownMenuItem onSelect={() => void changeWebsite()}>Change website</DropdownMenuItem>}
                          <DropdownMenuItem onSelect={() => void connect()}>Use another account</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
                        </>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
              {canManage && connected && options && (
                <div className="mt-4 sm:pl-[52px]">
                  {options.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No websites found. Check that this Google account can see {company.name}&apos;s Google Analytics, or use another account.</p>
                  ) : (
                    <Select disabled={busy} value={connection?.resourceId} onValueChange={(id) => void pick(id)}>
                      <SelectTrigger aria-label="Website" className="w-full max-w-sm"><SelectValue placeholder="Select a website" /></SelectTrigger>
                      <SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                </div>
              )}
            </li>
          </ul>
        )}
      </section>

      <AlertDialog open={confirming} onOpenChange={(open) => { if (!busy) setConfirming(open) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Google Analytics?</AlertDialogTitle>
            <AlertDialogDescription>Website numbers and monthly reports stop for {company.name}. Nothing is deleted in Google, and you can connect again anytime.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep connected</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void disconnect() }}>{busy ? "Disconnecting…" : "Disconnect"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
