"use client"

import { useState } from "react"

const checks = [
  ["Does the phone number on your listing reach you?", "Correct the number on your listing and website. Tap both links from another phone."],
  ["Can you start a booking or enquiry on mobile?", "Try the form or message button yourself and confirm the enquiry arrives."],
  ["Are your hours correct for the next seven days?", "Check closures and pickup times on your listing, site and social profiles."],
  ["Can someone tell which areas you serve?", "Name the areas you cover and any delivery limits beside the service description."],
  ["Can someone see a price or how to get a quote?", "Add a starting price or explain what information you need for an estimate."],
  ["Is there a recent example of your work?", "Add a photo you have permission to use and explain what you did for the customer."],
]

export function VisibilityCheck() {
  const [answers, setAnswers] = useState<Record<number, boolean>>({})
  const total = Object.keys(answers).length
  const fixes = checks.filter((_, i) => answers[i] === false)
  return (
    <div className="mt-6 rounded-2xl border bg-card p-4 sm:p-6">
      <p>Open your public listing and website. Choose No for anything you can’t verify.</p>
      {checks.map(([question], i) => (
        <fieldset key={question} className="mt-5 border-b pb-4">
          <legend className="mb-2 font-semibold">{question}</legend>
          <div className="flex gap-2">
            {[true, false].map(value => (
              <button key={String(value)} aria-pressed={answers[i] === value}
                className="min-w-20 rounded-full border px-4 py-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => setAnswers({...answers, [i]: value})}>{value ? "Yes" : "No"}</button>
            ))}
          </div>
        </fieldset>
      ))}
      <div aria-live="polite" className="mt-5">
        {total < checks.length ? <p>{total} of {checks.length} answered</p> : <>
          <h2>{total - fixes.length} of {total} checks passed</h2>
          {fixes.length ? <>
            <p className="mt-3">Start with the first item and work down.</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">{fixes.map(([, fix]) => <li key={fix}>{fix}</li>)}</ol>
            <a className="mt-4 inline-block text-primary underline" download="visibility-actions.txt"
              href={"data:text/plain;charset=utf-8," + encodeURIComponent(fixes.map(([,fix], i) => (i+1) + ". " + fix).join("\n"))}>Download your action list</a>
          </> : <p className="mt-3">All six details checked. Repeat after your next change to hours, prices or services.</p>}
        </>}
      </div>
      <button className="mt-4 text-sm underline disabled:opacity-50" disabled={!total} onClick={() => setAnswers({})}>Start again</button>
    </div>
  )
}
