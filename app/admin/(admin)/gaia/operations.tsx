"use client"

import { useCallback, useEffect, useState } from "react"
import { SectionHeader } from "@/components/dashboard/section-header"

import { useAuth } from "@/components/auth-provider"

type Insights = {
  runs: { total: number; succeeded: number; failed: number; abandoned: number; successRate: number; activeUsers: number; avgLatencyMs: number; totalTokens: number; estimatedCostUsd: number; toolFailures: number }
  adoption: Record<string, number>
}

type Memory = { id: string; content: string; status: string; kind: string; scope: string; source?: string; version?: number }

function Metric({ label, value, help }: { label: string; value: string; help: string }) {
  return <div className="rounded-xl border border-border bg-card p-4"><p className="surface-caption text-muted-foreground">{label}</p><p className="mt-2">{value}</p><p className="mt-1 surface-caption text-muted-foreground">{help}</p></div>
}

export default function GaiaOperations({ usage }: { usage: boolean }) {
  const { user } = useAuth()
  const [insights, setInsights] = useState<Insights | null>(null)
  const [memories, setMemories] = useState<Memory[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")

  const load = useCallback(async () => {
    if (!user) return
    const token = await user.getIdToken()
    const [insightsResponse, memoriesResponse] = await Promise.all([
      fetch("/api/admin/agent-insights", { headers: { Authorization: `Bearer ${token}` } }),
      usage ? null : fetch("/api/agent/memories", { headers: { Authorization: `Bearer ${token}` } }),
    ])
    const insightsBody = await insightsResponse.json().catch(() => ({}))
    const memoriesBody = await memoriesResponse?.json().catch(() => ({}))
    if (!insightsResponse.ok) throw new Error(insightsBody.error || "Could not load Gaia operations.")
    setInsights(insightsBody)
    if (memoriesResponse && !memoriesResponse.ok) throw new Error("Could not load shared memories.")
    setMemories(Array.isArray(memoriesBody?.memories) ? memoriesBody.memories : [])
  }, [user, usage])

  useEffect(() => { void load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load Gaia operations.")) }, [load])

  async function updateMemory(id: string, status: "approved" | "archived") {
    if (!user) return
    setError("")
    setBusy(id)
    try {
      const token = await user.getIdToken()
      const response = await fetch("/api/agent/memories", { method: "PATCH", headers: { "content-type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id, status }) })
      if (!response.ok) throw new Error("Memory update failed.")
      await load()
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Memory update failed.")
    } finally { setBusy("") }
  }

  const runStats = insights?.runs
  return (
    <section>
      <h2 className="sr-only">{usage ? "Usage" : "Operations"}</h2>
      {error && <p className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-destructive" role="alert">{error}</p>}
      {runStats && insights && (usage ? (
        <>
          <p className="surface-caption text-muted-foreground">Based on up to 500 recorded runs and 1,000 interaction events.</p>
          <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="Agent usage">
            <Metric label="Tokens" value={runStats.totalTokens.toLocaleString()} help="Input and output combined" />
            <Metric label="Estimated cost" value={runStats.estimatedCostUsd.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 4 })} help="USD at configured rates" />
            <Metric label="Active users" value={String(runStats.activeUsers)} help="Users with recorded runs" />
            <Metric label="Runs" value={String(runStats.total)} help="Recorded agent requests" />
            <Metric label="Messages sent" value={String(insights.adoption.message_sent ?? 0)} help="Messages submitted by users" />
            <Metric label="Agent opened" value={String(insights.adoption.agent_opened ?? 0)} help="Chat panel or page opens" />
          </section>
        </>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Agent performance">
          <Metric label="Runs" value={String(runStats.total)} help={`${runStats.succeeded} succeeded`} />
          <Metric label="Success rate" value={runStats.total ? `${Math.round(runStats.successRate * 100)}%` : "—"} help={`${runStats.failed} failed · ${runStats.abandoned} stale`} />
          <Metric label="Average latency" value={runStats.succeeded ? `${(runStats.avgLatencyMs / 1000).toFixed(1)}s` : "—"} help={`${runStats.toolFailures} tool failures`} />
        </section>
      ))}
      {!insights && !error && <p role="status" className="text-muted-foreground">Loading…</p>}
      {!usage && insights && (!error || memories.length > 0) && <section className="mt-10">
        <SectionHeader title="Shared memory review" />
        <div className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">
          {memories.length === 0 && <p className="px-4 py-5 text-muted-foreground">No memories have been proposed yet.</p>}
          {memories.map((memory) => (
            <div key={memory.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0"><div className="flex flex-wrap gap-2 surface-caption text-muted-foreground"><span>{memory.status}</span><span>·</span><span>{memory.kind}</span><span>·</span><span>{memory.scope}</span></div><p className="mt-1">{memory.content}</p>{memory.source && <p className="mt-1 surface-caption text-muted-foreground">Source: {memory.source}</p>}</div>
              {memory.status === "proposed" && <div className="flex shrink-0 gap-2"><button type="button" disabled={busy === memory.id} onClick={() => void updateMemory(memory.id, "approved")} className="rounded-md bg-foreground px-3 py-2 surface-caption text-background disabled:opacity-50">Approve</button><button type="button" disabled={busy === memory.id} onClick={() => void updateMemory(memory.id, "archived")} className="rounded-md border border-border px-3 py-2 surface-caption disabled:opacity-50">Archive</button></div>}
            </div>
          ))}
        </div>
      </section>}
    </section>
  )
}
