"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { SiGoogleads } from "react-icons/si"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { useCompanyPage } from "@/components/company/company-page-context"
import { ConnectButton, DisconnectDialog, PluginError, PluginLoading, PluginRow } from "@/components/company/plugin-row"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { countryIn, countryOptions } from "@/lib/countries"
import { timeZoneOptions } from "@/lib/time-zones"

type Status = { configured: boolean; canManage: boolean; connected: boolean; names: string[]; opened: { open: boolean; label: string } | null; rejected: boolean }

type AccountDetails = { legalName: string; website: string; country: string; timeZone: string }

/** Carries the form through the Google sign-in, which leaves this page. */
const setupKey = (companyId: string) => `google-ads-setup:${companyId}`

/** The form filled in before the sign-in, if there was one. Reading it clears it. */
function takeSetup(companyId: string): AccountDetails | null {
  try {
    const saved = sessionStorage.getItem(setupKey(companyId))
    sessionStorage.removeItem(setupKey(companyId))
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}

/** What Zernio's sign-in sends back in ?error=, in plain words. */
const ERRORS: Record<string, string> = {
  missing_google_permissions: "Google Ads access wasn't ticked. Connect again and tick it.",
  google_ads_auth_failed: "Connecting was cancelled.",
  google_ads_quota_exhausted: "Google is busy right now. Try again later.",
}

/** Connects the company's own Google Ads account, through Zernio. Without one, an account is created from the details in the form. */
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
  // The form comes up once: before the sign-in when a detail is missing, or after it when there turns out to be no account.
  const [form, setForm] = useState<{ step: "before" | "after"; details: AccountDetails } | null>(null)
  const returned = useRef(false)
  const incomplete = !company.website || !company.timeZone || !company.country
  const known = (): AccountDetails => ({
    legalName: company.name,
    website: company.website ?? "",
    country: company.country || countryIn(company.location, company.address),
    timeZone: company.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  })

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
    if (searchParams.get("googleads") !== "1" || returned.current) return
    returned.current = true
    const setup = takeSetup(company.id)
    const failed = searchParams.get("error")
    if (failed === "google_ads_no_ad_accounts") {
      if (setup) void create(setup)
      else setForm({ step: "after", details: known() })
    }
    else if (failed) toast.error(ERRORS[failed] ?? "Couldn't connect Google Ads. Please try again.", { id: "google-ads" })
    else if (searchParams.get("connected")) toast.success("Google Ads connected.", { id: "google-ads" })
    router.replace(pathname, { scroll: false })
    // Runs once, on the way back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  /** Starts the Google sign-in. With `setup`, an account is created from it if that sign-in has none. */
  async function connect(setup?: AccountDetails) {
    setBusy(true)
    try {
      // Clears a form left over from a sign-in that was never finished.
      takeSetup(company.id)
      if (setup) sessionStorage.setItem(setupKey(company.id), JSON.stringify(setup))
      const { url } = await call({ action: "connect", returnTo: pathname })
      window.location.assign(url)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't start connecting.")
      setBusy(false)
    }
  }

  /** Keeps what the organization was missing. Only an admin can, and a detail that can't be saved doesn't stop the rest. */
  async function keep(details: AccountDetails) {
    if (!admin) return
    const missing = { ...(company.website ? {} : { website: details.website }), ...(company.timeZone ? {} : { timeZone: details.timeZone }) }
    if (Object.keys(missing).length) await admin.onUpdateCompany(missing).catch((error) => console.error("Details could not be saved", error))
    if (!company.country) await admin.onUpdateCompany({ country: details.country }).catch((error) => console.error("Country could not be saved", error))
  }

  /** Creates the account. If it's refused, the form opens with the same details to correct. */
  async function create(details: AccountDetails) {
    setBusy(true)
    try {
      await call({ action: "open", ...details })
      setForm(null)
      toast.success("Google Ads account requested.")
      await load()
      await keep(details)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Something went wrong. Please try again.")
      setForm({ step: "after", details })
    }
    setBusy(false)
  }

  async function submit(details: AccountDetails) {
    if (form?.step === "after") return create(details)
    setBusy(true)
    await keep(details)
    await connect(details)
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
        action={!connected && !opened && <ConnectButton busy={busy} onClick={() => incomplete ? setForm({ step: "before", details: known() }) : void connect()} />}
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
      {form && !connected && !opened && <AccountForm key={form.step} step={form.step} initial={form.details} busy={busy} onSubmit={submit} onClose={() => setForm(null)} />}
    </>
  )
}

/** The details a Google Ads account is created from, filled in from the organization. */
function AccountForm({ step, initial, busy, onSubmit, onClose }: { step: "before" | "after"; initial: AccountDetails; busy: boolean; onSubmit: (details: AccountDetails) => Promise<void>; onClose: () => void }) {
  const [details, setDetails] = useState(initial)
  const set = (field: keyof AccountDetails) => (value: string) => setDetails((current) => ({ ...current, [field]: value }))
  const countries = useMemo(countryOptions, [])
  const timeZones = useMemo(() => timeZoneOptions([Intl.DateTimeFormat().resolvedOptions().timeZone]), [])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!busy) void onSubmit({ ...details, legalName: details.legalName.trim(), website: details.website.trim() })
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{step === "before" ? "Set up Google Ads" : "Create a Google Ads account"}</DialogTitle>
          {/* Submitting can create an account in the business's name, so it has to say so. */}
          <DialogDescription>{step === "before" ? "Next, sign in with Google. If you don't have a Google Ads account, we'll create one with these details." : "No Google Ads account was found for that sign-in."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="google-ads-name">Legal business name</Label><Input id="google-ads-name" value={details.legalName} onChange={(event) => set("legalName")(event.target.value)} pattern=".*\S.*" required maxLength={200} /></div>
          <div className="space-y-1.5"><Label htmlFor="google-ads-website">Website</Label><Input id="google-ads-website" inputMode="url" value={details.website} onChange={(event) => set("website")(event.target.value)} placeholder="example.com" pattern=".*\S.*" required /></div>
          <div className="space-y-1.5"><Label htmlFor="google-ads-country">Country</Label><Combobox id="google-ads-country" options={countries} value={details.country} onChange={set("country")} placeholder="Choose country" searchPlaceholder="Search countries" /></div>
          <div className="space-y-1.5"><Label htmlFor="google-ads-zone">Time zone</Label><Combobox id="google-ads-zone" options={timeZones} value={details.timeZone} onChange={set("timeZone")} searchPlaceholder="Search time zones" /></div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || !details.country}>{step === "before" ? "Continue" : busy ? "Creating…" : "Create account"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
