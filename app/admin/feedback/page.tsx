"use client"

import { useEffect, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { usePageTitle } from "@/components/dashboard/page-title-context"
import { getAllFeedback, type Feedback } from "@/lib/feedback"
import { tsToMillis } from "@/lib/timestamps"

const ON_TIME_LABEL = { yes: "Yes", mostly: "Mostly", no: "No" }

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

/** Every response sent from the public form at /feedback. */
export default function AdminFeedbackPage() {
  usePageTitle("Feedback")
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
    return <p className="mt-10 text-center text-sm text-muted-foreground">No feedback yet. Share visualcns.com/feedback with your clients.</p>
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

