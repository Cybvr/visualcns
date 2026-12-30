"use client"

import { useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowRight, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"

type Place = {
  displayName: { text: string }
  formattedAddress?: string
  websiteUri?: string
  nationalPhoneNumber?: string
  regularOpeningHours?: { weekdayDescriptions?: string[] }
  rating?: number
  userRatingCount?: number
}

const checks = [
  ["Are your opening hours current?", "Update your hours, including any holiday closures."],
  ["Can someone call you?", "Add a phone number customers can reach during opening hours."],
  ["Is there a link to your website?", "Add a link to your menu, booking page or shop."],
]

export function BusinessCheck() {
  const [query, setQuery] = useState("")
  const [places, setPlaces] = useState<Place[]>([])
  const [selected, setSelected] = useState<Place>()
  const [answers, setAnswers] = useState<Record<number, boolean>>({})
  const [status, setStatus] = useState("idle")
  const request = useRef<AbortController | null>(null)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!query.trim()) return
    setSelected(undefined)
    setPlaces([])
    setAnswers({})
    setStatus("loading")
    const controller = new AbortController()
    request.current = controller
    try {
      const response = await fetch("/api/business-check", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }), signal: controller.signal,
      })
      const data = await response.json()
      if (controller.signal.aborted) return
      setPlaces(data.places ?? [])
      setStatus(data.places?.length ? "choose" : data.unavailable ? "manual" : "empty")
    } catch {
      if (!controller.signal.aborted) setStatus("manual")
    }
  }

  const name = selected?.displayName.text || query.trim()
  const completed = Object.keys(answers).length === checks.length
  const fixes = checks.filter((_, i) => answers[i] === false)
  return (
    <div className="mt-5 max-w-lg">
      <form onSubmit={search} className="flex items-center gap-1 rounded-full border bg-card p-1 focus-within:ring-2 focus-within:ring-primary">
        <Search aria-hidden className="ml-3 hidden size-4 shrink-0 text-muted-foreground sm:block" />
        <input required maxLength={120} pattern=".*\S.*" aria-label="Business name and town" placeholder="Business name and town" className="min-w-0 flex-1 bg-transparent px-2 outline-none" value={query} onChange={e => setQuery(e.target.value)} />
        <Button className="shrink-0 rounded-full" type="submit">Check<span className="hidden sm:inline"> my business</span><ArrowRight /></Button>
      </form>
      <p className="mt-2 text-sm text-muted-foreground">Free Google Maps check. No account needed.</p>
      <Dialog open={status !== "idle"} onOpenChange={open => {
        if (!open) { request.current?.abort(); setStatus("idle") }
      }}>
        <DialogContent className="max-h-[88svh] overflow-y-auto">
          <DialogTitle className="pr-6 break-words">{status === "choose" ? "Which business is yours?" : name}</DialogTitle>
          <DialogDescription aria-live="polite">
            {status === "loading" ? "Looking for your listing…" : status === "choose" ? "Results from Google Maps" : selected ? selected.formattedAddress : (status === "empty" ? "No matching listing found. " : "Automatic lookup is unavailable. ") + "Open Google Maps in another tab, then come back to check your listing."}
          </DialogDescription>
          {status === "choose" ? <>
            {places.map((place, i) => <button key={i} className="rounded-xl border p-4 text-left hover:border-primary" onClick={() => { setSelected(place); setStatus("review") }}>
              <strong>{place.displayName.text}</strong><br />{place.formattedAddress}
            </button>)}
            <button className="text-primary" onClick={() => setStatus("empty")}>Check manually instead</button>
          </> : status !== "loading" && <>
            {selected && <div className="text-sm">
              <p>Google Maps · {selected.rating ? selected.rating + " / 5 (" + selected.userRatingCount + " ratings)" : "No rating returned"}</p>
              <p>{selected.nationalPhoneNumber || "No phone returned"}</p>
              <p className="break-all">{selected.websiteUri || "No website returned"}</p>
              {selected.regularOpeningHours?.weekdayDescriptions?.map(day => <p key={day}>{day}</p>)}
            </div>}
            <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(selected ? name + " " + (selected.formattedAddress ?? "") : query)}>View on Google Maps ↗</a>
            {checks.map(([label], i) => <div key={label} className="flex items-center justify-between gap-2 border-t pt-3">
              <span>{label}</span>
              <div role="group" aria-label={label} className="flex gap-1">{[true,false].map(value => <Button key={String(value)} size="sm" aria-pressed={answers[i] === value} variant={answers[i] === value ? "default" : "outline"} onClick={() => setAnswers({...answers, [i]: value})}>{value ? "Yes" : "No"}</Button>)}</div>
            </div>)}
            {completed && <div aria-live="polite" className="rounded-xl bg-primary/5 p-4">
              <h3>{fixes.length ? "What to fix first" : "All three basics covered"}</h3>
              {fixes.length ? fixes.map(([,tip]) => <p className="mt-2" key={tip}>{tip}</p>) : <p>Next, check whether your latest reviews need a reply.</p>}
            </div>}
            <Button asChild><Link href="/signup" onClick={() => {
              try { sessionStorage.setItem("gaia-business-check", JSON.stringify({ name, website: selected?.websiteUri })) } catch {}
            }}>Get started with Gaia</Link></Button>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  )
}

const stories = [
  {
    time: "8 am", business: "Bakery", prompt: "We’re closed on Friday.",
    reply: "Is it just this Friday? I can prepare a notice so nobody makes a wasted trip.",
    choice: "Yes, just Friday", result: "Here’s a notice for your customers. “We’re taking Friday off. We’ll be back on Saturday with fresh bread from 8 am.”",
  },
  {
    time: "Noon", business: "Salon", prompt: "Amaka loved the new braids.",
    reply: "Would you like a short review request for customers who agreed to hear from you after their appointment?",
    choice: "Write it for me", result: "Hi Amaka, thanks for coming in today! How was your visit? If you have a minute, we’d love an honest review on Google.",
  },
  {
    time: "3 pm", business: "Restaurant", prompt: "Someone waited 40 minutes.",
    reply: "I’d start with an apology. “I’m sorry you waited 40 minutes for lunch. Thank you for telling us.” Would you like to invite them to follow up?",
    choice: "Add a personal invitation", result: "I’m sorry you waited 40 minutes for lunch. Thank you for telling us. Please ask for Tolu when you call. I’d like to hear what happened and make it right.",
  },
  {
    time: "5 pm", business: "Boutique", prompt: "New linen shirts. ₦25,000 each.",
    reply: "I can write a caption for your photo. What should people do if they want one?",
    choice: "Message us to order", result: "Just in time for the weekend. Our new linen shirts are here for ₦25,000 each. Send us your size and we’ll check what’s available.",
  },
  {
    time: "Sunday", business: "Bakery", prompt: "How did we do this week?",
    reply: "You had 12 enquiries. Seven came from Google, three from Instagram and two from referrals. Want to know what people asked for?",
    choice: "What was most popular?", result: "Five people asked about Saturday cake orders. I’d put your order deadline beside the cake photos so customers know when to book.",
  },
]

export function GaiaStories() {
  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState(false)
  const story = stories[index]
  return (
    <section id="try-gaia" className="mx-auto max-w-5xl scroll-mt-20 px-4 py-16 sm:px-8 md:py-24">
      <h2 className="text-center">What Gaia does while you’re working</h2>
      <p className="mt-3 text-center text-muted-foreground">Pick a moment from an ordinary day and try the conversation.</p>
      <div className="mt-8 grid items-center gap-5 md:grid-cols-[2fr_3fr] md:gap-10">
        <div className="flex gap-2 overflow-x-auto pb-2 md:flex-col" aria-label="Example conversations" role="group">
          {stories.map(({prompt, time, business}, i) => (
            <button key={time} aria-pressed={index === i} onClick={() => { setIndex(i); setAnswered(false) }}
              className="shrink-0 rounded-2xl border border-transparent px-4 py-3 text-left hover:bg-card aria-pressed:border-primary/25 aria-pressed:bg-primary/5 aria-pressed:text-primary">
              <span className="block text-sm">{time} · {business}</span>
              <span className="hidden font-semibold md:block">{prompt}</span>
            </button>
          ))}
        </div>
        <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-8">
          <div className="flex items-center gap-3 border-b pb-4">
            <span className="size-11 rounded-full bg-orange-100 bg-[url('/gaia-marketing-phone.png')] bg-[length:135%] bg-top" />
            <div><h3>Gaia</h3><p className="text-sm text-muted-foreground">Interactive demo · Nothing gets sent</p></div>
          </div>
          <div aria-live="polite" className="my-5 flex flex-col gap-4">
            <p className="max-w-[90%] self-end rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">{story.prompt}</p>
            <p className="max-w-[92%] rounded-2xl rounded-bl-sm bg-muted px-4 py-3">{story.reply}</p>
            {answered && <>
              <p className="self-end rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">{story.choice}</p>
              <p className="rounded-2xl rounded-bl-sm bg-muted px-4 py-3">{story.result}</p>
            </>}
          </div>
          <button className="rounded-2xl border border-primary/30 px-4 py-2 text-primary hover:bg-primary/5" onClick={() => setAnswered(!answered)}>
            {answered ? "Start again" : story.choice}
          </button>
        </div>
      </div>
    </section>
  )
}
