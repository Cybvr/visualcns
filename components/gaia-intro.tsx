"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowUp, Star } from "lucide-react"

import { GaiaMark } from "@/components/agent/ngai-mark"
import { useAuth } from "@/components/auth-provider"
import { SignupDialog } from "@/components/signup-dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { getOrganization, organizationRef } from "@/lib/organizations"
import { cn } from "@/lib/utils"
import { normalizeWebsite } from "@/lib/website-address"

import "@/components/agent/agent-chat.css"

const DRAFT = "gaia-intro"
/** How long Gaia "types", and how long there is to read before the login window opens. */
const TYPING = 900
const READING = 3000

/** The header floats over the chat, so each side has its own background. */
const HEADER_PILL = "pointer-events-auto flex h-10 items-center rounded-full border border-border bg-card px-4 shadow-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
const HEADER_LINK = `${HEADER_PILL} text-muted-foreground hover:text-foreground`

type Step = "name" | "website" | "about" | "customer" | "signin"
type Message = { from: "gaia" | "you"; text: string }
type Answers = { name?: string; website?: string; about?: string; customer?: string }
type Chat = { step: Step; messages: Message[]; answers: Answers }

const FIELDS: Record<Step, { placeholder: string; maxLength: number; button?: string }> = {
  name: { placeholder: "Business name", maxLength: 120 },
  website: { placeholder: "yourbusiness.com", maxLength: 300, button: "I don’t have one" },
  about: { placeholder: "What you do", maxLength: 300 },
  customer: { placeholder: "e.g. a law firm that ordered 40 cupcakes", maxLength: 300, button: "I don’t know" },
  signin: { placeholder: "Message Gaia", maxLength: 300, button: "Sign in" },
}

const gaia = (...lines: string[]): Message[] => lines.map((text) => ({ from: "gaia", text }))

const START: Chat = {
  step: "name",
  answers: {},
  messages: gaia("Hi 👋 I’m Gaia. I handle your marketing and help you bring in more customers.", "What’s your business called?"),
}

const NO_WEBSITE = /^(no|nope|none|not yet|i don.?t( have (one|a website|any))?)[.!]?$/i
const UNSURE = /^(i )?(really )?(don.?t (really )?know|dunno|idk|not sure|no idea|none|nobody|no one)\b/i

/** Gaia's written reply to an answer, and what she asks next. No model is involved. */
function reply({ step, answers }: Chat, text: string): { step: Step; answers: Answers; lines: string[] } {
  switch (step) {
    case "name":
      return { step: "website", answers: { ...answers, name: text }, lines: [`${text}, nice to meet you.`, "Do you have a website?"] }
    case "website": {
      if (NO_WEBSITE.test(text)) return { step: "about", answers, lines: ["No problem, plenty of good businesses don’t.", "Tell me what you do, in your own words."] }
      const website = normalizeWebsite(text)
      if (!website) return { step, answers, lines: ["I can’t open that one. Is it something like yourbusiness.com?"] }
      return { step: "customer", answers: { ...answers, website }, lines: ["Thanks, that helps.", "Who was your last good customer?"] }
    }
    case "about":
      return { step: "customer", answers: { ...answers, about: text }, lines: ["Thanks, that helps.", "Who was your last good customer?"] }
    case "customer": {
      const unsure = UNSURE.test(text)
      return {
        step: "signin",
        answers: unsure ? answers : { ...answers, customer: text },
        lines: [unsure ? "That’s fine, I’ll work it out from what you’ve told me." : "Good, I’ll find you more like that.", "I’ll open a login window for you to sign in, and we’ll begin right after."],
      }
    }
    case "signin":
      return { step, answers, lines: ["Sign in first, then we can carry on from here."] }
  }
}

/** Written as their own first message, so the real Gaia trusts it no more than anything they type. */
function firstMessage(name: string, { website, about, customer }: Answers) {
  return [
    `My business is ${name}.`,
    website ? `Our website is ${website}` : `What we do: ${about}`,
    customer ? `My last good customer: ${customer}` : "I’m not sure who my best customers are.",
    customer ? "Find me more like that." : "Find people who are likely to buy from me.",
  ].join("\n")
}

function readDraft(): Chat | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT) || "null")
    return saved && saved.step in FIELDS && Array.isArray(saved.messages) && saved.answers ? saved : null
  } catch {
    return null
  }
}

function saveDraft(chat: Chat | null) {
  try {
    if (chat) sessionStorage.setItem(DRAFT, JSON.stringify(chat))
    else sessionStorage.removeItem(DRAFT)
  } catch { /* Storage may be off. */ }
}

/**
 * The public chat at /gaia. It looks like Gaia, but every line is written here and
 * nothing is looked up. The real Gaia gets the answers once there is an account.
 */
export function GaiaIntro() {
  const router = useRouter()
  const { user, appUser, loading } = useAuth()
  const [chat, setChat] = useState<Chat>(START)
  /** How many messages have appeared; Gaia's arrive one at a time. */
  const [shown, setShown] = useState(0)
  const [text, setText] = useState("")
  const [signupOpen, setSignupOpen] = useState(false)
  /** The login window opens by itself once. */
  const offered = useRef(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)

  const { step, messages, answers } = chat
  const typing = shown < messages.length
  const field = FIELDS[step]

  // A reload, or signing in and coming back, keeps the chat.
  useEffect(() => {
    const saved = readDraft()
    if (!saved) return
    offered.current = saved.step === "signin"
    setChat(saved)
    setShown(saved.messages.length)
  }, [])

  useEffect(() => {
    if (shown >= messages.length) return
    const timer = window.setTimeout(() => setShown((count) => count + 1), messages[shown].from === "you" ? 0 : TYPING)
    return () => window.clearTimeout(timer)
  }, [shown, messages])

  // Until they answer, a short screen stays at the top so the intro is seen.
  const started = messages.some((message) => message.from === "you")
  useEffect(() => { if (started) end.current?.scrollIntoView({ block: "end" }) }, [shown, messages, started])

  useEffect(() => {
    if (step !== "signin" || typing || offered.current) return
    const timer = window.setTimeout(() => { offered.current = true; setSignupOpen(true) }, READING)
    return () => window.clearTimeout(timer)
  }, [step, typing])

  // Already in a company: the real Gaia is in their dashboard.
  useEffect(() => {
    if (loading || signupOpen || !user || !appUser?.companyId) return
    let active = true
    getOrganization(appUser.companyId)
      .then((organization) => { if (active && organization) router.replace(`/dashboard/${encodeURIComponent(organizationRef(organization))}`) })
      .catch(() => undefined)
    return () => { active = false }
  }, [appUser?.companyId, loading, router, signupOpen, user])

  function answer(value: string) {
    const said = value.replace(/\s+/g, " ").trim()
    if (!said || typing) return
    const next = reply(chat, said)
    const updated: Chat = { step: next.step, answers: next.answers, messages: [...messages, { from: "you", text: said }, ...gaia(...next.lines)] }
    setChat(updated)
    setShown(messages.length + 1)
    saveDraft(updated)
    setText("")
    input.current?.focus()
  }

  function openSignup() {
    offered.current = true
    setSignupOpen(true)
  }

  function submit(event?: FormEvent) {
    event?.preventDefault()
    answer(text)
  }

  function startOver() {
    offered.current = false
    saveDraft(null)
    setChat(START)
    setShown(0)
    setText("")
  }

  return (
    <main className="agent-chat-root relative flex h-dvh flex-col bg-background text-foreground">
      <header className="dashboard-body pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" aria-label="Gaia by VisualCNS home" className={cn(HEADER_PILL, "gap-2")}>
          <GaiaMark className="size-6 shrink-0 text-foreground" />
          <span className="text-foreground">Gaia</span>
        </Link>
        {answers.name
          ? <button type="button" className={HEADER_LINK} onClick={startOver}>Start over</button>
          : !user && <Link href="/login" className={HEADER_LINK}>Sign in</Link>}
      </header>

      <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto bg-muted/50">
        <section aria-labelledby="gaia-intro" className="mx-auto w-full max-w-3xl px-6 pt-20">
          {/* The same Gaia and title as the homepage hero. This stays outside dashboard-body, which sets its own fonts. */}
          <div className="relative aspect-[6/5] w-20 mix-blend-multiply brightness-105">
            <Image src="/gaia-blue-swooshes.png" alt="Gaia wearing glasses and a blue shirt" fill sizes="160px" className="object-cover object-[85%_center]" priority />
          </div>
          <h1 id="gaia-intro" className="mt-2 max-w-[13em] text-balance text-[clamp(1.75rem,8vw,2.75rem)] tracking-tight text-foreground">Marketing that brings you more customers</h1>
          <div className="dashboard-body">
            <p className="mt-2.5 text-muted-foreground">Strategy • Setup • Growth — done for you</p>
            {/* Sample faces and rating while the page is being tested. Swap in real ones before it's promoted. */}
            <div className="mt-5 flex items-center gap-3">
              <span className="flex shrink-0 -space-x-3" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {[1, 2, 3].map((face) => <img key={face} src={`/gaia/face-${face}.jpg`} alt="" className="size-10 rounded-full border-2 border-card object-cover" />)}
              </span>
              <div>
                <p className="font-medium text-foreground">Trusted by 610+ businesses</p>
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <span role="img" aria-label="5 stars" className="flex">{[1, 2, 3, 4, 5].map((star) => <Star key={star} className="size-4 fill-amber-400 text-amber-400" />)}</span>
                  4.9/5
                </p>
              </div>
            </div>
          </div>
        </section>
        <div role="log" aria-label="Chat with Gaia" className="dashboard-body mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-6">
          {messages.slice(0, shown).map((message, index) => (
            <p key={index} className={cn("w-fit max-w-[85%] break-words rounded-[1.5rem] px-5 py-3 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300",
              message.from === "you" ? "self-end bg-foreground text-background" : "border border-border bg-card text-foreground")}>
              {message.text}
            </p>
          ))}
          {typing && (
            <span role="status" aria-label="Gaia is typing" className="flex h-[3.125rem] w-fit items-center gap-1.5 rounded-[1.5rem] border border-border bg-card px-5">
              {[0, 150, 300].map((delay) => <span key={delay} style={{ animationDelay: `${delay}ms` }} className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse" />)}
            </span>
          )}
          {!typing && field.button && (
            <button type="button" onClick={() => step === "signin" ? openSignup() : answer(field.button!)}
              className="inline-flex h-10 items-center self-start rounded-full border border-border bg-card px-4 text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
              {field.button}
            </button>
          )}
          <div ref={end} />
        </div>
      </div>

      <div className="dashboard-body agent-chat-root shrink-0 bg-muted/50 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
        <form onSubmit={submit} className="mx-auto flex min-h-13 w-[calc(100%-3rem)] max-w-[45rem] items-end gap-1 rounded-[1.625rem] border border-border bg-card px-2 py-[9px] shadow-sm">
          <Textarea
            ref={input}
            autoFocus
            rows={1}
            aria-label="Message Gaia"
            placeholder={typing ? "" : field.placeholder}
            autoCapitalize={step === "website" ? "none" : undefined}
            inputMode={step === "website" ? "url" : undefined}
            maxLength={field.maxLength}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
              event.preventDefault()
              submit()
            }}
            className="agent-composer-input h-auto min-h-0 max-h-40 min-w-0 flex-1 resize-none overflow-y-auto rounded-none border-0 bg-transparent! px-2 py-1 !text-foreground placeholder:!text-muted-foreground shadow-none outline-none focus:border-transparent focus-visible:border-transparent focus:ring-0 focus-visible:ring-0"
          />
          <Button type="submit" size="icon" aria-label="Send message" disabled={!text.trim() || typing} className="size-8 shrink-0 rounded-full bg-foreground text-background hover:bg-foreground/90 disabled:opacity-40">
            <ArrowUp className="size-4" aria-hidden="true" />
          </Button>
        </form>
      </div>

      <SignupDialog
        open={signupOpen}
        onOpenChange={setSignupOpen}
        title="Sign in to start"
        company={{ name: answers.name, website: answers.website, description: answers.about, lastCustomer: answers.customer }}
        gaiaStart={(companyName) => firstMessage(companyName, answers)}
        returnTo="/gaia"
        onCreated={({ slug }) => {
          saveDraft(null)
          router.replace(`/dashboard/${encodeURIComponent(slug)}`)
        }}
      />
    </main>
  )
}
