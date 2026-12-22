"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight, Loader2 } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { authErrorMessage, GoogleIcon } from "@/components/auth-ui"
import { FlowSourceContext, GATED, readGuestRun, saveGuestRun, type FlowSource } from "@/components/company/sections/marketing-flow"
import MarketingPage from "@/components/company/sections/marketing-home"
import { trackMetaLead } from "@/components/meta-pixel"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { FlowState } from "@/lib/marketing-flow"
import { getOrganization, organizationRef } from "@/lib/organizations"

const PAGE_PATH = "/products/marketing"

/**
 * Marketing Home on the public page. Visitors run the first two steps for free;
 * the rest needs an account. Anyone already in a company goes to its own
 * Marketing page, which carries on with the run they started here.
 */
export function MarketingHomePublic() {
  const router = useRouter()
  const { user, appUser, loading } = useAuth()
  const [gateOpen, setGateOpen] = useState(false)
  const [guestFlow, setGuestFlow] = useState<FlowState | null>(null)

  // Signed in with a company: their own Marketing page is the home for this.
  useEffect(() => {
    if (loading || !user || !appUser?.companyId) return
    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => { if (active && organization) router.replace(`/dashboard/${encodeURIComponent(organizationRef(organization))}/marketing`) })
      .catch(() => undefined)
    return () => { active = false }
  }, [appUser?.companyId, loading, router, user])

  const source = useMemo<FlowSource>(() => {
    const gate = () => {
      setGuestFlow(readGuestRun())
      setGateOpen(true)
      throw Object.assign(new Error(""), { code: GATED })
    }
    return {
      key: "guest",
      onGate: () => { setGuestFlow(readGuestRun()); setGateOpen(true) },
      api: async (body) => {
        const stored = readGuestRun() ?? { website: "" }
        if (!body) return { flow: stored }
        const step = body.action === "run" ? body.step : ""
        if (step !== "research" && step !== "competitors") return gate()
        const website = String((step === "research" && body.website) || stored.website || "")
        const response = await fetch("/api/marketing/guest", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ step, website }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw Object.assign(new Error(data?.error || "Something went wrong. Please try again."), { status: response.status })
        const flow = data.flow as FlowState
        saveGuestRun(flow)
        return { flow }
      },
    }
  }, [])

  return (
    <FlowSourceContext.Provider value={source}>
      <MarketingPage />
      <SignupGate open={gateOpen} onOpenChange={setGateOpen} flow={guestFlow} />
    </FlowSourceContext.Provider>
  )
}

type Action = "google" | "email" | "company" | null

function SignupGate({ open, onOpenChange, flow }: { open: boolean; onOpenChange: (open: boolean) => void; flow: FlowState | null }) {
  const router = useRouter()
  const { user, appUser, signUpWithEmail, signInWithGoogle, createCompany } = useAuth()
  const [companyName, setCompanyName] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [emailOpen, setEmailOpen] = useState(false)
  const [action, setAction] = useState<Action>(null)
  const [error, setError] = useState("")

  // Step 1 already worked out the business name; they only confirm it.
  useEffect(() => {
    if (open && !companyName && flow?.research?.name) setCompanyName(flow.research.name)
  }, [open, flow, companyName])

  const busy = action !== null
  const signedIn = Boolean(user)

  /** Makes the company, then opens its Marketing page, which carries on with this run. */
  async function finish() {
    const { slug, existing, leadEventId } = await createCompany(companyName.trim(), { website: flow?.website })
    if (!existing) trackMetaLead(leadEventId)
    router.replace(`/dashboard/${encodeURIComponent(slug)}/marketing`)
  }

  function missingName() {
    if (companyName.trim()) return false
    setError("Enter your company name to continue.")
    return true
  }

  async function run(kind: Exclude<Action, null>, signIn?: () => Promise<void>) {
    if (missingName()) return
    setAction(kind)
    setError("")
    try {
      if (signIn) await signIn()
      await finish()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : ""
      if (!message.includes("popup-closed-by-user") && !message.includes("cancelled-popup-request")) {
        setError(message && !message.startsWith("Firebase") ? message : authErrorMessage(caught))
      }
      setAction(null)
    }
  }

  function submitEmail(event: FormEvent) {
    event.preventDefault()
    void run("email", () => signUpWithEmail(name.trim(), email.trim(), password))
  }

  function submitCompany(event: FormEvent) {
    event.preventDefault()
    void run("company")
  }

  const loginHref = `/login?next=${encodeURIComponent(PAGE_PATH)}`

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">{signedIn ? "Set up your company" : "Create a free account to continue"}</DialogTitle>
          <DialogDescription>
            {signedIn ? "Confirm your company name and we'll carry on from here." : "We'll find who buys from you and write your emails, posts and ads."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="gate-company">Company name</Label>
          <Input id="gate-company" value={companyName} onChange={(event) => setCompanyName(event.target.value)} maxLength={120} autoComplete="organization" className="h-11" disabled={busy} />
        </div>

        {signedIn ? (
          <form onSubmit={submitCompany}>
            <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>
              {action === "company" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Continue <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            {appUser?.email && <p className="mt-3 text-sm text-muted-foreground">Signed in as <span className="font-medium text-foreground">{appUser.email}</span>.</p>}
          </form>
        ) : (
          <>
            <Button type="button" size="lg" className="h-11 w-full gap-3" onClick={() => void run("google", () => signInWithGoogle())} disabled={busy}>
              {action === "google" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <GoogleIcon />}
              Continue with Google
            </Button>
            {!emailOpen ? (
              <Button type="button" variant="ghost" className="h-10 w-full" onClick={() => setEmailOpen(true)} disabled={busy}>Use email instead</Button>
            ) : (
              <form className="space-y-4 border-t border-border pt-4" onSubmit={submitEmail}>
                <div className="space-y-2">
                  <Label htmlFor="gate-name">Your name</Label>
                  <Input id="gate-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={100} className="h-11" disabled={busy} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gate-email">Email address</Label>
                  <Input id="gate-email" type="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className="h-11" disabled={busy} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gate-password">Password</Label>
                  <Input id="gate-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} className="h-11" disabled={busy} required />
                </div>
                <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>
                  {action === "email" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                  Create account <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </form>
            )}
            <p className="text-sm text-muted-foreground">
              Already have an account? <Link href={loginHref} className="font-medium text-foreground underline underline-offset-4 hover:text-primary">Sign in</Link>
            </p>
          </>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <p className="text-xs leading-5 text-muted-foreground">
          By continuing, you agree to VisualCNS&apos;s <Link href="/terms" className="underline underline-offset-2">Terms</Link> and <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
        </p>
      </DialogContent>
    </Dialog>
  )
}
