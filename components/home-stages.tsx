"use client"

import { useState } from "react"
import { ArrowRight, Check, Download } from "lucide-react"

const stages = [
  {
    name: "Research",
    draft: "Nearby bakeries in Lekki post daily menus on Instagram, but few list office delivery or invoicing on their website. Start with office managers who order Friday treats for their teams.",
  },
  {
    name: "Website",
    draft: "Office cupcake delivery in Lekki\nOrder boxes of 12 by Wednesday for Friday delivery before noon. One invoice for your team.",
  },
  {
    name: "Email",
    draft: "Subject: Cupcakes for Friday’s meeting?\n\nHi, we bake cupcakes in Lekki and deliver boxes of 12 to offices on Fridays before noon. Would your team like to try a box this week?",
  },
  {
    name: "Social",
    draft: "Fresh cupcakes for Friday meetings in Lekki. Send us your team size and we’ll deliver by noon.",
  },
] as const

export function HomeStages() {
  const [step, setStep] = useState(0)
  const [edits, setEdits] = useState<Record<number, string>>({})
  const stage = stages[step]
  const value = edits[step] ?? stage.draft
  const edited = value !== stage.draft
  const last = step === stages.length - 1

  function download() {
    const plan = [
      "Office catering campaign · Bella Bakes, Lekki",
      ...stages.map((item, i) => `${item.name}\n${edits[i] ?? item.draft}`),
    ].join("\n\n")
    const url = URL.createObjectURL(new Blob([plan], { type: "text/plain;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = "bella-bakes-office-catering.txt"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section aria-labelledby="bakery-story" className="mx-auto max-w-3xl px-4 pb-20 sm:px-8 md:pb-28">
      <div className="mb-8 text-center">
        <h2 id="bakery-story">Office catering campaign</h2>
        <p className="mt-2 font-semibold text-primary">Bella Bakes, Lekki</p>
      </div>
      <div className="rounded-3xl bg-primary/5 p-4 sm:p-6 md:p-8">
        <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Campaign steps">
          {stages.map(({ name }, i) => (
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
          className="mt-6 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6"
        >
          <label className="sr-only" htmlFor="campaign-copy">{stage.name}</label>
          <textarea
            id="campaign-copy"
            className="min-h-40 w-full resize-y rounded-xl bg-muted p-4 leading-relaxed outline-primary"
            value={value}
            maxLength={1200}
            onChange={e => setEdits(prev => ({ ...prev, [step]: e.target.value }))}
          />
          <div className="mt-2 flex min-h-5 items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-1 text-muted-foreground">
              {edited ? <><Check className="size-4" />Edited</> : null}
            </span>
            {edited ? (
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setEdits(prev => ({ ...prev, [step]: stage.draft }))}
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
    </section>
  )
}
