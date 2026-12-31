"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SiGoogleads } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { countryIn, countryOptions } from "@/lib/countries"
import { timeZoneOptions } from "@/lib/time-zones"

type Status = { configured: boolean; canManage: boolean; connected: boolean; names: string[]; opened: { open: boolean; label: string } | null; rejected: boolean }

/** What Zernio's sign-in sends back in ?error=, in plain words. */
const ERRORS: Record<string, string> = {
  missing_google_permissions: "Google Ads access wasn't ticked. Connect again and tick it.",
  google_ads_auth_failed: "Connecting was cancelled.",
  google_ads_quota_exhausted: "Google is busy right now. Try again later.",
}

/** Connects the company's own Google Ads account, through Zernio. Without one, a dialog applies for one. */
export function GoogleAdsPlugin() {
  const { company, admin } = useCompanyPage()
  const { user } = useAuth()
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [creating, setCreating] = useState(false)
  const [completing, setCompleting] = useState(false)
  // Opening an account needs these, so they are asked for before the Google sign-in. Only an admin can save them.
  const incomplete = Boolean(admin) && (!company.website || !company.timeZone || !company.country)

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
    if (failed === "google_ads_no_ad_accounts") setCreating(true)
    else if (failed) toast.error(ERRORS[failed] ?? "Couldn't connect Google Ads. Please try again.", { id: "google-ads" })
    else if (searchParams.get("connected")) toast.success("Google Ads connected.", { id: "google-ads" })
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

  const { connected, canManage, names, opened, rejected } = status
  const on = connected || Boolean(opened?.open)
  const detail = connected && names.length ? names.join(", ")
    : !connected && opened && !opened.open ? opened.label
    : !on && rejected ? "Application not approved"
    : on ? "Account connected" : "Run ads on Google"

  return (
    <>
      <PluginRow
        slot="googleads"
        icon={<SiGoogleads className="size-6 text-[#4285F4]" />}
        name="Google Ads"
        detail={detail}
        status={on ? { label: "On", ok: true } : undefined}
        busy={busy}
        action={!connected && !opened && <ConnectButton busy={busy} onClick={() => incomplete ? setCompleting(true) : void connect()} />}
        menu={(connected || opened) && <>
          <DropdownMenuItem onSelect={() => void connect()}>{connected ? "Sign in again" : "Use another account"}</DropdownMenuItem>
          {connected && canManage && <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>Disconnect</DropdownMenuItem>
          </>}
        </>}
      />
      <DisconnectDialog name="Google Ads" open={confirming} busy={busy} onOpenChange={setConfirming} onConfirm={() => void disconnect()}>
        {`Disconnect Google Ads from ${company.name}? Nothing is deleted in Google, and you can connect again anytime.`}
      </DisconnectDialog>
      {completing && <MissingDetailsDialog onClose={() => setCompleting(false)} onSaved={connect} />}
      {creating && !connected && !opened && <CreateAccountDialog call={call} onClose={() => setCreating(false)} onCreated={load} />}
    </>
  )
}

/** Applies for a Google Ads account, filled in from the organization's details. */
function CreateAccountDialog({ call, onClose, onCreated }: { call: (body: Record<string, unknown>) => Promise<unknown>; onClose: () => void; onCreated: () => Promise<void> }) {
  const { company, admin } = useCompanyPage()
  const [legalName, setLegalName] = useState(company.name)
  const [website, setWebsite] = useState(company.website ?? "")
  const [country, setCountry] = useState(() => company.country || countryIn(company.location, company.address))
  const countries = useMemo(countryOptions, [])
  const [timeZone, setTimeZone] = useState(() => company.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [saving, setSaving] = useState(false)
  const timeZones = useMemo(() => timeZoneOptions([company.timeZone, Intl.DateTimeFormat().resolvedOptions().timeZone]), [company.timeZone])

  async function create(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await call({ action: "open", legalName, website, country, timeZone })
      toast.success("Application sent.")
      onClose()
      await onCreated()
      // Keeps what the organization was missing, so it isn't asked for again.
      const missing = { ...(company.website ? {} : { website: website.trim() }), ...(company.timeZone ? {} : { timeZone }), ...(company.country ? {} : { country }) }
      if (admin && Object.keys(missing).length) await admin.onUpdateCompany(missing).catch(() => {})
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Something went wrong. Please try again.")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Create a Google Ads account</DialogTitle></DialogHeader>
        <form onSubmit={create} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="google-ads-name">Legal business name</Label><Input id="google-ads-name" value={legalName} onChange={(event) => setLegalName(event.target.value)} required maxLength={200} /></div>
          <div className="space-y-1.5"><Label htmlFor="google-ads-website">Website</Label><Input id="google-ads-website" inputMode="url" value={website} onChange={(event) => setWebsite(event.target.value)} required /></div>
          <div className="space-y-1.5"><Label htmlFor="google-ads-country">Country</Label><Combobox id="google-ads-country" options={countries} value={country} onChange={setCountry} placeholder="Choose country" searchPlaceholder="Search countries" /></div>
          <div className="space-y-1.5"><Label htmlFor="google-ads-zone">Time zone</Label><Combobox id="google-ads-zone" options={timeZones} value={timeZone} onChange={setTimeZone} searchPlaceholder="Search time zones" /></div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving || !country}>{saving ? "Creating…" : "Create account"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Asks for the organization details that are missing, saves them, then carries on to the Google sign-in. */
function MissingDetailsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const { company, admin } = useCompanyPage()
  // Fixed when it opens, so a field doesn't vanish as it saves.
  const [asks] = useState({ website: !company.website, country: !company.country, timeZone: !company.timeZone })
  const [website, setWebsite] = useState("")
  const [country, setCountry] = useState(() => countryIn(company.location, company.address))
  const countries = useMemo(countryOptions, [])
  const [timeZone, setTimeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [saving, setSaving] = useState(false)
  const timeZones = useMemo(() => timeZoneOptions([Intl.DateTimeFormat().resolvedOptions().timeZone]), [])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving || !admin) return
    setSaving(true)
    try {
      const details = { ...(asks.website ? { website: website.trim() } : {}), ...(asks.timeZone ? { timeZone } : {}) }
      if (Object.keys(details).length) await admin.onUpdateCompany(details)
      // On its own, so connecting still works where the database doesn't take a country yet. It's asked for again when it's needed.
      if (asks.country) await admin.onUpdateCompany({ country }).catch((error) => console.error("Country could not be saved", error))
    } catch {
      toast.error("Couldn't save the details. Please try again.")
      setSaving(false)
      return
    }
    await onSaved()
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Complete your details</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-4">
          {asks.website && <div className="space-y-1.5"><Label htmlFor="google-ads-missing-website">Website</Label><Input id="google-ads-missing-website" inputMode="url" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="example.com" pattern=".*\S.*" required /></div>}
          {asks.country && <div className="space-y-1.5"><Label htmlFor="google-ads-missing-country">Country</Label><Combobox id="google-ads-missing-country" options={countries} value={country} onChange={setCountry} placeholder="Choose country" searchPlaceholder="Search countries" /></div>}
          {asks.timeZone && <div className="space-y-1.5"><Label htmlFor="google-ads-missing-zone">Time zone</Label><Combobox id="google-ads-missing-zone" options={timeZones} value={timeZone} onChange={setTimeZone} searchPlaceholder="Search time zones" /></div>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving || (asks.country && !country)}>{saving ? "Saving…" : "Continue"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
