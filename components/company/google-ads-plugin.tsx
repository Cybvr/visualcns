"use client"

import { useCallback, useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SiGoogleads } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"

type Status = { configured: boolean; canManage: boolean; connected: boolean; names: string[] }

/** What Zernio's sign-in sends back in ?error=, in plain words. */
const ERRORS: Record<string, string> = {
  google_ads_no_ad_accounts: "That Google account has no active Google Ads account.",
  missing_google_permissions: "Google Ads access wasn't ticked. Connect again and tick it.",
  google_ads_auth_failed: "Connecting was cancelled.",
  google_ads_quota_exhausted: "Google is busy right now. Try again later.",
}

/** Connects the company's own Google Ads account, through Zernio. */
export function GoogleAdsPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const call = useCallback(async (body?: Record<string, unknown>) => {
    if (!user) throw new Error("Please sign in again.")
    const response = await fetch(`/api/google-ads${body ? "" : `?companyId=${encodeURIComponent(company.id)}`}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: body && JSON.stringify({ companyId: company.id, ...body }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.")
    return data
  }, [company.id, user])

  const load = useCallback(async () => {
    setError("")
    try {
      setStatus(await call())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't check Google Ads.")
    }
  }, [call])

  useEffect(() => { void load() }, [load])

  // Back from Google's sign-in: say how it went, then tidy the address.
  useEffect(() => {
    if (searchParams.get("googleads") !== "1") return
    const failed = searchParams.get("error")
    if (failed) toast.error(ERRORS[failed] ?? "Couldn't connect Google Ads. Please try again.")
    else if (searchParams.get("connected")) toast.success("Google Ads connected.")
    router.replace(pathname, { scroll: false })
  }, [pathname, router, searchParams])

  async function connect() {
    setBusy(true)
    try {
      const { url } = await call({ action: "connect", returnTo: pathname })
      window.location.assign(url)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
      setBusy(false)
    }
  }

  async function disconnect() {
    setBusy(true)
    try {
      await call({ action: "disconnect" })
      setConfirming(false)
      toast.success("Google Ads disconnected.")
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't disconnect.")
    }
    setBusy(false)
  }

  if (error) return <PluginError slot="googleads" error={error} onRetry={() => void load()} />
  if (!status) return <PluginLoading slot="googleads" />

  const { connected, canManage, names } = status

  return (
    <>
      <PluginRow
        slot="googleads"
        icon={<SiGoogleads className="size-6 text-[#4285F4]" />}
        name="Google Ads"
        detail={connected && names.length ? names.join(", ") : "Run ads on Google"}
        status={connected ? { label: "On", ok: true } : undefined}
        busy={busy}
        action={!connected && <ConnectButton busy={busy} onClick={() => void connect()} />}
        menu={connected && <>
          <DropdownMenuItem onSelect={() => void connect()}>Sign in again</DropdownMenuItem>
          {canManage && <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
          </>}
        </>}
      />
      <DisconnectDialog name="Google Ads" open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
        {`Disconnect Google Ads from ${company.name}? Nothing is deleted in Google, and you can connect again anytime.`}
      </DisconnectDialog>
    </>
  )
}
