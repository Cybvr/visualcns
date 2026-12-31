"use client"

import { useRef, useState } from "react"
import { ArrowRight, Download } from "lucide-react"
import { HomeTools, audiences, tools, type Drafts } from "./home-tools"

const stages = [
  {
    name: "Research", title: "Competitors and target customers",
    lines: [
      "Check what nearby bakeries offer and identify the customers most likely to order.",
      "Check what nearby bakeries offer and identify the customers most likely to order.",
    ],
    picks: [0, 1], next: "Next step",
  },
  {
    name: "Find customers", title: "Search questions and missing website details",
    lines: [
      "Pull the questions people ask before ordering and flag details that are missing from your site.",
      "Pull the questions people ask before ordering and flag details that are missing from your site.",
    ],
    picks: [2, 3], next: "Next step",
  },
  {
    name: "Draft outreach", title: "Emails, social posts and order copy",
    lines: [
      "Prepare the outreach email, social caption and order form from the same offer and deadline.",
      "Prepare the outreach email, social caption and order form from the same offer and deadline.",
    ],
    picks: [4, 5, 6], next: "Next step",
  },
  {
    name: "Review & publish", title: "Ad copy and newsletter outreach",
    lines: [
      "Edit the ad and local newsletter pitch, then download the plan or publish when you are ready.",
      "Edit the ad and local newsletter pitch, then download the plan or publish when you are ready.",
    ],
    picks: [7, 8], next: "Download plan",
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
      "Bella Bakes, Lekki · " + audiences[audience],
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
        <h2 id="bakery-story">Building a full campaign from one goal</h2>
        <p className="mt-3 font-semibold text-primary">Bella Bakes, Lekki</p>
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
            <div className="mt-6 flex flex-wrap gap-2">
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
        <div className="mt-5 flex flex-wrap items-center justify-end gap-4 px-2">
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
