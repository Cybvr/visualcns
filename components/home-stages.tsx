"use client"

import { BrandPattern } from "@/components/brand-pattern"
import Image from "next/image"
import { useState } from "react"
import { ArrowRight, Check, Download } from "lucide-react"

const STEPS = ["Research", "Website", "Email", "Social"] as const

/** One sample campaign per business. `drafts` follow the order of STEPS. */
const campaigns = [
  {
    kind: "Bakery",
    image: "/images/home/campaign-bakery.jpg",
    title: "Office catering campaign",
    business: "Bella Bakes, Lekki",
    file: "bella-bakes-office-catering",
    drafts: [
      "Nearby bakeries in Lekki post daily menus on Instagram, but few list office delivery or invoicing on their website. Start with office managers who order Friday treats for their teams.",
      "Office cupcake delivery in Lekki\nOrder boxes of 12 by Wednesday for Friday delivery before noon. One invoice for your team.",
      "Subject: Cupcakes for Friday’s meeting?\n\nHi, we bake cupcakes in Lekki and deliver boxes of 12 to offices on Fridays before noon. Would your team like to try a box this week?",
      "Fresh cupcakes for Friday meetings in Lekki. Send us your team size and we’ll deliver by noon.",
    ],
  },
  {
    kind: "Salon",
    image: "/images/home/campaign-salon.jpg",
    title: "Bridal bookings campaign",
    business: "Crown & Coil, Surulere",
    file: "crown-and-coil-bridal-bookings",
    drafts: [
      "Salons in Surulere show bridal styles on Instagram, but few say whether they travel to the venue or offer a trial. Start with wedding planners, who book hair for several brides a month.",
      "Bridal hair in Surulere, at our salon or your venue\nBook a trial before the day, then we style you and your bridesmaids on the morning of the wedding.",
      "Subject: Hair for your upcoming brides\n\nHi, we’re a salon in Surulere and we travel to venues for bridal hair. Could we style one of your brides for a trial so you can see our work?",
      "Getting married this year? Send us your date and a photo of the style you love, and we’ll book your trial.",
    ],
  },
  {
    kind: "Accounting firm",
    image: "/images/home/campaign-accounting.jpg",
    title: "Small business clients campaign",
    business: "Ledgerline Accounting, Yaba",
    file: "ledgerline-small-business-clients",
    drafts: [
      "Most accounting firms in Yaba list their services but not who they’re for or what happens first. Start with online shops that have grown past doing their own books.",
      "Monthly bookkeeping for small businesses in Yaba\nSend us your receipts and bank statements. We keep your books up to date and remind you before tax deadlines.",
      "Subject: Who does your books?\n\nHi, we look after the books for small businesses in Yaba so owners don’t spend weekends on spreadsheets. Could we take 20 minutes this week to look at how you do yours?",
      "Still sorting receipts on a Sunday? Message us and we’ll tell you what to keep and what we can take off your hands.",
    ],
  },
  {
    kind: "Cleaning company",
    image: "/images/home/campaign-cleaning.jpg",
    title: "Office contracts campaign",
    business: "Brightside Cleaning, Ikeja",
    file: "brightside-office-contracts",
    drafts: [
      "Cleaning companies in Ikeja mostly advertise one-off home cleaning. Few mention evening visits or monthly contracts. Start with facility managers in shared office buildings.",
      "Office cleaning in Ikeja, after your team goes home\nEvening visits on the days you choose, with the same crew each time and one monthly invoice.",
      "Subject: Evening cleaning for your office\n\nHi, we clean offices in Ikeja after working hours. Could we walk through your space this week and send you a quote?",
      "Come in to a clean office on Monday. Tell us your floor size and we’ll send a quote.",
    ],
  },
] as const

export function HomeStages() {
  const [picked, setPicked] = useState(0)
  const [step, setStep] = useState(0)
  // Keyed by business and step, so edits stay with the business they were made for.
  const [edits, setEdits] = useState<Record<string, string>>({})
  const campaign = campaigns[picked]
  const draft = campaign.drafts[step]
  const editKey = `${picked}-${step}`
  const value = edits[editKey] ?? draft
  const edited = value !== draft
  const last = step === STEPS.length - 1

  function download() {
    const plan = [
      `${campaign.title} · ${campaign.business}`,
      ...STEPS.map((name, i) => `${name}\n${edits[`${picked}-${i}`] ?? campaign.drafts[i]}`),
    ].join("\n\n")
    const url = URL.createObjectURL(new Blob([plan], { type: "text/plain;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = `${campaign.file}.txt`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section aria-labelledby="campaign-story" className="mx-auto max-w-7xl px-4 pb-20 sm:px-8 md:px-20 md:pb-28">
      <div className="mb-8">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">See how a campaign comes together</p>
        <h2 id="campaign-story" className="scroll-mt-24">{campaign.title}</h2>
        <p className="mt-2 font-semibold text-primary">{campaign.business}</p>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Business">
          {campaigns.map(({ kind }, i) => (
            <button
              key={kind}
              type="button"
              aria-pressed={picked === i}
              onClick={() => { setPicked(i); setStep(0) }}
              className="rounded-full border px-4 py-2 text-sm transition-colors hover:bg-card aria-pressed:border-primary/25 aria-pressed:bg-primary/5 aria-pressed:text-primary"
            >
              {kind}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,44rem)_minmax(18rem,1fr)] lg:gap-10">
      <div className="relative isolate max-w-[44rem] overflow-hidden rounded-3xl p-4 sm:p-6 md:p-8">
        <BrandPattern className="absolute inset-0 -z-10" />
        <div className="grid grid-cols-4 gap-2 rounded-2xl border bg-card px-3 pt-3 shadow-sm sm:px-6" role="tablist" aria-label="Campaign steps">
          {STEPS.map((name, i) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={step === i}
              aria-controls="campaign-draft-panel"
              onClick={() => setStep(i)}
              className="border-b-2 border-border pb-3 text-sm text-muted-foreground transition-colors hover:text-primary aria-selected:border-primary aria-selected:text-primary sm:text-base"
            >
              {name}
            </button>
          ))}
        </div>
        <div
          id="campaign-draft-panel"
          role="tabpanel"
          className="mt-3 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6"
        >
          <label className="sr-only" htmlFor="campaign-copy">{STEPS[step]}</label>
          <textarea
            id="campaign-copy"
            className="min-h-40 w-full resize-y rounded-xl bg-muted p-4 leading-relaxed outline-primary"
            value={value}
            maxLength={1200}
            onChange={e => setEdits(prev => ({ ...prev, [editKey]: e.target.value }))}
          />
          <div className="mt-2 flex min-h-5 items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-1 text-muted-foreground">
              {edited ? <><Check className="size-4" />Edited</> : null}
            </span>
            {edited ? (
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setEdits(prev => ({ ...prev, [editKey]: draft }))}
              >
                Reset
              </button>
            ) : null}
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-background"
            onClick={() => (last ? download() : setStep(step + 1))}
          >
            {last ? <>Download plan<Download className="size-4" /></> : <>Next<ArrowRight className="size-4" /></>}
          </button>
        </div>
      </div>
      <div className="relative aspect-[4/5] max-w-[44rem] overflow-hidden rounded-3xl bg-muted lg:aspect-auto">
        <Image key={campaign.image} src={campaign.image} alt="" fill sizes="(min-width: 1024px) 24rem, 100vw" className="object-cover object-[50%_25%]" />
      </div>
      </div>
    </section>
  )
}
