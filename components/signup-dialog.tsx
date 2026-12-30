"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowRight, Loader2 } from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { authErrorMessage, GoogleIcon } from "@/components/auth-ui"
import { trackMetaLead } from "@/components/meta-pixel"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Action = "google" | "email" | "company" | null

/**
 * Sign-up popup for pages that already know something about the business. It makes
 * the account and the company, then `onCreated` decides where to go.
 */
export function SignupDialog({ open, onOpenChange, title, description, company, gaiaStart, returnTo, onCreated }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  company: { name?: string; website?: string; description?: string; lastCustomer?: string }
  /** The first message for Gaia in the new company, given the name they confirmed. */
  gaiaStart?: (companyName: string) => string
  /** Where signing in to an existing account comes back to. */
  returnTo: string
  onCreated: (result: { slug: string }) => void
}) {
  const { user, appUser, signUpWithEmail, signInWithGoogle, createCompany } = useAuth()
  const [companyName, setCompanyName] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [emailOpen, setEmailOpen] = useState(false)
  const [action, setAction] = useState<Action>(null)
  const [error, setError] = useState("")

  // Filled in with what they already told us each time it opens; they only confirm it.
  useEffect(() => {
    if (!open) return
    if (company.name) setCompanyName(company.name)
  }, [open, company.name])

  const busy = action !== null
  const signedIn = Boolean(user)

  async function finish() {
    const { slug, existing, leadEventId } = await createCompany(companyName.trim(), { website: company.website, description: company.description, lastCustomer: company.lastCustomer, gaiaStart: gaiaStart?.(companyName.trim()) })
    if (!existing) trackMetaLead(leadEventId)
    onCreated({ slug })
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

  const loginHref = `/login?next=${encodeURIComponent(returnTo)}`

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{signedIn ? "Set up your company" : title}</DialogTitle>
          <DialogDescription className={signedIn || description ? undefined : "sr-only"}>
            {signedIn ? "Confirm your company name and we'll carry on from here." : description || title}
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
            {appUser?.email && <p className="mt-3 text-muted-foreground">Signed in as <span className="text-foreground">{appUser.email}</span>.</p>}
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
            <p className="text-muted-foreground">
              Already have an account? <Link href={loginHref} className="text-foreground underline underline-offset-4 hover:text-primary">Sign in</Link>
            </p>
          </>
        )}

        {error && <p role="alert" className="text-destructive">{error}</p>}
        <p className="type-caption text-muted-foreground">
          By continuing, you agree to VisualCNS&apos;s <Link href="/terms" className="underline underline-offset-2">Terms</Link> and <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
        </p>
      </DialogContent>
    </Dialog>
  )
}
