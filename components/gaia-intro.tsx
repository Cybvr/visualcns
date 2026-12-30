"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowUp } from "lucide-react"

import { GaiaMark } from "@/components/agent/ngai-mark"
import { useAuth } from "@/components/auth-provider"
import { SignupDialog } from "@/components/signup-dialog"
import { Button } from "@/components/ui/button"
import { gaiaStartMessage, saveGaiaStart, type GaiaAnswers } from "@/lib/gaia-start"
import { getOrganization, organizationRef } from "@/lib/organizations"
import { normalizeWebsite } from "@/lib/website-address"

const DRAFT = "gaia-intro"

type Step = "name" | "website" | "about" | "email"

const FIELDS: Record<Step, { label: string; maxLength: number; inputMode?: "url" | "email"; autoComplete: string }> = {
  name: { label: "Business name", maxLength: 120, autoComplete: "organization" },
  website: { label: "Website", maxLength: 300, inputMode: "url", autoComplete: "url" },
  about: { label: "What your business does", maxLength: 300, autoComplete: "off" },
  email: { label: "Email address", maxLength: 254, inputMode: "email", autoComplete: "email" },
}

function saveDraft(answers: GaiaAnswers) {
  try { sessionStorage.setItem(DRAFT, JSON.stringify(answers)) } catch { /* Storage may be off. */ }
}

/**
 * The public chat at /gaia. It looks like Gaia, but every question is written here and
 * no model reads the answers. The real Gaia gets them once there is an account.
 */
export function GaiaIntro() {
  const router = useRouter()
  const { user, appUser, loading } = useAuth()
  const [answers, setAnswers] = useState<GaiaAnswers>({})
  const [text, setText] = useState("")
  const [error, setError] = useState("")
  const [signupOpen, setSignupOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLDivElement>(null)

  // A reload, or signing in and coming back, keeps what they said.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) || "null")
      if (saved && typeof saved === "object") setAnswers(saved)
    } catch { /* Storage may be off. */ }
  }, [])

  // Already in a company: the real Gaia is in their dashboard.
  useEffect(() => {
    if (loading || signupOpen || !user || !appUser?.companyId) return
    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => { if (active && organization) router.replace(`/dashboard/${encodeURIComponent(organizationRef(organization))}`) })
      .catch(() => undefined)
    return () => { active = false }
  }, [appUser?.companyId, loading, router, signupOpen, user])

  const { name, website, about, email } = answers
  const step: Step | null = !name ? "name"
    : website === undefined ? "website"
    : !website && !about ? "about"
    : !email && !user ? "email"
    : null

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }) }, [step, error])

  function answer(next: GaiaAnswers) {
    const all = { ...answers, ...next }
    setAnswers(all)
    saveDraft(all)
    setText("")
    setError("")
    input.current?.focus()
    if (all.email || (user && (all.website || all.about))) setSignupOpen(true)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = text.replace(/\s+/g, " ").trim()
    if (!step || !value) return
    if (step === "website") {
      const address = normalizeWebsite(value)
      if (!address) return setError("That doesn’t look like a website. Try something like yourbusiness.com.")
      return answer({ website: address })
    }
    if (step === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setError("That doesn’t look like an email address.")
    answer({ [step]: value })
  }

  function startOver() {
    setAnswers({})
    saveDraft({})
    setText("")
    setError("")
  }

  const chat: { from: "gaia" | "you"; text: string }[] = [{ from: "gaia", text: "Hi, I’m Gaia. I help businesses get more customers. What’s your business called?" }]
  if (name) chat.push({ from: "you", text: name }, { from: "gaia", text: "Do you have a website?" })
  if (website !== undefined) chat.push({ from: "you", text: website ? website.replace(/^https?:\/\/|\/$/g, "") : "I don’t have one" })
  if (website === "") chat.push({ from: "gaia", text: "That’s fine. What does your business do?" })
  if (about) chat.push({ from: "you", text: about })
  if ((website || about) && (email || !user)) chat.push({ from: "gaia", text: "What’s your email?" })
  if (email) chat.push({ from: "you", text: email })
  if (!step) chat.push({ from: "gaia", text: `Thanks. Create your account and I’ll start on ${name}.` })

  const field = FIELDS[step ?? "email"]

  return (
    <main className="flex h-dvh flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/" aria-label="Gaia by VisualCNS home" className="flex items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <GaiaMark className="size-6 shrink-0" />
          <span className="flex items-baseline gap-1.5">
            <span>Gaia</span>
            <span className="type-caption text-muted-foreground">by VisualCNS</span>
          </span>
        </Link>
        {name
          ? <Button type="button" variant="ghost" size="sm" onClick={startOver}>Start over</Button>
          : !user && <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>}
      </header>

      <h1 className="sr-only">Chat with Gaia</h1>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div role="log" aria-label="Chat with Gaia" className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-end gap-4 px-4 py-6">
          {chat.map((message, index) => (
            <p key={index} className={message.from === "you"
              ? "max-w-[85%] self-end rounded-2xl bg-muted px-4 py-2.5 break-words"
              : "max-w-[90%] break-words motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"}>
              {message.text}
            </p>
          ))}
          {step === "website" && (
            <Button type="button" variant="outline" size="sm" className="self-start rounded-full" onClick={() => answer({ website: "" })}>I don’t have one</Button>
          )}
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div ref={end} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {step ? (
          <form noValidate onSubmit={submit} className="flex items-center gap-2 rounded-3xl border border-border bg-card p-2 pl-4 focus-within:ring-2 focus-within:ring-ring">
            <input
              ref={input}
              autoFocus
              name={step}
              aria-label={field.label}
              aria-invalid={Boolean(error)}
              placeholder={field.label}
              inputMode={field.inputMode ?? "text"}
              autoComplete={field.autoComplete}
              autoCapitalize={field.inputMode ? "none" : undefined}
              maxLength={field.maxLength}
              value={text}
              onChange={(event) => { setText(event.target.value); setError("") }}
              className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
            <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()} className="size-10 shrink-0 rounded-full"><ArrowUp aria-hidden="true" /></Button>
          </form>
        ) : (
          <Button type="button" size="lg" className="h-12 w-full rounded-full" onClick={() => setSignupOpen(true)}>Create account</Button>
        )}
      </div>

      <SignupDialog
        open={signupOpen}
        onOpenChange={setSignupOpen}
        title="Create your account"
        company={{ name, website, description: about }}
        email={email}
        returnTo="/gaia"
        onCreated={({ slug, existing, companyName }) => {
          // Someone who already had a company goes to it; these answers may be about another one.
          if (!existing) saveGaiaStart(slug, gaiaStartMessage({ ...answers, name: companyName }))
          try { sessionStorage.removeItem(DRAFT) } catch { /* Storage may be off. */ }
          router.replace(`/dashboard/${encodeURIComponent(slug)}`)
        }}
      />
    </main>
  )
}
