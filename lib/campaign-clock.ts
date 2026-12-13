"use client"

import { useEffect, useState } from "react"

import type { ProjectStatus } from "@/lib/projects"

/**
 * PROTOTYPE: how long a campaign has been running, counted while it is played
 * and held while it is paused or stopped. Kept in this browser's localStorage
 * only, so it is per device and not shared; move it to the project document
 * once the idea is settled.
 */
interface ClockState {
  /** Time already counted from earlier runs, in ms. */
  total: number
  /** When the current run began, or null while not running. */
  startedAt: number | null
}

const key = (projectId: string) => `campaign-clock:${projectId}`

function read(projectId: string): ClockState {
  try {
    const raw = window.localStorage.getItem(key(projectId))
    if (raw) return JSON.parse(raw) as ClockState
  } catch {}
  return { total: 0, startedAt: null }
}

function write(projectId: string, state: ClockState) {
  try { window.localStorage.setItem(key(projectId), JSON.stringify(state)) } catch {}
}

/** Starts or holds the clock to match the campaign's status, and returns the running time in ms. */
export function useCampaignClock(projectId: string, status: ProjectStatus) {
  const running = status === "in-progress"
  const [state, setState] = useState<ClockState>({ total: 0, startedAt: null })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const saved = read(projectId)
    let next = saved
    if (running && saved.startedAt === null) next = { ...saved, startedAt: Date.now() }
    if (!running && saved.startedAt !== null) next = { total: saved.total + (Date.now() - saved.startedAt), startedAt: null }
    if (next !== saved) write(projectId, next)
    setState(next)
    setNow(Date.now())
  }, [projectId, running])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  return state.total + (state.startedAt !== null ? Math.max(0, now - state.startedAt) : 0)
}

/** 0:42, 12:05, 3:07:19, or 2d 4h once it passes a day. */
export function formatClock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const days = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (days > 0) return `${days}d ${h}h`
  const pad = (n: number) => String(n).padStart(2, "0")
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
