"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useCompanyPage } from "@/components/company/company-page-context"
import { GoogleBusinessLogo } from "@/components/company/google-business-logo"
import { PluginError, PluginRow } from "@/components/company/plugin-row"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import type { GoogleLocationChoice } from "@/lib/social"
import { useSocialAccounts, useSocialRequest } from "@/lib/social-client"

/** What the sign-in sent back, in ?social= on the return address. "choose" shows the choice instead. */
const RETURN_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled.",
  expired: "The Google sign-in took too long. Try again.",
  error: "Couldn't connect Google Business. Try again.",
}

/** Connects the company's Google listing, which shows on Marketing > Business. */
export function GoogleBusinessPlugin() {
  const { company, sectionHref } = useCompanyPage()
  const { info, error, loading, reload, request } = useSocialAccounts(company.id)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const result = searchParams.get("social") || ""
  const pending = searchParams.get("connection") || ""

  function clearParams(...keys: string[]) {
    const params = new URLSearchParams(searchParams.toString())
    keys.forEach((key) => params.delete(key))
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  useEffect(() => {
    if (!result) return
    const reason = searchParams.get("social_reason")
    if (result === "connected") toast.success("Google Business connected.")
    else if (result !== "choose") toast.error(RETURN_ERRORS[result] ?? RETURN_ERRORS.error, reason ? { description: reason } : undefined)
    clearParams("social", "social_reason")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result])

  async function connect() {
    setBusy(true)
    try {
      const { url } = await request<{ url: string }>("connect", { method: "POST", body: { companyId: company.id, platform: "google", returnTo: pathname } })
      window.location.assign(url)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
      setBusy(false)
    }
  }

  const account = info?.accounts.find((item) => item.platform === "google")

  async function disconnect() {
    if (!account) return
    setBusy(true)
    try {
      await request("accounts", { method: "DELETE", body: { companyId: company.id, accountId: account.id } })
      setConfirming(false)
      toast.success("Google Business disconnected.")
      await reload()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't disconnect.")
    } finally {
      setBusy(false)
    }
  }

  if (loading && !info) return <li className="py-4"><Skeleton className="h-10 w-full" /></li>
  if (error) return <PluginError error={error} onRetry={() => void reload()} />

  const active = account?.status === "active"

  return (
    <>
      <PluginRow
        icon={<GoogleBusinessLogo className="size-6" />}
        iconClassName="bg-muted"
        name="Google Business"
        detail={account ? account.name || "Your Google listing" : "Show your Google listing, reviews and photos."}
        status={account ? { label: active ? "Connected" : "Needs reconnecting", ok: active } : undefined}
        busy={busy}
        action={!info?.configured
          ? <span className="text-xs text-muted-foreground">Not available yet.</span>
          : !active && <Button type="button" size="sm" disabled={busy} onClick={() => void connect()}>{account ? "Reconnect" : "Connect"}</Button>}
        menu={account && <>
          <DropdownMenuItem asChild><Link href={sectionHref("business")}>View listing</Link></DropdownMenuItem>
          {active && <DropdownMenuItem onSelect={() => void connect()}>Reconnect</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
        </>}
      >
        {pending && <ChooseLocation companyId={company.id} connection={pending} onDone={() => { clearParams("connection"); void reload() }} />}
      </PluginRow>

      <AlertDialog open={confirming} onOpenChange={(open) => { if (!busy) setConfirming(open) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect Google Business?</AlertDialogTitle>
            <AlertDialogDescription>{company.name}&apos;s listing, reviews and photos stop showing here. Nothing is deleted in Google, and you can connect again anytime.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep connected</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void disconnect() }}>{busy ? "Disconnecting…" : "Disconnect"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

/** The sign-in manages more than one business, so they pick the one for this company. */
function ChooseLocation({ companyId, connection, onDone }: { companyId: string; connection: string; onDone: () => void }) {
  const request = useSocialRequest()
  const [choices, setChoices] = useState<GoogleLocationChoice[] | null>(null)
  const [error, setError] = useState("")
  const [picking, setPicking] = useState("")

  useEffect(() => {
    request<{ choices: GoogleLocationChoice[] }>(`google/pending?companyId=${encodeURIComponent(companyId)}&connection=${encodeURIComponent(connection)}`)
      .then((result) => setChoices(result.choices))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Couldn't load your businesses."))
  }, [companyId, connection, request])

  async function pick(locationId: string) {
    setPicking(locationId)
    try {
      await request("google/pending", { method: "POST", body: { companyId, connection, locationId } })
      toast.success("Google Business connected.")
      onDone()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't connect that business.")
      setPicking("")
    }
  }

  return (
    <div className="flex max-w-md flex-col gap-3">
      <p className="text-sm text-muted-foreground">{error || "Your Google account manages more than one business. Pick the one for this company."}</p>
      <div className="flex flex-col gap-2">
        {!choices && !error && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
        {choices?.map((choice) => (
          <Button key={choice.id} variant="outline" className="h-auto justify-start py-3 text-left" disabled={Boolean(picking)} onClick={() => void pick(choice.id)}>
            {picking === choice.id && <Loader2 className="animate-spin" />}
            <span className="flex min-w-0 flex-col items-start">
              <span className="truncate">{choice.name}</span>
              {choice.description && <span className="truncate text-xs text-muted-foreground">{choice.description}</span>}
            </span>
          </Button>
        ))}
        {error && <Button variant="outline" className="self-start" onClick={onDone}>Close</Button>}
      </div>
    </div>
  )
}
