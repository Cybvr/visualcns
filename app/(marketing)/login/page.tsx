"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { sendPasswordResetEmail } from "firebase/auth"
import { Loader2 } from "lucide-react"
import { BrandPattern } from "@/components/brand-pattern"
import { BrandLockup } from "@/components/brand-lockup"
import { GrowthScene, SupportScene, VisitorScene, WebsiteScene } from "@/components/home-feature-illustrations"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useAuth } from "@/components/auth-provider"
import { authErrorMessage, GoogleIcon } from "@/components/auth-ui"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getOrganization, getOwnerOrganization, organizationRef } from "@/lib/organizations"
import { safeReturnTo } from "@/lib/navigation"
import { cancelAddingAccount, isAddingAccount } from "@/lib/accounts"
import { auth } from "@/lib/firebase"
import { cn } from "@/lib/utils"

type AuthAction = "email" | "google" | null

/** The home-page scenes, shown one at a time in the blue panel. */
const SCENES = [GrowthScene, WebsiteScene, SupportScene, VisitorScene]

export default function LoginPage() {
  const router = useRouter()
  const { user, appUser, isAdmin, loading, signInWithEmail, signInWithGoogle } = useAuth()
  const [action, setAction] = useState<AuthAction>(null)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [keepSignedIn, setKeepSignedIn] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)
  const [signupHref, setSignupHref] = useState("/signup")
  const [visitorLogin, setVisitorLogin] = useState(false)
  const [slide, setSlide] = useState(0)
  const [adding, setAdding] = useState(false)

  // The scenes fade through on their own; picking a dot starts the wait again.
  useEffect(() => {
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % SCENES.length), 4500)
    return () => window.clearInterval(timer)
  }, [slide])

  useEffect(() => {
    setAdding(isAddingAccount())
    const requested = safeReturnTo(new URLSearchParams(window.location.search).get("next"))
    if (requested) setSignupHref(`/signup?next=${encodeURIComponent(requested)}`)
    if (requested === "/admin/visitors") setVisitorLogin(true)
  }, [])

  useEffect(() => {
    const needsWorkspaceSelection = Boolean(
      user &&
      appUser &&
      !visitorLogin &&
      appUser.role === "admin" &&
      appUser.companyId === user.uid &&
      appUser.welcomeEmailPending,
    )
    if (loading || action || !user || needsWorkspaceSelection) return

    // No business on this login yet: setup lists any team they were added to, else asks for a company name.
    if (appUser && !appUser.role && !appUser.companyId) {
      router.replace("/onboarding")
      return
    }

    const requested = safeReturnTo(new URLSearchParams(window.location.search).get("next"))
    if (requested === "/admin/visitors" && !appUser) return
    if (requested === "/admin/visitors" && (appUser?.role === "client" || appUser?.role === "admin")) {
      if (!appUser.companyId) {
        setError("We couldn't find your company. Please contact support.")
        return
      }
      let active = true
      getOrganization(appUser.companyId)
        .then((organization) => {
          if (!active) return
          if (organization) router.replace(`/dashboard/${encodeURIComponent(organizationRef(organization))}/visitors`)
          else setError("We couldn't find your company. Please contact support.")
        })
        .catch(() => { if (active) setError("We couldn't open your Visitors page. Please try again.") })
      return () => { active = false }
    }
    if (requested) {
      router.replace(requested)
      return
    }
    // Super admins land on their own company page unless they chose the admin area in App settings.
    if (appUser?.role === "superadmin" && appUser.landingPage !== "admin") {
      let active = true
      getOwnerOrganization()
        .then((organization) => {
          if (active) router.replace(organization ? `/dashboard/${encodeURIComponent(organizationRef(organization))}` : "/admin")
        })
        .catch(() => { if (active) router.replace("/admin") })
      return () => { active = false }
    }
    if (isAdmin) {
      router.replace("/admin")
      return
    }
    if (!appUser?.companyId) {
      // No company yet (new, or removed from one): setup checks for teams they were added to first.
      router.replace(appUser?.role ? "/onboarding?mode=add-company" : "/onboarding")
      return
    }

    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => {
        if (active) router.replace(organization ? `/dashboard/${encodeURIComponent(organizationRef(organization))}` : "/")
      })
      .catch(() => {
        if (active) router.replace("/")
      })
    return () => { active = false }
  }, [loading, user, appUser, isAdmin, router, action, visitorLogin])

  async function handleForgotPassword() {
    setNotice(null)
    setError(null)
    const address = email.trim()
    if (!address) { setError("Enter your email above, then choose Forgot password."); return }
    setResetting(true)
    try {
      await sendPasswordResetEmail(auth, address)
      setNotice(`If an account exists for ${address}, a reset link is on its way.`)
    } catch (resetError) {
      setError(authErrorMessage(resetError))
    } finally {
      setResetting(false)
    }
  }

  async function handleEmailSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAction("email")
    setError(null)
    setNotice(null)
    try {
      await signInWithEmail(email.trim(), password, keepSignedIn)
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setAction(null)
    }
  }

  async function handleGoogleSignIn() {
    setAction("google")
    setError(null)
    try {
      await signInWithGoogle(keepSignedIn)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign-in failed. Please try again."
      // Popup closed by user isn't an error worth showing loudly
      if (message.includes("popup-closed-by-user") || message.includes("cancelled-popup-request")) {
        setError(null)
      } else {
        setError(authErrorMessage(err))
      }
    } finally {
      setAction(null)
    }
  }

  const busy = loading || action !== null

  return (
    <main className="grid min-h-svh bg-background text-foreground lg:grid-cols-2">
      {/* Right: the home-page scenes, fading through with dots to pick one. */}
      <section aria-label="Product scenes" className="relative isolate hidden flex-col items-center justify-center px-8 py-10 lg:order-2 lg:flex xl:px-14">
        <BrandPattern className="absolute inset-0 -z-10" />
        <div className="relative aspect-[16/11] w-full max-w-md">
          {SCENES.map((Scene, index) => (
            <div
              key={index}
              aria-hidden={index !== slide}
              className={cn(
                "absolute inset-0 rounded-2xl border border-border bg-background p-4 shadow-[0_16px_40px_rgba(15,23,42,0.18)] transition-opacity duration-700 ease-out",
                index === slide ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              <Scene className="h-full w-full" />
            </div>
          ))}
        </div>
        <div className="mt-6 flex items-center gap-2 rounded-full bg-primary px-3 py-2">
          {SCENES.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setSlide(index)}
              aria-label={`Show scene ${index + 1}`}
              aria-current={index === slide ? "true" : undefined}
              className={cn("size-1.5 rounded-full transition-colors", index === slide ? "bg-primary-foreground" : "bg-primary-foreground/40 hover:bg-primary-foreground/70")}
            />
          ))}
        </div>
      </section>

      {/* Left: the brand and the form. */}
      <section aria-labelledby="login-heading" className="flex min-h-svh items-center justify-center px-5 py-8 sm:px-10 lg:order-1 lg:px-12">
        <div className="login-panel w-full max-w-xs">
          <Link href="/" aria-label="Return to VisualCNS home" className="mb-6 inline-flex rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <BrandLockup logoSize={20} />
          </Link>

          <h1 id="login-heading">
            {adding ? "Add account" : visitorLogin ? "Sign in to Visitors" : "Welcome back"}
          </h1>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="mt-6 h-10 w-full gap-3 border border-input bg-background hover:bg-muted hover:text-foreground"
            onClick={handleGoogleSignIn}
            disabled={busy}
            aria-busy={action === "google"}
          >
            {action === "google" ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              <>
                <GoogleIcon />
                Continue with Google
              </>
            )}
          </Button>

          <div className="my-4 flex items-center gap-3 text-muted-foreground" aria-hidden="true"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>

          <form onSubmit={handleEmailSignIn} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="visitor-login-email">Email</Label>
              <Input id="visitor-login-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} required className="h-10 bg-background" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="visitor-login-password">Password</Label>
                <button type="button" onClick={() => void handleForgotPassword()} disabled={busy || resetting}
                  className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-60">
                  {resetting ? "Sending…" : "Forgot password?"}
                </button>
              </div>
              <Input id="visitor-login-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={busy} required className="h-10 bg-background" />
            </div>
            <label htmlFor="visitor-login-keep-signed-in" className="flex items-center gap-2">
              <Checkbox id="visitor-login-keep-signed-in" checked={keepSignedIn} onChange={(event) => setKeepSignedIn(event.target.checked)} disabled={busy} />
              Keep me signed in
            </label>
            <Button type="submit" size="lg" className="h-10 w-full" disabled={busy} aria-busy={action === "email"}>
              {action === "email" && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {action === "email" ? "Signing in…" : "Sign in with email"}
            </Button>
          </form>

          {notice && (
            <p role="status" className="mt-3 text-muted-foreground">
              {notice}
            </p>
          )}

          {error && (
            <p role="alert" className="mt-3 text-destructive">
              {error}
            </p>
          )}

          {!loading && user && !appUser?.role && (
            <p className="mt-3 text-muted-foreground">
              No business set up yet. <Link href={signupHref} className="text-foreground underline underline-offset-4">Create an account</Link> to open Visitors.
            </p>
          )}

          <p className="mt-5 text-muted-foreground">
            Don’t have an account?{" "}
            <Link href={signupHref} className="text-foreground underline underline-offset-4 hover:text-primary">
              Sign up
            </Link>
          </p>

          {adding && <Button type="button" variant="ghost" size="lg" className="mt-3 h-10 w-full" onClick={cancelAddingAccount} disabled={action !== null}>Cancel</Button>}

          {visitorLogin ? (
            <p className="mt-4">
              By continuing, you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
            </p>
          ) : <p className="mt-4 text-muted-foreground/60">
            By continuing, you agree to VisualCNS’s{" "}
            <Link href="/terms" className="text-muted-foreground/75 underline underline-offset-4 transition-colors hover:text-foreground/80">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-muted-foreground/75 underline underline-offset-4 transition-colors hover:text-foreground/80">
              Privacy Policy
            </Link>, and to receive periodic emails with updates.
          </p>}
        </div>
      </section>
    </main>
  )
}
