"use client"

import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Star } from "lucide-react"
import { toast } from "sonner"

import { useAuth } from "@/components/auth-provider"
import { BrandLockup } from "@/components/brand-lockup"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { getAllFeedback, MAX_FEEDBACK_TEXT, sendFeedback, type Feedback } from "@/lib/feedback"
import { tsToMillis } from "@/lib/tasks"
import { cn } from "@/lib/utils"

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{label}</legend>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children}
    </fieldset>
  )
}

function Stars({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(value === n ? 0 : n)}
          className="rounded p-1 transition-colors hover:bg-muted"
        >
          <Star className={cn("size-6", n <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
        </button>
      ))}
    </div>
  )
}

function Choices<T extends string | number>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]
  value: T | undefined
  onChange: (v: T | undefined) => void
  label: string
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(value === option.value ? undefined : option.value)}
          className={cn(
            "min-w-10 rounded-full border px-3 py-1.5 text-sm transition-colors",
            value === option.value ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

const ON_TIME = [
  { value: "yes" as const, label: "Yes" },
  { value: "mostly" as const, label: "Mostly" },
  { value: "no" as const, label: "No" },
]
const ON_TIME_LABEL = { yes: "Yes", mostly: "Mostly", no: "No" }
const SCALE = Array.from({ length: 11 }, (_, n) => ({ value: n, label: String(n) }))
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function FeedbackForm() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [company, setCompany] = useState("")
  const [overall, setOverall] = useState(0)
  const [quality, setQuality] = useState(0)
  const [communication, setCommunication] = useState(0)
  const [onTime, setOnTime] = useState<Feedback["onTime"]>()
  const [wentWell, setWentWell] = useState("")
  const [couldImprove, setCouldImprove] = useState("")
  const [recommend, setRecommend] = useState<number>()
  const [testimonial, setTestimonial] = useState<string>()
  const [other, setOther] = useState("")
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return toast.error("Please add your name.")
    if (!EMAIL.test(email.trim())) return toast.error("Please add a valid email.")
    if (!overall) return toast.error("Please give an overall rating.")
    setSending(true)
    try {
      await sendFeedback({
        name,
        email,
        company,
        overall,
        quality: quality || undefined,
        communication: communication || undefined,
        onTime,
        wentWell,
        couldImprove,
        recommend,
        testimonialOk: testimonial === undefined ? undefined : testimonial === "yes",
        other,
      })
      setSent(true)
    } catch (error) {
      console.error("Error sending feedback:", error)
      toast.error(error instanceof Error ? error.message : "Couldn't send your feedback. Try again.")
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="mx-auto mt-16 max-w-md text-center">
        <h2 className="text-xl font-semibold">Thank you</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your feedback has been sent to the team.</p>
      </div>
    )
  }

  const textProps = { maxLength: MAX_FEEDBACK_TEXT, rows: 3 }

  return (
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-7 py-4">
      <div>
        <h2 className="text-xl font-semibold">How are we doing?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Fields marked * are required.</p>
      </div>

      <Field label="Name *">
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={200} />
      </Field>
      <Field label="Email *">
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={200} />
      </Field>
      <Field label="Company">
        <Input value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" maxLength={200} />
      </Field>

      <Field label="Overall rating *">
        <Stars value={overall} onChange={setOverall} label="Overall rating" />
      </Field>
      <Field label="Quality of work">
        <Stars value={quality} onChange={setQuality} label="Quality of work" />
      </Field>
      <Field label="Communication" hint="How clear and quick we were.">
        <Stars value={communication} onChange={setCommunication} label="Communication" />
      </Field>
      <Field label="Did we deliver on time?">
        <Choices options={ON_TIME} value={onTime} onChange={setOnTime} label="Did we deliver on time?" />
      </Field>
      <Field label="What went well?">
        <Textarea value={wentWell} onChange={(e) => setWentWell(e.target.value)} {...textProps} />
      </Field>
      <Field label="What could be better?">
        <Textarea value={couldImprove} onChange={(e) => setCouldImprove(e.target.value)} {...textProps} />
      </Field>
      <Field label="How likely are you to recommend us?" hint="0 is not at all, 10 is very likely.">
        <Choices options={SCALE} value={recommend} onChange={setRecommend} label="How likely are you to recommend us?" />
      </Field>
      <Field label="Can we use your comments as a testimonial?">
        <Choices options={YES_NO} value={testimonial} onChange={setTestimonial} label="Can we use your comments as a testimonial?" />
      </Field>
      <Field label="Anything else?">
        <Textarea value={other} onChange={(e) => setOther(e.target.value)} {...textProps} />
      </Field>

      <Button type="submit" disabled={sending}>{sending ? "Sending…" : "Send feedback"}</Button>
    </form>
  )
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  if (value === undefined || value === "" || value === null) return null
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-wrap">{value}</dd>
    </div>
  )
}

const stars = (n?: number) => (n ? `${"★".repeat(n)}${"☆".repeat(5 - n)}` : undefined)

/** What the agency sees: every response. */
function FeedbackResponses() {
  const [items, setItems] = useState<Feedback[] | null>(null)

  useEffect(() => {
    getAllFeedback()
      .then(setItems)
      .catch((error) => {
        console.error("Error loading feedback:", error)
        toast.error("Couldn't load feedback.")
        setItems([])
      })
  }, [])

  if (!items) return <p className="mt-10 text-center text-sm text-muted-foreground">Loading feedback…</p>
  if (!items.length) {
    return <p className="mt-10 text-center text-sm text-muted-foreground">No feedback yet.</p>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">
      {items.map((item) => (
        <article key={item.id} className="rounded-xl border p-4">
          <header className="mb-3 flex items-baseline justify-between gap-3">
            <span className="font-medium">{item.name}{item.company ? ` · ${item.company}` : ""} <a href={`mailto:${item.email}`} className="text-sm font-normal text-muted-foreground underline">{item.email}</a></span>
            <time className="text-xs text-muted-foreground">{new Date(tsToMillis(item.createdAt)).toLocaleDateString()}</time>
          </header>
          <dl className="space-y-1.5">
            <Row label="Overall" value={stars(item.overall)} />
            <Row label="Quality of work" value={stars(item.quality)} />
            <Row label="Communication" value={stars(item.communication)} />
            <Row label="On time" value={item.onTime && ON_TIME_LABEL[item.onTime]} />
            <Row label="Went well" value={item.wentWell} />
            <Row label="Could be better" value={item.couldImprove} />
            <Row label="Would recommend" value={item.recommend === undefined ? undefined : `${item.recommend} / 10`} />
            <Row label="Testimonial OK" value={item.testimonialOk === undefined ? undefined : item.testimonialOk ? "Yes" : "No"} />
            <Row label="Anything else" value={item.other} />
          </dl>
        </article>
      ))}
    </div>
  )
}

export default function FeedbackPage() {
  const { appUser, loading } = useAuth()
  // The agency owner sees the responses here; everyone else gets the form.
  const owner = !loading && appUser?.role === "superadmin"
  return (
    <main className="min-h-svh px-5 py-8">
      <div className="mx-auto mb-6 max-w-xl"><BrandLockup /></div>
      {owner ? <FeedbackResponses /> : <FeedbackForm />}
    </main>
  )
}
