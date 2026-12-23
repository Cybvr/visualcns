"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SiMeta } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { MetaAdsResults, type MetaAdsNumbers } from "@/components/company/meta-ads-results"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
import { AnalyticsHeader, PeriodLabel } from "@/components/company/analytics-header"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"

type Status = { configured: boolean; canManage: boolean; account: { id: string; name: string } | null; adAccounts: string[] }

/** What Zernio's sign-in sends back in ?error_reason= or ?error=, in plain words. */
const ERRORS: Record<string, string> = {
  ad_accounts_not_granted: "No ad account was shared. Meta needs a business portfolio with an ad account in it.",
  no_pages_granted: "No Facebook Page was ticked. Connect again and tick your Page.",
  meta_ads_authorization_denied: "Connecting was cancelled.",
  payment_required: "Zernio's free accounts are used up.",
  state_expired: "That sign-in took too long. Try again.",
}

/** Starts Meta's sign-in from whichever page it's used on, and says how it went on the way back to that page. */
function useMetaAdsConnection() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [connecting, setConnecting] = useState(false)

  const call = useCallback(async (init: { method?: string; body?: unknown } = {}) => {
    if (!user) throw new Error("Please sign in again.")
    const query = init.method ? "" : `?companyId=${encodeURIComponent(company.id)}`
    const response = await fetch(`/api/meta-ads${query}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.")
    return data
  }, [company.id, user])

  // Back from Meta's sign-in: say how it went, then tidy the address.
  useEffect(() => {
    if (searchParams.get("metaads") !== "1") return
    const failed = searchParams.get("error")
    if (failed) toast.error(ERRORS[searchParams.get("error_reason") || ""] ?? ERRORS[failed] ?? (searchParams.get("error_message") || "Couldn't connect Meta Ads."))
    else if (searchParams.get("connected")) toast.success("Meta Ads connected.")
    router.replace(pathname, { scroll: false })
  }, [pathname, router, searchParams])

  /** `onConnected` runs when Meta was connected already, so there's no sign-in to go to. */
  async function connect(onConnected: () => void | Promise<void>) {
    setConnecting(true)
    try {
      const result = await call({ method: "POST", body: { companyId: company.id, action: "connect", returnTo: pathname } })
      if (result.url) {
        window.location.assign(result.url)
        return
      }
      await onConnected()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
    }
    setConnecting(false)
  }

  return { call, connect, connecting }
}

/** Connects the company's Meta ad account (Facebook and Instagram ads), through Zernio. */
export function MetaAdsPlugin() {
  const { company } = useCompanyPage()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const { call, connect, connecting } = useMetaAdsConnection()
  const [disconnecting, setDisconnecting] = useState(false)
  const busy = connecting || disconnecting
  const [confirming, setConfirming] = useState(false)

  const load = useCallback(async () => {
    setError("")
    try {
      setStatus(await call())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't check Meta Ads.")
    }
  }, [call])

  useEffect(() => { void load() }, [load])

  async function disconnect() {
    setDisconnecting(true)
    try {
      await call({ method: "POST", body: { companyId: company.id, action: "disconnect" } })
      setConfirming(false)
      toast.success("Meta Ads disconnected.")
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't disconnect.")
    }
    setDisconnecting(false)
  }

  if (error) return <PluginError slot="metaads" error={error} onRetry={() => void load()} />
  if (!status) return <PluginLoading slot="metaads" />

  const connected = Boolean(status.account)
  const detail = connected
    ? status.adAccounts.length ? status.adAccounts.join(", ") : status.account!.name
    : "Run Facebook and Instagram ads"

  return (
    <>
      <PluginRow
        slot="metaads"
        icon={<SiMeta className="size-6 text-[#0866FF]" />}
        iconClassName="bg-muted"
        name="Meta Ads"
        detail={detail}
        status={connected ? { label: "On", ok: true } : undefined}
        busy={busy}
        action={!connected && status.canManage && <ConnectButton busy={busy} onClick={() => void connect(load)} />}
        menu={connected && status.canManage && <>
          <DropdownMenuItem onSelect={() => void connect(load)}>Change ad accounts</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
        </>}
      />
      <DisconnectDialog name="Meta Ads" open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
        {`VisualCNS stops managing ${company.name}'s Meta ads. Nothing is deleted in Meta, and you can connect again anytime.`}
      </DisconnectDialog>
    </>
  )
}

/**
 * On Analytics > Ads: recent Meta ads results once connected. Until then, a card that connects them right there.
 */
export function MetaAdsSetup() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const { connect, connecting } = useMetaAdsConnection()
  const [data, setData] = useState<(Status & { brand?: string; numbers: MetaAdsNumbers | null; updatedAt: number }) | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [loading, setLoading] = useState(true)
  const version = useRef(0)

  /** Opens the saved results. With `refresh`, they are read from Meta again; the old ones stay up until then. */
  const load = useCallback(async (refresh = false) => {
    if (!user) return
    const current = ++version.current
    setRefreshing(refresh)
    const response = await fetch(`/api/meta-ads?companyId=${encodeURIComponent(company.id)}&numbers=1${refresh ? "&refresh=1" : ""}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } }).catch(() => null)
    const result = response?.ok ? await response.json().catch(() => null) : null
    if (current !== version.current) return
    if (refresh && (!result || (result.account && !result.numbers))) toast.error("Couldn't get the latest numbers. Please try again.")
    else setData(result)
    setLoading(false); setRefreshing(false)
  }, [company.id, user])
  useEffect(() => {
    setLoading(true)
    void load()
    return () => { version.current += 1 }
  }, [load])

  if (loading) return <div role="status" aria-label="Loading Meta Ads" className="h-14 animate-pulse rounded-full bg-muted/60" />
  // Until an ad account is connected, or when that can't be checked, the card is always here so the tab is never blank.
  if (!data?.account) return data && !data.canManage
    ? <PluginSetupCard plugin="metaads" description="Ask a company admin to connect Meta Ads" />
    : <PluginSetupCard plugin="metaads" busy={connecting} onClick={() => void connect(load)} />
  const numbers = data.numbers
  if (!numbers) return <p role="alert" className="rounded-lg border border-border p-4 text-sm">Couldn&apos;t load your ad results. <button type="button" className="underline" onClick={() => { setLoading(true); void load() }}>Try again</button></p>

  return (
    <div className="space-y-4">
      <AnalyticsHeader icon={<SiMeta className="size-5 shrink-0 text-[#0866FF]" aria-label="Meta Ads" />} title={data.brand || "Meta Ads"} refreshing={refreshing} onRefresh={() => void load(true)}>
        <PeriodLabel>Last {numbers.period} days</PeriodLabel>
      </AnalyticsHeader>
      <MetaAdsResults numbers={numbers} />
    </div>
  )
}
