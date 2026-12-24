"use client"

import { useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function SuggestForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === "sending") return
    const form = new FormData(event.currentTarget)
    setStatus("sending")
    setError("")
    try {
      const response = await fetch("/api/integration-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integration: form.get("integration"), email: form.get("email") }),
      })
      const result = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(result.error || "")
      setStatus("sent")
    } catch (caught) {
      setStatus("idle")
      setError((caught instanceof Error && caught.message) || "Couldn't send your suggestion. Try again.")
    }
  }

  if (status === "sent") return <p role="status" className="text-lg text-foreground">Thanks. We got your suggestion.</p>

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="suggest-integration">Integration name</Label>
        <Input id="suggest-integration" name="integration" required maxLength={120} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="suggest-email">Email</Label>
        <Input id="suggest-email" name="email" type="email" autoComplete="email" required maxLength={200} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Suggest integration"}</Button>
    </form>
  )
}
