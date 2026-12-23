"use client"

import { useCallback, useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SiMeta } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { PluginSetupCard } from "@/components/company/plugin-setup-card"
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

/** Connects the company's Meta ad account (Facebook and Instagram ads), through Zernio. */
export function MetaAdsPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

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

  const load = useCallback(async () => {
    setError("")
    try {
      setStatus(await call())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't check Meta Ads.")
    }
  }, [call])

  useEffect(() => { void load() }, [load])

  // Back from Meta's sign-in: say how it went, then tidy the address.
  useEffect(() => {
    if (searchParams.get("metaads") !== "1") return
    const failed = searchParams.get("error")
    if (failed) toast.error(ERRORS[searchParams.get("error_reason") || ""] ?? ERRORS[failed] ?? (searchParams.get("error_message") || "Couldn't connect Meta Ads."))
    else if (searchParams.get("connected")) toast.success("Meta Ads connected.")
    router.replace(pathname, { scroll: false })
  }, [pathname, router, searchParams])

  async function connect() {
    setBusy(true)
    try {
      const result = await call({ method: "POST", body: { companyId: company.id, action: "connect", returnTo: pathname } })
      if (result.url) {
        window.location.assign(result.url)
        return
      }
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
    }
    setBusy(false)
  }

  async function disconnect() {
    setBusy(true)
    try {
      await call({ method: "POST", body: { companyId: company.id, action: "disconnect" } })
      setConfirming(false)
      toast.success("Meta Ads disconnected.")
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't disconnect.")
    }
    setBusy(false)
  }

  if (error) return <PluginError slot="metaads" error={error} onRetry={() => void load()} />
  if (!status) return <PluginLoading slot="metaads" />
  // Hidden until ZERNIO_API_KEY is set on the server.
  if (!status.configured) return null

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
        action={!connected && status.canManage && <ConnectButton busy={busy} onClick={() => void connect()} />}
        menu={connected && status.canManage && <>
          <DropdownMenuItem onSelect={() => void connect()}>Change ad accounts</DropdownMenuItem>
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

/** On Analytics > Social: a card that leads to Plugins while Meta Ads is set up but not connected. */
export function MetaAdsSetup({ onConnect }: { onConnect: () => void }) {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    void (async () => {
      const response = await fetch(`/api/meta-ads?companyId=${encodeURIComponent(company.id)}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } }).catch(() => null)
      const data = response?.ok ? await response.json().catch(() => null) as Status | null : null
      if (active) setShow(Boolean(data?.configured && !data.account && data.canManage))
    })()
    return () => { active = false }
  }, [company.id, user])

  return show ? <PluginSetupCard plugin="metaads" onClick={onConnect} /> : null
}
