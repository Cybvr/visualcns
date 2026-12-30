"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Building2, Loader2, Globe } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { GaiaMark } from "@/components/agent/ngai-mark"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { trackMetaLead } from "@/components/meta-pixel"
import { safeReturnTo } from "@/lib/navigation"

function onboardingError(error: unknown) {
  const message = error instanceof Error ? error.message : ""
  return message && !message.startsWith("Firebase") ? message : "We couldn’t save your company details. Please try again."
}

function normalizeWebsite(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ""
  if (/\s/.test(trimmed) || (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed))) return null
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    return url.hostname ? url.toString() : null
  } catch {
    return null
  }
}

export default function OnboardingPage() {
  const router = useRouter()
  const { user, appUser, loading, createCompany, signOut } = useAuth()
  const [companyName, setCompanyName] = useState("")
  const [website, setWebsite] = useState("")
  const [step, setStep] = useState<1 | 2>(1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  // Where to go when done, e.g. back to the visitor demo they signed up from.
  const [returnTo, setReturnTo] = useState<string | null>(null)
  /** Companies this person was added to from a Team page; null while checking. */
  const [invited, setInvited] = useState<{ id: string; name: string; ref: string; logoUrl?: string }[] | null>(null)
  const [opening, setOpening] = useState("")
  const [createInstead, setCreateInstead] = useState(false)

  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem("gaia-business-check") || "null")
      if (typeof draft?.name === "string") setCompanyName(draft.name.slice(0, 120))
      if (typeof draft?.website === "string") setWebsite(draft.website)
      sessionStorage.removeItem("gaia-business-check")
    } catch {
      // Storage may be disabled.
    }
    setReturnTo(safeReturnTo(new URLSearchParams(window.location.search).get("next")))
  }, [])

  useEffect(() => {
    if (!loading && !user) router.replace(`/signup?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`)
  }, [loading, user, router])

  // Someone without a company yet may have been added to one: offer it before "Name your company".
  useEffect(() => {
    if (loading || !user) return
    if (appUser?.companyId) { setInvited([]); return }
    let active = true
    user.getIdToken()
      .then((token) => fetch("/api/team/memberships", { headers: { Authorization: `Bearer ${token}` } }))
      .then(async (response) => {
        const body = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(body.error || `Team check failed (${response.status})`)
        return body as { companies?: { id: string; name: string; ref: string; logoUrl?: string }[] }
      })
      .then((body) => { if (active) setInvited(body.companies ?? []) })
      .catch((err) => {
        console.error("Could not check team memberships", err)
        if (active) { setInvited([]); setError("We couldn't check which teams you've been added to. Refresh to try again.") }
      })
    return () => { active = false }
  }, [loading, user, appUser?.companyId])

  async function openCompany(companyId: string) {
    if (!user) return
    setOpening(companyId)
    setError("")
    try {
      const response = await fetch("/api/team/memberships", {
        method: "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ companyId }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error || "We couldn't open that company. Please try again.")
      // A full load so the account picks up its new company.
      window.location.assign(returnTo || `/dashboard/${encodeURIComponent(body.ref)}`)
    } catch (err) {
      setError(onboardingError(err))
      setOpening("")
    }
  }

  function nextStep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!companyName.trim()) {
      setError("Enter your company name to continue.")
      return
    }
    setError("")
    setStep(2)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedWebsite = normalizeWebsite(website)
    if (normalizedWebsite === null) {
      setError("Enter a valid website, like cnn.com.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const { slug, existing, leadEventId } = await createCompany(companyName.trim(), {
        website: normalizedWebsite,
        additionalCompany: new URLSearchParams(window.location.search).get("mode") === "add-company",
      })
      if (!existing) trackMetaLead(leadEventId)
      router.replace(returnTo || `/dashboard/${encodeURIComponent(slug)}`)
    } catch (err) {
      setError(onboardingError(err))
      setSaving(false)
    }
  }

  // Also while opening a team: the account gains its company before the dashboard loads.
  if (loading || !user || invited === null || opening) {
    return <main className="flex min-h-svh items-center justify-center bg-background"><Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading account" /></main>
  }

  return (
    <main className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/" aria-label="Gaia by VisualCNS home" className="flex items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <GaiaMark className="size-6 shrink-0" />
          <span className="flex items-baseline gap-1.5">
            <span>Gaia</span>
            <span className="type-caption text-muted-foreground">by VisualCNS</span>
          </span>
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          {user.email && <span className="hidden truncate text-muted-foreground sm:block">{user.email}</span>}
          <Button type="button" variant="outline" size="sm" onClick={() => void signOut().then(() => router.replace("/login"))}>
            Sign out
          </Button>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-5 pb-12 pt-5 sm:px-8">
        {invited.length > 0 && !createInstead ? (
        <section aria-labelledby="company-invites-title" className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 sm:p-9">
          <h1 id="company-invites-title">You&apos;ve been added</h1>
          <p className="mt-2 text-muted-foreground">Open a team you&apos;re part of.</p>
          <ul className="mt-7 divide-y divide-border overflow-hidden rounded-xl border border-border">
            {invited.map((company) => (
              <li key={company.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted text-muted-foreground">
                  {company.logoUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={company.logoUrl} alt="" className="size-full object-contain" />
                    : company.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 truncate">{company.name}</span>
                <Button type="button" size="sm" disabled={Boolean(opening)} aria-busy={opening === company.id} onClick={() => void openCompany(company.id)}>
                  {opening === company.id ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Opening…</> : "Open"}
                </Button>
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
          <button type="button" onClick={() => { setCreateInstead(true); setError("") }} disabled={Boolean(opening)}
            className="mt-5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Create a new company instead
          </button>
        </section>
        ) : (
        <section aria-labelledby="company-setup-title" className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 sm:p-9">
          <div className="mb-7 flex items-center gap-2" role="progressbar" aria-label="Company setup" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step} aria-valuetext={`Step ${step} of 2`}>
            <span className="h-1.5 flex-1 rounded-full bg-primary" />
            <span className={`h-1.5 flex-1 rounded-full ${step === 2 ? "bg-primary" : "bg-border"}`} />
            <span className="ml-2 type-caption tabular-nums text-muted-foreground">{step} / 2</span>
          </div>

          <h1 id="company-setup-title">
            {step === 1 ? "Name your company" : "Add your website"}
          </h1>
          {step === 2 && <p className="mt-2 text-muted-foreground">Optional. Add it now or later.</p>}

          <form onSubmit={step === 1 ? nextStep : submit} className="mt-7 space-y-5">
            {step === 1 ? (
              <div className="space-y-2">
                <Label htmlFor="onboarding-company-name">Company name</Label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="onboarding-company-name" value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="Your company" autoComplete="organization" maxLength={120} required className="h-11 pl-10" />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="onboarding-website">Website</Label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input id="onboarding-website" type="text" inputMode="url" autoComplete="url" value={website} onChange={(event) => { setWebsite(event.target.value); setError("") }} placeholder="example.com" disabled={saving} className="h-11 pl-10" />
                </div>
              </div>
            )}

            {error && <p role="alert" className="text-destructive">{error}</p>}
            <div className="flex items-center gap-3">
              {step === 2 && (
                <Button type="button" variant="ghost" size="lg" className="h-11" disabled={saving} onClick={() => { setStep(1); setError("") }}>
                  <ArrowLeft className="size-4" aria-hidden="true" /> Back
                </Button>
              )}
              <Button type="submit" size="lg" className="h-11 flex-1" disabled={saving} aria-busy={saving}>
                {saving ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Creating…</> : <>{step === 1 ? "Continue" : "Create company"} <ArrowRight className="size-4" aria-hidden="true" /></>}
              </Button>
            </div>
          </form>
        </section>
        )}
      </div>
    </main>
  )
}
