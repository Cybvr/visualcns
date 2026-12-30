"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { SiGoogleads } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { GoogleAdsAccount } from "@/lib/server/managed-ads"

type Status = { configured: boolean; canManage: boolean; account: GoogleAdsAccount | null; rejected: boolean }
type Draft = { action: "open" | "limit"; legalName: string; website: string; timeZone: string; limit: string }

const dollars = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100)

/** Opens a Google Ads account for the company through Zernio, and shows what it has spent. */
export function GoogleAdsPlugin() {
  const { company } = useCompanyPage()
  const { user } = useAuth()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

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

  const timeZones = useMemo(() => {
    const mine = Intl.DateTimeFormat().resolvedOptions().timeZone
    return [...new Set([mine, ...Intl.supportedValuesOf("timeZone")])].map((zone) => ({ value: zone, label: zone.replace(/_/g, " ") }))
  }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!draft || saving) return
    setSaving(true)
    try {
      await call(draft)
      toast.success(draft.action === "open" ? "Application sent." : "Monthly limit changed.")
      setDraft(null)
      await load()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Something went wrong. Please try again.")
    }
    setSaving(false)
  }

  if (error) return <PluginError slot="googleads" error={error} onRetry={() => void load()} />
  if (!status) return <PluginLoading slot="googleads" />

  const { account, canManage, configured } = status
  // Only VisualCNS can open one, so there's nothing here for a company until it has one.
  if (!account && !canManage) return null

  const change = (next: Partial<Draft>) => setDraft((current) => current && { ...current, ...next })
  const spent = account && (account.limitCents === null ? `${dollars(account.spentCents)} spent this month` : `${dollars(account.spentCents)} of ${dollars(account.limitCents)} spent this month`)

  return (
    <>
      <PluginRow
        slot="googleads"
        icon={<SiGoogleads className="size-6 text-[#4285F4]" />}
        name="Google Ads"
        detail={account ? (account.state === "waiting" ? account.label : spent!) : status.rejected ? "Application not approved" : "Run ads on Google"}
        status={account && account.state !== "waiting" ? { label: account.label, ok: account.state === "on" } : undefined}
        busy={saving}
        action={!account && (configured
          ? <ConnectButton busy={saving} onClick={() => setDraft({ action: "open", legalName: company.name, website: company.website ?? "", timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, limit: "" })}>Open account</ConnectButton>
          : <span className="text-muted-foreground">Not available yet</span>)}
        menu={account && canManage && <>
          <DropdownMenuItem onSelect={() => setDraft({ action: "limit", legalName: "", website: "", timeZone: "", limit: account.limitCents === null ? "" : String(account.limitCents / 100) })}>Change monthly limit</DropdownMenuItem>
          <DropdownMenuItem asChild><a href="https://zernio.com" target="_blank" rel="noreferrer">Open Zernio</a></DropdownMenuItem>
        </>}
      />
      <Dialog open={draft !== null} onOpenChange={(open) => { if (!open && !saving) setDraft(null) }}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>{draft?.action === "limit" ? "Monthly limit" : "Open a Google Ads account"}</DialogTitle></DialogHeader>
          {draft && (
            <form onSubmit={save} className="space-y-4">
              {draft.action === "open" && <>
                <div className="space-y-1.5"><Label htmlFor="google-ads-name">Legal name</Label><Input id="google-ads-name" value={draft.legalName} onChange={(event) => change({ legalName: event.target.value })} required maxLength={200} /></div>
                <div className="space-y-1.5"><Label htmlFor="google-ads-website">Website</Label><Input id="google-ads-website" inputMode="url" value={draft.website} onChange={(event) => change({ website: event.target.value })} required /></div>
                <div className="space-y-1.5"><Label htmlFor="google-ads-zone">Time zone</Label><Combobox id="google-ads-zone" options={timeZones} value={draft.timeZone} onChange={(timeZone) => change({ timeZone })} /></div>
              </>}
              <div className="space-y-1.5"><Label htmlFor="google-ads-limit">Monthly limit (US dollars)</Label><Input id="google-ads-limit" type="number" min={1} max={1000000} step="0.01" value={draft.limit} onChange={(event) => change({ limit: event.target.value })} required /></div>
              <DialogFooter>
                <Button type="button" variant="outline" disabled={saving} onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{draft.action === "open" ? (saving ? "Sending…" : "Send application") : (saving ? "Saving…" : "Save")}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
