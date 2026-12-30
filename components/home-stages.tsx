"use client"

import { useRef, useState } from "react"
import { ArrowRight, Download } from "lucide-react"
import { HomeTools, audiences, tools, type Drafts } from "./home-tools"

const stages = [
  {
    name: "Explore", title: "Who could fill Friday’s order book?",
    lines: [
      "The office manager orders for everyone. A single invoice and a reliable delivery time could make their Friday easier.",
      "Parents have enough to do on Saturday morning. Offer Friday pickup and put the birthday child’s name on each cupcake.",
    ],
    picks: [0, 1], next: "Check what’s missing",
  },
  {
    name: "Measure", title: "Where do people get stuck?",
    lines: [
      "Four of the last six office enquiries asked about delivery. The website lists flavours and prices, but leaves out delivery days.",
      "Five of the last six party enquiries asked how early to order. The gallery shows personalised cakes, but there’s no deadline beside the photos.",
    ],
    picks: [2, 3], next: "Prepare the offer",
  },
  {
    name: "Act", title: "What should we send this week?",
    lines: [
      "Start with a short email to nearby offices. Ask for a headcount so the bakery can suggest how many boxes to order.",
      "Show a close-up of the icing. Give parents a simple way to send the name and reserve a Friday pickup.",
    ],
    picks: [4, 5, 6], next: "Plan the promotion",
  },
  {
    name: "Advertise", title: "What would make someone stop scrolling?",
    lines: [
      "Lead with one invoice for the whole office. Count how many teams request a quote and how many place an order.",
      "Show the name in icing and the Wednesday deadline. Track how many people who see the ad reserve a box for Friday.",
    ],
    picks: [7, 8], next: "Download the plan",
  },
]

export function HomeStages() {
  const [audience, setAudience] = useState(0)
  const [pick, setPick] = useState(0)
  const [edits, setEdits] = useState<Drafts[]>([{}, {}])
  const navigation = useRef<HTMLDivElement>(null)
  const step = stages.findIndex(item => item.picks.includes(pick))
  const stage = stages[step]

  function download() {
    const plan = [
      "Bella Bakes · " + audiences[audience] + " · Sample campaign",
      ...stages.flatMap(item => [
        item.name + " — " + item.lines[audience],
        ...item.picks.map(i => tools[i].name + "\n" + (edits[audience][i] ?? tools[i].drafts[audience])),
      ]),
    ].join("\n\n")
    const url = URL.createObjectURL(new Blob([plan], { type: "text/plain;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = audience ? "bella-bakes-birthdays.txt" : "bella-bakes-offices.txt"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function move(index: number) {
    setPick(index === 2 && audience === 1 ? 5 : stages[index].picks[0])
  }

  return (
    <section aria-labelledby="bakery-story" className="mx-auto max-w-6xl px-4 pb-20 sm:px-8 md:pb-28">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-3 font-semibold text-primary">Bella Bakes · Interactive example</p>
        <h2 id="bakery-story">It’s Monday. Friday’s order book is empty.</h2>
        <p className="mt-4 text-muted-foreground">You run a bakery in Lekki. Pick who you’d like to reach and build a plan with Gaia. All figures are examples. Nothing gets published.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2" role="group" aria-label="Choose your customers">
          {audiences.map((name, i) => (
            <button key={name} aria-pressed={i === audience} onClick={() => setAudience(i)}
              className="rounded-full border px-3 py-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:px-5">
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-3xl bg-primary/5 p-3 sm:p-6 md:p-9">
        <div ref={navigation} className="grid scroll-mt-24 grid-cols-4 gap-1 sm:gap-3" role="group" aria-label="Campaign stages">
          {stages.map(({name}, i) => (
            <button key={name} aria-current={step === i ? "step" : undefined} onClick={() => move(i)}
              className="border-b-2 border-border pb-3 text-xs text-muted-foreground hover:text-primary aria-[current=step]:border-primary aria-[current=step]:text-primary sm:text-base">
              <span className="mr-2 hidden sm:inline">0{i + 1}</span>{name}
            </button>
          ))}
        </div>
        <div className="mt-6 grid items-center gap-6 md:grid-cols-2 md:gap-12">
          <div className="px-2">
            <div aria-live="polite">
              <h3 className="text-balance text-2xl tracking-tight md:text-3xl">{stage.title}</h3>
              <p className="mt-4 leading-relaxed">{stage.lines[audience]}</p>
            </div>
            <p className="mb-2 mt-6 text-sm text-muted-foreground">Try these tools</p>
            <div className="flex flex-wrap gap-2">
              {stage.picks.map(i => {
                const Icon = tools[i].icon
                return <button key={i} aria-pressed={pick === i} onClick={() => setPick(i)} className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm hover:border-primary aria-pressed:border-primary">
                  <Icon className="size-4 text-primary" />{tools[i].name}
                </button>
              })}
            </div>
          </div>
          <HomeTools active={pick} onSelect={setPick} audience={audience} edits={edits[audience]}
            onEdit={(id, value) => setEdits(previous => previous.map((drafts, i) => i === audience ? {...drafts, [id]: value} : drafts))} />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 px-2">
          <span className="text-sm text-muted-foreground">Your sample plan includes all nine drafts and your edits.</span>
          <button className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-background"
            onClick={() => {
              if (step === stages.length - 1) return download()
              move(step + 1)
              navigation.current?.scrollIntoView()
            }}>
            {stage.next}{step === stages.length - 1 ? <Download className="size-4" /> : <ArrowRight className="size-4" />}
          </button>
        </div>
      </div>
    </section>
  )
}
